"""Run one scheduled two-beach event using the already approved request locations."""
import datetime as dt
import json
import pathlib
import subprocess
import sys
import tempfile
import time

from livesky_archive import encode
from livesky_publish import publish


def main():
    publication = pathlib.Path(sys.argv[1]).resolve()
    now = dt.datetime.now(dt.timezone.utc)
    day = now.date().isoformat()
    output = publication / "atmospheric-archive"
    output.mkdir(exist_ok=True)
    base_path = publication / "mainland-portugal-v1.json"
    model = json.loads(base_path.read_bytes())["model"]
    initialized = dt.datetime.fromtimestamp(model["initializedAtMs"]/1000,dt.timezone.utc)
    run = initialized.strftime("%Y-%m-%dT%H:%M")
    pilot = output / f"pilot-source-{initialized:%Y%m%dT%H%M}.json.gz"

    def audit(supplement=None):
        args = ["node","tools/livesky_pilot_audit.cjs",str(base_path),day]
        return json.loads(subprocess.check_output([*args,*([str(supplement)] if supplement else [])]))

    event = audit()
    window = event["window"]
    if (time.time()*1000>=event["sunsetMs"] or not window["hasNauticalEnd"] or
            model["initializedAtMs"]>window["startMs"] or event["first"]>window["startMs"] or
            event["last"]<window["endMs"] or now-initialized>dt.timedelta(hours=48)):
        print("Skipped: no published run bracketing the upcoming event")
        return

    def execute(*args):
        result = subprocess.run([sys.executable,"-B","tools/livesky_pilot.py","--output",str(output),
                                 "--publication",str(publication),*args],check=False)
        if subprocess.check_output(["git","-C",str(publication),"status","--porcelain","--","atmospheric-archive"]):
            publish(publication,"atmospheric-archive",message=f"Record pilot acquisition for {day}")
        return result.returncode

    ledger = output / f"pilot-ledger-{day}.json"
    local = output / f"pilot-local-ledger-{day}.json"
    captures = json.loads(ledger.read_bytes()) if ledger.exists() else []
    by_tier = {row["tier"]:row for row in captures}
    if any(row["run"]!=run for row in captures):
        # A rerun may encounter a newer base publication. Charges remain tied to the original run.
        print("Skipped: today's pilot already reserved a different run")
        return
    if not local.exists():
        execute("--local-event",day,"--window-ms",str(window["startMs"]),str(window["endMs"]))

    with tempfile.TemporaryDirectory() as scratch:
        plan_file = pathlib.Path(scratch) / "plan.json"
        disk_file = output / f"pilot-audit-{day}-disk.json"
        for tier in ("disk","scenery","upstream"):
            if tier in by_tier:
                if by_tier[tier]["status"]!="received":
                    break
            else:
                fixed = pathlib.Path(f"data/atmospheric-archive/pilot-plan-20261228-{tier}.json")
                sites = json.loads(fixed.read_bytes())["sites"]
                plan_file.write_bytes(encode({"tier":tier,"eventDay":day,"run":run,"sites":sites}))
                if execute("--plan",str(plan_file),*(["--disk-audit",str(disk_file)] if tier!="disk" else [])):
                    break
            if tier=="disk":
                if not disk_file.exists():
                    disk_file.write_bytes(encode({"run":run,"eventDay":day,"tier":tier,"sites":audit(pilot)["sites"]}))
                if any(site["diskFraction"]<.90 for site in json.loads(disk_file.read_bytes())["sites"]):
                    print("Stopped: disk coverage below the unchanged 90% gate")
                    break

    if pilot.exists():
        final = output / f"pilot-audit-{day}-final.json"
        final.write_bytes(encode(audit(pilot)))


if __name__=="__main__":
    main()
