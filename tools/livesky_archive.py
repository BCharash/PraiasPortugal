"""Build the versioned atmospheric archive from immutable regional publications."""
import argparse
import datetime as dt
import gzip
import hashlib
import json
import pathlib
import subprocess
import time
import zipfile

DAY = 86400000
FIELDS = ("low", "mid", "high")
FEED = "mainland-portugal-v1.json"
WEATHER_FIELDS = ("visibility", "relative_humidity_2m", "cloud_cover",
                  "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high")


def git(*args):
    return subprocess.check_output(["git", *args])


def encode(value):
    return json.dumps(value, separators=(",", ":"), allow_nan=False).encode()


def write(path, data):
    if path.exists() and path.read_bytes() == data:
        return
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_bytes(data)
    temporary.replace(path)


def pack(bundle, source):
    model = bundle["model"]
    columns = {}
    for column in model["cloudColumns"]:
        identity = (column["latitude"], column["longitude"])
        if identity in columns:
            raise ValueError(f"Duplicate returned centre: {identity}")
        frames = [[frame["validTimeMs"], *(frame["cover"][field] for field in FIELDS)]
                  for frame in column["frames"]]
        columns[identity] = [*identity, column["supportKm"], frames]
    rows = [frame[0] for column in columns.values() for frame in column[3]]
    return {
        "schemaVersion": 1, "kind": "regional-cloud-forecast", "source": source,
        "region": bundle["region"], "bounds": bundle["bounds"],
        "provider": model["provider"], "product": model["product"],
        "initializedAtMs": model["initializedAtMs"],
        "receivedAtMs": model.get("receivedAtMs", bundle["receivedAtMs"]),
        "publishedAtMs": model.get("publicationTimeMs", source["commitTimeMs"]),
        "liveExpiresAtMs": model["expiresAtMs"], "firstValidTimeMs": min(rows),
        "lastValidTimeMs": max(rows), "columns": list(columns.values()),
    }


def auxiliary(output, record):
    raw = encode(record)
    digest = hashlib.sha256(raw).hexdigest()
    target = output / f"evidence-{digest}.json.gz"
    write(target, gzip.compress(raw, mtime=0))
    # A wider slice of the same original export replaces its narrower generated slice.
    provenance = record.get("provenance", {})
    if "sourceSHA256" in provenance:
        frames = {tuple(row) for row in record["series"]["frames"]}
        for path in output.glob("evidence-*.json.gz"):
            if path == target:
                continue
            previous = json.loads(gzip.decompress(path.read_bytes()))
            if previous.get("provenance") == provenance and previous.get("location") == record["location"] and all(
                    tuple(row) in frames for row in previous["series"]["frames"]):
                path.unlink()


def import_exports(output, paths, satellite, extra_dates=()):
    output.mkdir(parents=True, exist_ok=True)
    supplemental = [int(dt.datetime.fromisoformat(day+"T00:00:00+00:00").timestamp()*1000)
                    for day in extra_dates]
    for path in paths:
        export = json.loads(path.read_bytes())
        if export.get("kind") == "praias-sunset-research":
            location = export["observer"]
            weather = export["sources"]["localWeather"]
            hourly = weather["hourly"]
            start = min(event["sunsetMs"] for event in export["events"]) - 7200000
            end = max(event["nauticalEndMs"] for event in export["events"]) + 3600000
            offset = dt.timezone(dt.timedelta(seconds=weather["utcOffsetSeconds"]))
            frames = []
            for index, value in enumerate(hourly["time"]):
                timestamp = int(dt.datetime.fromisoformat(value).replace(tzinfo=offset).timestamp()*1000)
                if start <= timestamp <= end or any(day+14*3600000 <= timestamp <= day+21*3600000
                                                     for day in supplemental):
                    frames.append([timestamp, *(hourly[field][index] if field in hourly else None
                                                for field in WEATHER_FIELDS)])
            kind, received = "local-weather", weather["fetchedAtMs"]
            metadata = {"source":"Open-Meteo Best Match","cloudSource":weather.get("cloudSource")}
        else:
            snapshot = export["snapshot"]
            location = snapshot["location"]
            samples = [row["cams"] for row in snapshot["prediction"]["timeline"] if row["cams"].get("aod") is not None]
            hours = {}
            for sample in samples:
                for time_field, value_field in (("lowerTimeMs","lowerAod"),("upperTimeMs","upperAod")):
                    hours[sample[time_field]] = sample[value_field]
            frames = [[timestamp,value,None] for timestamp,value in sorted(hours.items())]
            kind, received = "local-aerosol", max(item["fetchedAtMs"] for item in samples)
            metadata = {"source":"CAMS AOD 550 nm","domain":samples[0]["domain"]}
        if frames:
            auxiliary(output, {"schemaVersion":1,"kind":kind,
                "location":{key:location[key] for key in ("id","latitude","longitude")},
                "provenance":{"export":path.name,"sourceSHA256":hashlib.sha256(path.read_bytes()).hexdigest()},
                "receivedAtMs":received,"firstValidTimeMs":frames[0][0],"lastValidTimeMs":frames[-1][0],
                "series":{**metadata,"retrievedAtMs":received,"frames":frames}})
    if satellite:
        with zipfile.ZipFile(satellite) as archive:
            fixture = json.loads(archive.read("mini-livesky-lab/fixture.js").decode().split("=",1)[1].strip().rstrip(";"))
        for frame in fixture["frames"]:
            observed = int(dt.datetime.fromisoformat(frame["time"].replace("Z","+00:00")).timestamp()*1000)
            auxiliary(output, {"schemaVersion":1,"kind":"satellite-cloud-retrieval","provider":"KNMI",
                "product":"MTG-CPP","observedAtMs":observed,"receivedAtMs":None,"firstValidTimeMs":observed,
                "lastValidTimeMs":observed,"source":{"archive":satellite.name,"retrievalTimeKnown":False},
                "bounds":{"south":min(fixture["y"]),"north":max(fixture["y"]),
                          "west":min(fixture["x"]),"east":max(fixture["x"])},
                "grid":{"latitudes":fixture["y"],"longitudes":fixture["x"],
                        "mask":frame["mask"],"topMetresLE":frame["height"]}})


