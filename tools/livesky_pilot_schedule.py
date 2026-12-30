"""Run a bounded directional pilot from the existing regional ICON publication."""
import datetime as dt
import gzip
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import time

from livesky_archive import build, encode
from livesky_publish import FEED, publish

TIERS = ("disk", "scenery", "upstream")
EARLIEST_UTC_HOUR = 9


def git(publication, *args):
    return subprocess.check_output(["git", "-C", str(publication), *args])


def diagnostic(day, status, **details):
    row = {"eventDay": day, "pilotStatus": status, **details}
    print(json.dumps(row), flush=True)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            summary.write("- Directional pilot: `" + json.dumps(row) + "`\n")


def ledger_rows(path):
    return json.loads(path.read_bytes()) if path.exists() else []


def source_path(output, run):
    stamp = dt.datetime.strptime(run, "%Y-%m-%dT%H:%M")
    return output / f"pilot-source-{stamp:%Y%m%dT%H%M}.json.gz"


def published_base(publication, reserved_run):
    """Use the accepted publication, including the exact earlier run on resume."""
    if reserved_run is None:
        return git(publication, "show", f"HEAD:{FEED}")
    commits = git(publication, "log", "-n", "16", "--format=%H", "HEAD", "--", FEED)
    for commit in commits.decode().splitlines():
        raw = git(publication, "show", f"{commit}:{FEED}")
        if run_time(json.loads(raw)).strftime("%Y-%m-%dT%H:%M") == reserved_run:
            return raw
    return None


def run_time(bundle):
    return dt.datetime.fromtimestamp(bundle["model"]["initializedAtMs"] / 1000, dt.timezone.utc)


def availability(now, initialized, event):
    if now.timestamp() * 1000 >= event["sunsetMs"]:
        return "after-sunset"
    if now.hour < EARLIEST_UTC_HOUR:
        return "before-pilot-window"
    if now - initialized > dt.timedelta(hours=48) or initialized > now:
        return "base-run-outside-age-limit"
    window = event["window"]
    if (not window["hasNauticalEnd"] or initialized.timestamp() * 1000 > window["startMs"]
            or event["first"] > window["startMs"] or event["last"] < window["endMs"]):
        return "base-run-does-not-bracket-event"
    return None


def publish_archive(publication, output, day):
    """Keep archived base runs and pilot evidence indexed without provider traffic."""
    manifest = output / "manifest.json"
    indexed = json.loads(manifest.read_bytes())["entries"] if manifest.exists() else []
    existing = {entry["path"] for entry in indexed if (output / entry["path"]).is_file()}
    versions = {(entry.get("eventDay"), entry.get("receivedAtMs"), entry.get("initializedAtMs"))
                for entry in indexed if entry.get("region") == "santa-cruz-pilot-v1"
                and entry["path"] in existing}
    base = json.loads(git(publication, "show", f"HEAD:{FEED}"))
    base_indexed = any(entry.get("region") == "mainland-portugal-v1" and entry["path"] in existing
                       and entry["initializedAtMs"] == base["model"]["initializedAtMs"]
                       and entry["receivedAtMs"] == base["receivedAtMs"] for entry in indexed)
    evidence_missing = any(path.name not in existing for path in output.glob("evidence-*.json.gz"))
    as_of = int(time.time() * 1000)
    pilot_missing = False
    for source in output.glob("pilot-source-*.json.gz"):
        record = json.loads(gzip.decompress(source.read_bytes()))
        version = (record["eventDay"], record["receivedAtMs"], record["initializedAtMs"])
        if version not in versions and as_of - record["receivedAtMs"] <= 90 * 86400000:
            pilot_missing = True
            break
    if not base_indexed or evidence_missing or pilot_missing:
        ref = git(publication, "rev-parse", "HEAD").decode().strip()
        build(ref, output, as_of, stamp_pilot_publication=True)
        if git(publication, "status", "--porcelain", "--", "atmospheric-archive"):
            publish(publication, "atmospheric-archive", message="Publish atmospheric archive manifest")
            current = json.loads(manifest.read_bytes())["entries"]
            supplement = next((entry for entry in current if entry.get("region") == "santa-cruz-pilot-v1"
                               and entry.get("eventDay") == day), None)
            diagnostic(day, "archive-manifest-published", supplement=supplement["path"] if supplement else None)


