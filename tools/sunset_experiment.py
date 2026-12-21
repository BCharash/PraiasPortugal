"""Plan and acquire a bounded, one-time sunset research capture. No production writes."""
import argparse
import gzip
import hashlib
import json
import math
import pathlib
import subprocess
import time
import urllib.parse
from datetime import datetime, timezone

from livesky_model_probe import SITES

PRESSURES = (1000,975,950,925,900,850,800,700,600,500,400,300,250,200)
NATIVE = ("cloud_cover","cloud_cover_low","cloud_cover_mid","cloud_cover_high")
PRESSURE_FAMILIES = ("cloud_cover","relative_humidity","temperature","geopotential_height")
LOCAL = ("visibility","direct_normal_irradiance","direct_radiation","diffuse_radiation","shortwave_radiation",
         "direct_normal_irradiance_instant","direct_radiation_instant","diffuse_radiation_instant",
         "shortwave_radiation_instant","boundary_layer_height","temperature_2m","relative_humidity_2m",
         "dew_point_2m","surface_pressure","convective_cloud_base","convective_cloud_top")
FIELDS = NATIVE + tuple(f"{name}_{level}hPa" for level in PRESSURES for name in PRESSURE_FAMILIES) + LOCAL
ORIGIN = (39.171180,-9.358590)
ICON = "https://single-runs-api.open-meteo.com/v1/forecast"
META = "https://api.open-meteo.com/data/dwd_icon_global_native/static/meta.json"
AEROSOL = "https://air-quality-api.open-meteo.com/v1/air-quality"
CAP = 1800


def destination(lat,lon,bearing,distance):
    p,l,a = map(math.radians,(lat,lon,bearing))
    d = distance/6371
    y = math.asin(math.sin(p)*math.cos(d)+math.cos(p)*math.sin(d)*math.cos(a))
    x = l+math.atan2(math.sin(a)*math.sin(d)*math.cos(p),math.cos(d)-math.sin(p)*math.sin(y))
    return round(math.degrees(y),5),round((math.degrees(x)+540)%360-180,5)


def design(azimuth):
    distances = list(range(0,101,10)) + list(range(120,301,20)) + list(range(325,501,25)) + list(range(550,1001,50))
    result = []
    for distance in distances:
        step = 10 if distance<=100 else 20 if distance<=300 else 25 if distance<=500 else 50
        width = max(30, min(distance*.28,75), distance*math.tan(math.radians(10)))
        # Retain along-corridor resolution; taper lateral density between centre and flanks.
        cross_step = step if distance<=60 else 2*step
        half = max(1,round(width/cross_step))
        for offset in range(-half,half+1):
            cross = width*offset/half
            point = destination(*ORIGIN,azimuth+math.degrees(math.atan2(cross,distance)),math.hypot(distance,cross))
            result.append({"latitude":point[0],"longitude":point[1],"alongKm":distance,"crossKm":cross})
    for along in (-15,-7,7,15):
        for cross in (-12,0,12):
            point = destination(*ORIGIN,azimuth+math.degrees(math.atan2(cross,along)),math.hypot(along,cross))
            result.append({"latitude":point[0],"longitude":point[1],"alongKm":along,"crossKm":cross})
    return list({(p["latitude"],p["longitude"]):p for p in result}.values())