def build(ref, output, as_of, *, stamp_pilot_publication=False):
    output.mkdir(parents=True, exist_ok=True)
    records = {}
    manifest_path=output / "manifest.json"
    prior=json.loads(manifest_path.read_bytes())["entries"] if stamp_pilot_publication and manifest_path.exists() else []
    pilot_publications={(entry.get("eventDay"),entry["initializedAtMs"],entry["receivedAtMs"]):entry["publishedAtMs"]
                        for entry in prior if entry.get("region")=="santa-cruz-pilot-v1"}
    # Rebuild the generated index from source commits. The source branch is retained.
    history = git("log", "--format=%H %ct", ref, "--", FEED).decode().splitlines()
    for entry in history:
        commit, epoch = entry.split()
        timestamp = int(epoch) * 1000
        if timestamp < as_of - 90 * DAY:
            continue
        bundle = json.loads(git("show", f"{commit}:{FEED}"))
        record = pack(bundle, {"commit": commit, "commitTimeMs": timestamp, "path": FEED})
        records.setdefault((record["region"], record["initializedAtMs"]), record)
    for path in sorted(output.glob("pilot-source-*.json.gz")):
        record = json.loads(gzip.decompress(path.read_bytes()))
        if as_of - record["receivedAtMs"] <= 90 * DAY:
            if stamp_pilot_publication:
                version=(record.get("eventDay"),record["initializedAtMs"],record["receivedAtMs"])
                record["publishedAtMs"]=pilot_publications.get(version,as_of)
            records[(record["region"], record["initializedAtMs"])] = record
    entries = []
    for record in sorted(records.values(), key=lambda row: row["initializedAtMs"], reverse=True):
        age = as_of - record["publishedAtMs"]
        if age > 90 * DAY:
            continue
        raw = encode(record)
        digest = hashlib.sha256(raw).hexdigest()
        cold = age > 30 * DAY
        name = f"cloud-{digest}.json" + (".gz" if cold else "")
        write(output / name, gzip.compress(raw, mtime=0) if cold else raw)
        fields = ("kind", "region", "bounds", "provider", "product", "initializedAtMs",
                  "receivedAtMs", "publishedAtMs", "liveExpiresAtMs", "firstValidTimeMs", "lastValidTimeMs")
        entries.append({**{field: record[field] for field in (*fields,"eventDay") if field in record}, "path": name,
                        "encoding": "gzip" if cold else "json", "sha256": digest})
    for path in sorted(output.glob("evidence-*.json.gz")):
        record = json.loads(gzip.decompress(path.read_bytes()))
        if record.get("provenance",{}).get("eventDay") and record["receivedAtMs"]<as_of-90*DAY:
            path.unlink()
            continue
        entries.append({key:record[key] for key in ("kind","location","bounds","observedAtMs","receivedAtMs",
                         "firstValidTimeMs","lastValidTimeMs") if key in record} |
                       {"path":path.name,"encoding":"gzip"})
    write(output / "manifest.json", encode({"schemaVersion": 1, "timeBasis": "UTC",
                                            "hotDays": 30, "retentionDays": 90, "entries": entries}))
    retained = {entry["path"] for entry in entries}
    for path in output.glob("cloud-*.json*"):
        base = path.name[len("cloud-"):].split(".")[0]
        if len(base) == 64 and all(char in "0123456789abcdef" for char in base) and path.name not in retained:
            path.unlink()
    # Only managed pilot data files are aged out. Ledgers and independent research remain intact.
    for path in [*output.glob("pilot-source-*.json.gz"),*output.glob("pilot-raw-*.json.gz")]:
        stamp = path.name.split("-")[2].split(".")[0]
        try:
            initialized = dt.datetime.strptime(stamp,"%Y%m%dT%H%M").replace(tzinfo=dt.timezone.utc)
        except ValueError:
            continue
        if initialized.timestamp()*1000 < as_of-90*DAY:
            path.unlink()
    return entries


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref", default="origin/livesky-data")
    parser.add_argument("--output", type=pathlib.Path, required=True)
    parser.add_argument("--as-of", help="UTC ISO timestamp for a reproducible build")
    parser.add_argument("--stamp-pilot-publication", action="store_true",
                        help="Date newly indexed pilot versions at the archive build and retain prior dates")
    parser.add_argument("--import-export", type=pathlib.Path, action="append", default=[])
    parser.add_argument("--import-satellite", type=pathlib.Path)
    parser.add_argument("--include-event-date", action="append", default=[])
    args = parser.parse_args()
    as_of = int((dt.datetime.fromisoformat(args.as_of).timestamp() if args.as_of else time.time()) * 1000)
    import_exports(args.output,args.import_export,args.import_satellite,args.include_event_date)
    entries = build(args.ref, args.output, as_of, stamp_pilot_publication=args.stamp_pilot_publication)
    print(json.dumps({"runs": len(entries), "bytes": sum((args.output / row["path"]).stat().st_size
                                                         for row in entries)}))


if __name__ == "__main__":
    main()
