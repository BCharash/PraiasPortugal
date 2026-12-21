"""Publish at most four weighted-request attempts per UTC day to livesky-data."""
import argparse
import datetime as dt
import json
import pathlib
import subprocess
import time
import urllib.request

from livesky_model_probe import fetch_run, FIELDS, SITES

META = "https://api.open-meteo.com/data/dwd_icon_global_native/static/meta.json"
FEED = "mainland-portugal-v1.json"
LEDGER = "icon-acquisition.json"
HOUR = 3600


def eligible(meta, now, latest, attempts):
    run, ready = (meta.get(k) for k in ("last_run_initialisation_time","last_run_availability_time"))
    if type(run) is not int or type(ready) is not int or run % (6*HOUR) or not 0 <= now-run < 18*HOUR:
        return "invalid-or-old-metadata"
    if not run <= ready <= now-600:
        return "waiting-for-provider"
    if latest >= run:
        return "already-published"
    same = [row for row in attempts if row["initializationEpoch"] == run]
    if len(same)>=2 or (same and now-same[-1]["attemptEpoch"] < 1800):
        return "run-retry-limit"
    if sum(row["attemptEpoch"]//86400 == now//86400 for row in attempts)>=4:
        return "daily-budget-exhausted"
    return None


def json_file(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def store(path, value):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value,separators=(",",":"),allow_nan=False),encoding="utf-8")
    temporary.replace(path)


def publish(directory, *files, message):
    def git(*args):
        subprocess.run(["git","-C",str(directory),*args],check=True)
    git("add","--",*files)
    git("-c","user.name=Praias LiveSky","-c","user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit","-m",message)
    git("push","origin","HEAD:refs/heads/livesky-data")


def main(directory):
    now = int(time.time())
    with urllib.request.urlopen(META,timeout=12) as response:
        meta = json.loads(response.read(32768))
    latest = json_file(directory/FEED,{}).get("model",{}).get("initializedAtMs",0)//1000
    attempts = [row for row in json_file(directory/LEDGER,[]) if row["attemptEpoch"] >= now-14*86400]
    reason = eligible(meta,now,latest,attempts)
    if reason:
        print(json.dumps({"metadataRequests":1,"forecastRequests":0,"status":reason}))
        return
    cycle = meta["last_run_initialisation_time"]
    run = dt.datetime.fromtimestamp(cycle,dt.timezone.utc).strftime("%Y-%m-%dT%H:%M")
    row = {"attemptEpoch":now,"initializationEpoch":cycle,"providerAvailableEpoch":meta["last_run_availability_time"],
           "estimatedWeightedCalls":len(SITES)*len(FIELDS)/10,"status":"reserved"}
    attempts.append(row)
    # Persist the charged slot first. Interrupted jobs cannot reclaim a budget slot.
    store(directory/LEDGER,attempts)
    publish(directory,LEDGER,message=f"Reserve ICON acquisition {run}")
    try:
        product, measurements = fetch_run(run)
    except Exception as error:
        row.update(status="failed",forecastRequests=1,
                   error=type(error).__name__,httpStatus=getattr(error,"code",None))
        store(directory/LEDGER,attempts)
        publish(directory,LEDGER,message=f"Record failed ICON acquisition {run}")
        print(json.dumps(row),flush=True)
        raise
    valid_times = [frame["validTimeMs"] for column in product["model"]["cloudColumns"] for frame in column["frames"]
                   if any(value is not None for value in frame["cover"].values())]
    row.update(status="published",forecastRequests=1,publicationTimeMs=int(time.time()*1000),
               receivedAtMs=product["receivedAtMs"],firstValidTimeMs=min(valid_times),lastValidTimeMs=max(valid_times),
               measurements=measurements)
    product["model"].update(providerAvailableAtMs=row["providerAvailableEpoch"]*1000,
                            publicationTimeMs=row["publicationTimeMs"])
    store(directory/LEDGER,attempts)
    store(directory/FEED,product)
    publish(directory,LEDGER,FEED,message=f"Publish ICON Global {run} UTC")
    print(json.dumps(row),flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory",type=pathlib.Path)
    main(parser.parse_args().directory)