def request(endpoint, params, label, directory, ledger, estimated):
    local = directory/(label+".json")
    url = endpoint+"?"+urllib.parse.urlencode(params)
    if local.exists():
        prior = next((row for row in ledger if row["label"]==label),None)
        body = local.read_bytes()
        if not prior or prior["url"] != url or prior.get("sha256") != hashlib.sha256(body).hexdigest():
            raise RuntimeError(f"Existing raw response does not match ledger: {label}")
        if prior["httpStatus"] != 200 or prior["exitCode"]:
            raise RuntimeError(f"Previously recorded failure: {label}")
        return json.loads(body)
    if sum(row["estimatedWeightedCalls"] for row in ledger)+estimated > CAP:
        raise RuntimeError("Experiment budget cap would be exceeded")
    if estimated:
        # Leave headroom under the public 600/minute limit for other users of the egress IP.
        while True:
            now=time.time()
            recent=[row for row in ledger if row["estimatedWeightedCalls"] and
                    now-datetime.fromisoformat(row["startedAtUtc"]).timestamp()<62]
            if sum(row["estimatedWeightedCalls"] for row in recent)+estimated<=500:
                break
            oldest=datetime.fromisoformat(recent[0]["startedAtUtc"]).timestamp()
            time.sleep(max(.1,oldest+62-now))
    record = {"label":label,"url":url,"parameters":params,"estimatedWeightedCalls":estimated,
              "startedAtUtc":datetime.now(timezone.utc).isoformat()}
    ledger.append(record)
    save(directory/"ledger.json",ledger)
    started=time.monotonic()
    result = subprocess.run(["curl","--silent","--show-error","--max-time","45","--max-filesize","14000000",
                             "--write-out","\n%{http_code}",url],stdout=subprocess.PIPE,check=False)
    payload,_,status = result.stdout.rpartition(b"\n")
    if not status.isdigit():
        payload,status=result.stdout,b"0"
    local.write_bytes(payload)
    record.update(completedAtUtc=datetime.now(timezone.utc).isoformat(),httpStatus=int(status),exitCode=result.returncode,
                  seconds=round(time.monotonic()-started,3),bytes=len(payload),sha256=hashlib.sha256(payload).hexdigest())
    save(directory/"ledger.json",ledger)
    if record["httpStatus"]!=200 or result.returncode:
        raise RuntimeError(f"{label} failed, HTTP {record['httpStatus']}; raw body and ledger preserved")
    return json.loads(payload)


def save(path, value):
    path.write_text(json.dumps(value,ensure_ascii=False,indent=2,allow_nan=False),encoding="utf-8")


def rows_from(data,count):
    rows = [data] if isinstance(data,dict) else data
    if len(rows)!=count or not all(isinstance(row.get("hourly"),dict) for row in rows):
        raise ValueError("Unexpected provider row structure")
    if count>1 and any("location_id" in row for row in rows):
        if sorted(row.get("location_id",0) for row in rows)!=list(range(count)):
            raise ValueError("Unexpected returned location identities")
        rows.sort(key=lambda row:row.get("location_id",0))
    return rows


def coordinates(points):
    return {key:",".join(str(point[key]) for point in points) for key in ("latitude","longitude")}


