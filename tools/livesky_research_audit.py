"""Audit an already published ICON bundle without any network requests."""
import argparse
import gzip
import hashlib
import io
import json
import math
import pathlib
from datetime import datetime, timezone

from livesky_model_probe import PRESSURES, SITES


def audit(file, ledger_file):
    raw = file.read_bytes()
    compressed = io.BytesIO()
    with gzip.GzipFile(fileobj=compressed,mode="wb",compresslevel=6,mtime=0) as archive:
        archive.write(raw)
    bundle = json.loads(raw)
    model = bundle["model"]
    ledger = json.loads(ledger_file.read_bytes())
    cloud, wind = model["cloudColumns"], model["windColumns"]
    times = sorted({frame["validTimeMs"] for column in cloud for frame in column["frames"]})
    def utc(ms):
        return datetime.fromtimestamp(ms/1000,timezone.utc).isoformat() if ms is not None else None
    def stats(values):
        known = [value for value in values if isinstance(value,(int,float)) and math.isfinite(value)]
        return {"known":len(known),"missing":len(values)-len(known),
                "min":min(known,default=None),"max":max(known,default=None)}
    variables = {}
    for layer in ("low","mid","high"):
        variables["cloud_cover_"+layer] = {"unit":"%",**stats([
            frame["cover"].get(layer) for column in cloud for frame in column["frames"]])}
    for index, pressure in enumerate(PRESSURES):
        for field,key,unit in (("geopotential_height","heightMetres","m"),("wind_speed","speed","m/s"),
                               ("wind_direction","fromDegrees","degrees from true north")):
            variables[f"{field}_{pressure}hPa"]={"unit":unit,**stats([
                frame["levels"][index].get(key) for column in wind for frame in column["frames"]])}
    points = []
    for (latitude,longitude),cover,profile in zip(SITES,cloud,wind):
        points.append({"requested":{"latitude":latitude,"longitude":longitude},
            "returned":{"latitude":cover["latitude"],"longitude":cover["longitude"]},
            "modelSurfaceElevationMetres":profile.get("surfaceHeightMetres"),
            "cloudSupportKm":cover["supportKm"],"windSupportKm":profile["supportKm"],
            "hourlyCloudFrames":len(cover["frames"]),"hourlyWindFrames":len(profile["frames"]),
            "geopotentialHeightMetresByPressure":{str(p):stats([f["levels"][i]["heightMetres"]
                for f in profile["frames"]]) for i,p in enumerate(PRESSURES)}})
    return {"schemaVersion":1,"region":bundle["region"],"beachBounds":bundle["bounds"],
        "provider":model["provider"],"model":model["product"],
        "timestampsUTC":{**{key:utc(model.get(key)) for key in
            ("initializedAtMs","issuedAtMs","providerAvailableAtMs","publicationTimeMs","expiresAtMs")},
            "receivedAtMs":utc(bundle["receivedAtMs"]),"firstValid":utc(times[0]),"lastValid":utc(times[-1])},
        "samplingMinutes":sorted({(b-a)/60000 for a,b in zip(times,times[1:])}),
        "leadHoursFromInitialization":[(t-model["initializedAtMs"])/3600000 for t in (times[0],times[-1])],
        "points":points,"variables":variables,"pressureLevelsHPa":PRESSURES,
        "sizes":{"publishedJsonBytes":len(raw),"gzipLevel6Bytes":len(compressed.getvalue()),
                 "sha256":hashlib.sha256(raw).hexdigest()},
        "acquisition":[row for row in ledger if row["initializationEpoch"]*1000==model["initializedAtMs"]]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle",type=pathlib.Path)
    parser.add_argument("ledger",type=pathlib.Path)
    args = parser.parse_args()
    print(json.dumps(audit(args.bundle,args.ledger),indent=2))