def capture(publication, output, now, scratch):
    day = now.date().isoformat()
    ledger = output / f"pilot-ledger-{day}.json"
    captures = ledger_rows(ledger)
    by_tier = {row["tier"]: row for row in captures}
    if any(row["status"] == "received" for row in captures) and not source_path(output, captures[0]["run"]).is_file():
        return diagnostic(day, "received-ledger-source-missing")
    if all(by_tier.get(tier, {}).get("status") == "received" for tier in TIERS):
        return diagnostic(day, "daily-pilot-complete")
    spent = next((row for row in captures if row["status"] != "received"), None)
    if spent:
        return diagnostic(day, "charged-attempt-unavailable", tier=spent["tier"], result=spent["status"])

    raw = published_base(publication, captures[0]["run"] if captures else None)
    if raw is None:
        return diagnostic(day, "reserved-base-run-unavailable")
    initialized = run_time(json.loads(raw))
    run = initialized.strftime("%Y-%m-%dT%H:%M")
    base_path = scratch / FEED
    base_path.write_bytes(raw)
    pilot = source_path(output, run)

    def audit(supplement=None):
        args = ["node", "tools/livesky_pilot_audit.cjs", str(base_path), day]
        return json.loads(subprocess.check_output([*args, *([str(supplement)] if supplement else [])]))

    event = audit()
    reason = availability(now, initialized, event)
    lead = round((event["sunsetMs"] - now.timestamp() * 1000) / 60000)
    if reason:
        return diagnostic(day, reason, run=run, minutesToSunset=lead)
    if not captures and any(row["run"] == run for other in output.glob("pilot-ledger-*.json")
                            if other != ledger for row in ledger_rows(other)):
        return diagnostic(day, "base-run-used-for-another-event", run=run, minutesToSunset=lead)

    def execute(*args):
        result = subprocess.run([sys.executable, "-B", "tools/livesky_pilot.py", "--output", str(output),
                                 "--publication", str(publication), *args], check=False)
        if git(publication, "status", "--porcelain", "--", "atmospheric-archive"):
            publish(publication, "atmospheric-archive", message=f"Record pilot acquisition for {day}")
        return result.returncode

    window = event["window"]
    diagnostic(day, "acquiring-eligible-run", run=run, minutesToSunset=lead)
    if not (output / f"pilot-local-ledger-{day}.json").exists():
        execute("--local-event", day, "--window-ms", str(window["startMs"]), str(window["endMs"]))

    plan = scratch / "plan.json"
    disk_file = output / f"pilot-audit-{day}-disk.json"
    result = "daily-pilot-complete"
    for tier in TIERS:
        if time.time() * 1000 >= event["sunsetMs"]:
            result = "after-sunset"
            break
        if tier not in by_tier:
            fixed = pathlib.Path(f"data/atmospheric-archive/pilot-plan-20261228-{tier}.json")
            sites = json.loads(fixed.read_bytes())["sites"]
            plan.write_bytes(encode({"tier": tier, "eventDay": day, "run": run, "sites": sites}))
            if execute("--plan", str(plan), *(["--disk-audit", str(disk_file)] if tier != "disk" else [])):
                result = "tranche-failed"
                break
        if tier == "disk":
            if not disk_file.exists():
                disk_file.write_bytes(encode({"run": run, "eventDay": day, "tier": tier, "sites": audit(pilot)["sites"]}))
            if any(site["diskFraction"] < .90 for site in json.loads(disk_file.read_bytes())["sites"]):
                result = "below-disk-support-gate"
                break

    if pilot.exists():
        (output / f"pilot-audit-{day}-final.json").write_bytes(encode(audit(pilot)))
    if git(publication, "status", "--porcelain", "--", "atmospheric-archive"):
        publish(publication, "atmospheric-archive", message=f"Record pilot coverage for {day}")
    diagnostic(day, result, run=run, minutesToSunset=round((event["sunsetMs"] - time.time() * 1000) / 60000))


def main():
    publication = pathlib.Path(sys.argv[1]).resolve()
    now = dt.datetime.now(dt.timezone.utc)
    day = now.date().isoformat()
    if not (publication / FEED).is_file():
        return diagnostic(day, "published-base-unavailable")
    head = git(publication, "rev-parse", "HEAD").split()[0]
    remote = git(publication, "ls-remote", "--heads", "origin", "refs/heads/livesky-data").split()
    if not remote or head != remote[0]:
        return diagnostic(day, "publication-branch-changed-or-unpushed")
    output = publication / "atmospheric-archive"
    output.mkdir(exist_ok=True)
    publish_archive(publication, output, day)
    with tempfile.TemporaryDirectory() as scratch:
        capture(publication, output, now, pathlib.Path(scratch))
    publish_archive(publication, output, day)


if __name__ == "__main__":
    main()