def run(args):
    points = design(args.azimuth)
    coarse = [{"latitude":lat,"longitude":lon} for lat,lon in SITES]
    aerosols = [point for point in points if abs(point["crossKm"])<.001 and point["alongKm"] in
                (0,40,80,140,220,300,400,500,650,800,1000)]
    estimate=(len(points)+len(coarse))*len(FIELDS)/10+len(aerosols)+len(FIELDS)/10
    plan = {"origin":{"latitude":ORIGIN[0],"longitude":ORIGIN[1]},"sunsetAzimuth":args.azimuth,
            "corridorLocations":len(points),"coarseComparators":len(coarse),"aerosolLocations":len(aerosols),
            "fields":len(FIELDS),"maximumEstimatedCostIncludingProbe":estimate,"hardCap":CAP}
    print(json.dumps(plan),flush=True)
    if not args.acquire:
        return
    if estimate>CAP:
        raise RuntimeError("Planned request cost exceeds experiment cap")
    args.directory.mkdir(exist_ok=args.resume)
    raw=args.directory/"raw"
    raw.mkdir(exist_ok=args.resume)
    save(args.directory/"plan.json",{**plan,"corridor":points,"coarse":coarse,"aerosols":aerosols})
    ledger=json.loads((raw/"ledger.json").read_bytes()) if args.resume else []
    metadata=request(META,{},"icon-metadata",raw,ledger,0)
    run_ms=metadata["last_run_initialisation_time"]*1000
    run_id=datetime.fromtimestamp(run_ms/1000,timezone.utc).strftime("%Y-%m-%dT%H:%M")
    if not 600<=time.time()-metadata["last_run_availability_time"] or time.time()-run_ms/1000>18*3600:
        raise RuntimeError("Latest complete ICON metadata is not ready or is too old")
    base = {"models":"icon_global","run":run_id,"timezone":"GMT","forecast_days":3}
    fields=FIELDS
    try:
        request(ICON,{**base,**coordinates(points[:1]),"cell_selection":"nearest","elevation":"nan",
                      "hourly":",".join(fields)},"capability-probe",raw,ledger,len(fields)/10)
    except RuntimeError:
        if ledger[-1]["httpStatus"]!=400:
            raise
        # Only syntax/schema failures permit a smaller retry, within the same hard cap.
        fallback_pressures=(1000,950,925,900,850,800,700,600,500,400,300,250,200)
        fields=NATIVE+tuple(f"{name}_{level}hPa" for level in fallback_pressures for name in PRESSURE_FAMILIES)+LOCAL[:-2]
        request(ICON,{**base,**coordinates(points[:1]),"cell_selection":"nearest","elevation":"nan",
                      "hourly":",".join(fields)},"capability-reduced",raw,ledger,len(fields)/10)
    normalized=[]
    for name,locations in (("corridor",points),("coarse",coarse)):
        for i in range(0,len(locations),32):
            group=locations[i:i+32]
            label=f"{name}-{i//32:02d}"
            prior=next((row for row in ledger if row["label"]==label),None)
            if name=="corridor" and prior and prior["httpStatus"]==429:
                group=[group[round(j*(len(group)-1)/9)] for j in range(10)]
                label+="-reduced-after-429"
            config={} if name=="coarse" else {"cell_selection":"nearest","elevation":",".join("nan" for _ in group)}
            payload=request(ICON,{**base,**coordinates(group),**config,"hourly":",".join(fields)},label,raw,ledger,
                            len(group)*len(fields)/10)
            for point,row in zip(group,rows_from(payload,len(group))):
                if row.get("utc_offset_seconds")!=0:
                    raise ValueError("Provider timestamp was not UTC")
                normalized.append({"group":name,"request":label,"requested":point,
                    "returned":{"latitude":row["latitude"],"longitude":row["longitude"],"elevationMetres":row.get("elevation")},
                    "hourly":row["hourly"],"units":row.get("hourly_units")})
    if aerosols:
        try:
            payload=request(AEROSOL,{**coordinates(aerosols),"domains":"cams_global","timezone":"GMT",
                "forecast_days":3,"hourly":"aerosol_optical_depth,dust,sea_salt_aerosol,pm10,pm2_5"},
                "cams-global",raw,ledger,len(aerosols))
            save(args.directory/"aerosol.json",{"model":"CAMS global","initializationTimeMs":None,
                 "requested":aerosols,"rows":rows_from(payload,len(aerosols))})
        except RuntimeError as error:
            print(str(error),flush=True)
    product={"provider":"Open-Meteo","model":"ICON Global","initializationTimeMs":run_ms,
             "providerAvailabilityTimeMs":metadata["last_run_availability_time"]*1000,
             "pressureLevelsHPa":PRESSURES,"fields":fields,"columns":normalized}
    save(args.directory/"icon-normalized.json",product)
    encoded=(args.directory/"icon-normalized.json").read_bytes()
    summary={"run":run_id,"forecastAttempts":sum(row["estimatedWeightedCalls"]>0 for row in ledger),
             "estimatedWeightedCalls":round(sum(row["estimatedWeightedCalls"] for row in ledger),2),
             "normalizedSha256":hashlib.sha256(encoded).hexdigest(),"normalizedGzipBytes":len(gzip.compress(encoded)),
             "normalizedColumns":len(normalized)}
    save(args.directory/"summary.json",summary)
    print(json.dumps(summary),flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--azimuth",required=True,type=float)
    parser.add_argument("--directory",required=True,type=pathlib.Path)
    parser.add_argument("--acquire",action="store_true")
    parser.add_argument("--resume",action="store_true",help="Reuse matching raw responses and continue the same ledger")
    run(parser.parse_args())
