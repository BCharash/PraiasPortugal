"""Run one explicitly budgeted tranche of the two-beach ICON developer pilot."""
import argparse
import datetime as dt
import gzip
import json
import math
import pathlib
import time
import urllib.parse
import urllib.request
import urllib.error

from livesky_archive import WEATHER_FIELDS, auxiliary, encode, pack, write
from livesky_model_probe import LAYERS, millis
from livesky_publish import publish

TIERS = {"disk": 24, "scenery": 12, "upstream": 12}
ENDPOINT = "https://single-runs-api.open-meteo.com/v1/forecast"
BOUNDS = {"south": 39.10, "north": 39.20, "west": -9.43, "east": -9.31}
PILOT_BEACHES = (
    {"id":"7ef7a620-c8ea-45c1-8c77-3dfcb77968a4","latitude":39.17118,"longitude":-9.35859},
    {"id":"fb020fed-222e-42cf-9c3d-df36f239c1b4","latitude":39.13865,"longitude":-9.37952},
)


def publish_reservation(publication, ledger):
    if publication:
        publish(publication, ledger.relative_to(publication), message=f"Reserve {ledger.name}")


def local_capture(output, event_day, publication=None, window=None):
    """Fetch only local fields unavailable from the research exports."""
    event_day = dt.date.fromisoformat(event_day).isoformat()
    ledger = output / f"pilot-local-ledger-{event_day}.json"
    started = int(time.time()*1000)
    tasks = [
        ("local-weather","https://api.open-meteo.com/v1/forecast",PILOT_BEACHES,
         WEATHER_FIELDS,{},"Open-Meteo Best Match"),
        ("local-aerosol","https://air-quality-api.open-meteo.com/v1/air-quality",PILOT_BEACHES,
         ("aerosol_optical_depth","dust"),{"domains":"cams_global"},"CAMS AOD 550 nm"),
    ]
    if window:
        start, end = window
        hour = 3600000
        required = set(range(start//hour*hour, (end+hour-1)//hour*hour+1, hour))
        existing = [json.loads(gzip.decompress(path.read_bytes())) for path in output.glob("evidence-*.json.gz")]
        def reusable(kind, site):
            return any(row["kind"]==kind and row.get("location")==site and required.issubset(
                frame[0] for frame in row["series"]["frames"]
                if all(value is not None for value in (frame[1:] if kind=="local-weather" else frame[1:2])))
                for row in existing)
        tasks = [(kind,endpoint,[site for site in sites if not reusable(kind,site)],fields,extra,source)
                 for kind,endpoint,sites,fields,extra,source in tasks]
    tasks = [task for task in tasks if task[2]]
    entries = [{"kind":task[0],"charged":len(task[2]),"status":"reserved","reservedAtMs":started}
               for task in tasks]
    with ledger.open("xb") as reservation:
        reservation.write(encode(entries))
    publish_reservation(publication,ledger)
    for (kind,endpoint,sites,fields,extra,source),entry in zip(tasks,entries):
        parameters = {**extra,"timezone":"GMT","start_date":event_day,"end_date":event_day,
                      "hourly":",".join(fields)}
        for field in ("latitude","longitude"):
            parameters[field] = ",".join(str(beach[field]) for beach in sites)
        try:
            with urllib.request.urlopen(endpoint+"?"+urllib.parse.urlencode(parameters),timeout=15) as reply:
                body = reply.read(100001)
            received = int(time.time()*1000)
            if len(body)>100000:
                raise ValueError("Oversize local payload")
            rows = json.loads(body)
            rows = rows if isinstance(rows,list) else [rows]
            if len(rows)!=len(sites):
                raise ValueError("Unexpected local response count")
            for site,response in zip(sites,rows):
                hourly = response["hourly"]
                frames = [[millis(stamp), *(hourly[field][i] for field in fields)]
                          for i,stamp in enumerate(hourly["time"])]
                if not frames or response["utc_offset_seconds"]!=0:
                    raise ValueError("Missing UTC local frames")
                auxiliary(output,{"schemaVersion":1,"kind":kind,"location":site,
                    "receivedAtMs":received,"firstValidTimeMs":frames[0][0],"lastValidTimeMs":frames[-1][0],
                    "provenance":{"endpoint":endpoint,"returnedLatitude":response["latitude"],
                                  "returnedLongitude":response["longitude"],"eventDay":event_day},
                    "series":{"source":source,"retrievedAtMs":received,"domain":extra.get("domains"),"frames":frames}})
            entry.update(status="received",receivedAtMs=received,responseBytes=len(body),
                         uniqueReturned=len({(row["latitude"],row["longitude"]) for row in rows}))
        except Exception as error:
            entry.update(status="failed",error=type(error).__name__,httpStatus=getattr(error,"code",None))
        write(ledger,encode(entries))
    print(json.dumps(entries))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", type=pathlib.Path)
    parser.add_argument("--output", type=pathlib.Path, required=True)
    parser.add_argument("--disk-audit", type=pathlib.Path)
    parser.add_argument("--local-event")
    parser.add_argument("--publication", type=lambda value:pathlib.Path(value).resolve())
    parser.add_argument("--window-ms", type=int, nargs=2)
    args = parser.parse_args()
    if args.local_event:
        if args.plan:
            parser.error("Choose either local capture or a directional tranche")
        local_capture(args.output,args.local_event,args.publication,args.window_ms)
        return
    if not args.plan:
        parser.error("A directional plan is required")
    plan = json.loads(args.plan.read_bytes())
    tier, run, sites = plan["tier"], plan["run"], plan["sites"]
    event_day = dt.date.fromisoformat(plan.get("eventDay",run[:10])).isoformat()
    initiated = millis(run)
    started = int(time.time() * 1000)
    if tier not in TIERS or not 1 <= len(sites) <= TIERS[tier]:
        parser.error("Tier exceeds its authorized location limit")
    if started < initiated or started - initiated > 48 * 3600000:
        parser.error("Use a recent published ICON run")
    if any(not (30 <= point["latitude"] <= 46 and -23 <= point["longitude"] <= -7) for point in sites):
        parser.error("Location is outside the bounded pilot domain")
    if tier != "disk":
        result = json.loads(args.disk_audit.read_bytes()) if args.disk_audit else {}
        disk = result.get("sites", [])
        if result.get("run") != run or result.get("eventDay") != event_day or result.get("tier") != "disk" or sorted(row.get("site","") for row in disk) != ["praia-da-fisica","santa-rita-sul"] or any(
                row.get("diskFraction", 0) < .90 for row in disk):
            parser.error("Both beaches must pass the measured disk coverage gate")
    args.output.mkdir(parents=True, exist_ok=True)
    ledger = args.output / ("pilot-ledger-" + event_day + ".json")
    lock = args.output / ".pilot-directional.lock"
    try:
        reservation = lock.open("x")
    except FileExistsError:
        parser.error("A directional acquisition is already reserved in this archive")
    try:
        run_tranche(parser,args,ledger,event_day,tier,run,sites,initiated,started)
    finally:
        reservation.close()
        lock.unlink()


def directional_params(run, sites):
    return {"latitude":",".join(str(p["latitude"]) for p in sites),
            "longitude":",".join(str(p["longitude"]) for p in sites),
            "hourly":",".join("cloud_cover_"+layer for layer in LAYERS),
            "run":run,"models":"icon_global","timezone":"GMT","forecast_days":2,
            "cell_selection":"nearest","elevation":",".join("nan" for _ in sites)}


def run_tranche(parser,args,ledger,event_day,tier,run,sites,initiated,started):
    entries = json.loads(ledger.read_bytes()) if ledger.exists() else []
    for other in args.output.glob("pilot-ledger-*.json"):
        if other != ledger and any(entry["run"] == run for entry in json.loads(other.read_bytes())):
            parser.error("This ICON run is already reserved for another event day")
    if any(entry["run"] != run for entry in entries):
        parser.error("All tranches for an event day must use its reserved ICON run")
    if any(entry["tier"] == tier for entry in entries) or sum(entry["charged"] for entry in entries) + len(sites) > 48:
        parser.error("Event-day cap or one-attempt tranche limit reached")
    required = {"scenery":{"disk"},"upstream":{"disk","scenery"}}.get(tier,set())
    received_tiers = {entry["tier"] for entry in entries if entry["status"]=="received"}
    if not required.issubset(received_tiers):
        parser.error("Required earlier tranches have not been received")
    entry = {"tier":tier,"run":run,"eventDay":event_day,"charged":len(sites),"attemptedAtMs":started,
             "requested":sites,"status":"reserved"}
    entries.append(entry)
    write(ledger,encode(entries))
    publish_reservation(getattr(args,"publication",None),ledger)
    params = directional_params(run,sites)
    try:
        with urllib.request.urlopen(ENDPOINT+"?"+urllib.parse.urlencode(params),timeout=30) as reply:
            raw = reply.read(1000001)
        if len(raw)>1000000:
            raise ValueError("Oversize pilot payload")
        rows = json.loads(raw)
        rows = rows if isinstance(rows,list) else [rows]
        if len(rows)!=len(sites):
            raise ValueError("Requested and returned counts differ")
        columns = {}
        for row in rows:
            hourly = row["hourly"]
            times = hourly["time"]
            fields = ["cloud_cover_"+layer for layer in LAYERS]
            if row["utc_offset_seconds"]!=0 or any(row["hourly_units"][field]!="%" or
                                                    len(hourly[field])!=len(times) for field in fields):
                raise ValueError("Unexpected times or units")
            identity = (row["latitude"],row["longitude"])
            if not all(math.isfinite(value) for value in identity):
                raise ValueError("Missing returned grid identity")
            frames = [
                {"validTimeMs":millis(stamp),
                 "cover":{layer:hourly[field][i] for layer,field in zip(LAYERS,fields)}}
                for i,stamp in enumerate(times) if millis(stamp)>=initiated
            ]
            if identity in columns and columns[identity]["frames"]!=frames:
                raise ValueError("Conflicting data for the same returned grid identity")
            columns[identity] = {"latitude":identity[0],"longitude":identity[1],"supportKm":12,"frames":frames}
        received = int(time.time()*1000)
        stamp = run.replace(":","").replace("-","")
        source_path = args.output / f"pilot-source-{stamp}.json.gz"
        source = pack({"region":"santa-cruz-pilot-v1","bounds":BOUNDS,"receivedAtMs":received,
                       "model":{"provider":"Open-Meteo","product":"ICON Global","initializedAtMs":initiated,
                                "expiresAtMs":initiated+18*3600000,"cloudColumns":list(columns.values())}},
                      {"endpoint":ENDPOINT,"tranche":tier,"eventDay":event_day,"commitTimeMs":received,
                       "cellSelection":"nearest","elevationCorrection":False})
        source["eventDay"] = event_day
        for column in source["columns"]:
            column.append({"tranche":tier,"receivedAtMs":received})
        if source_path.exists():
            previous = json.loads(gzip.decompress(source_path.read_bytes()))
            merged = {(column[0],column[1]):column for column in previous["columns"]}
            merged.update({(column[0],column[1]):column for column in source["columns"]})
            source["columns"] = list(merged.values())
            source["source"] = {"endpoint":ENDPOINT,"eventDay":event_day,
                                "tranches":[previous["source"],source["source"]],
                                "commitTimeMs":received}
        write(source_path,gzip.compress(encode(source),mtime=0))
        write(args.output / f"pilot-raw-{stamp}-{tier}.json.gz",gzip.compress(raw,mtime=0))
        entry.update(status="received",returned=[[row["latitude"],row["longitude"]] for row in rows],
                     uniqueReturned=len(columns),receivedAtMs=received,responseBytes=len(raw),
                     elapsedMs=received-started)
    except Exception as error:
        entry.update(status="failed",error=type(error).__name__,httpStatus=getattr(error,"code",None))
        if isinstance(error,urllib.error.HTTPError):
            try:
                body=json.loads(error.read(4096))
                entry["providerReason"]=str(body.get("reason",""))[:300]
            except (ValueError,TypeError):
                pass
        write(ledger,encode(entries))
        print(json.dumps(entry))
        raise SystemExit(1) from None
    write(ledger,encode(entries))
    print(json.dumps(entry))


if __name__ == "__main__":
    main()
