"""Reproduce the v1 geographical support diagnostics and audit a completed research capture."""
import argparse
import csv
import json
import math
import pathlib
from collections import Counter

from sunset_experiment import PRESSURES, destination, save


def horizontal(observer, point):
    a,b=map(math.radians,(observer["latitude"],point["latitude"]))
    delta=math.radians(point["longitude"]-observer["longitude"])
    east=math.cos(b)*math.sin(delta)
    north=math.cos(a)*math.sin(b)-math.sin(a)*math.cos(b)*math.cos(delta)
    up=math.sin(a)*math.sin(b)+math.cos(a)*math.cos(b)*math.cos(delta)
    return 6371*math.atan2(math.hypot(east,north),up),(math.degrees(math.atan2(east,north))+360)%360


def altitude(distance,height):
    angle=distance/6371
    return math.degrees(math.atan2((6371+height)*math.cos(angle)-6371,(6371+height)*math.sin(angle)))


def baseline(export, output):
    observer=export["observer"]
    columns=export["sources"]["regionalBundle"]["model"]["cloudColumns"]
    layers=(("low",.4,1.8),("mid",2.8,5.5),("high",7,10))
    records=[]
    colour=[]
    for event in export["events"]:
        for sample in event["intermediates"]:
            sun=sample["sun"]
            for distance in range(15,301,15):
                lat,lon=destination(observer["latitude"],observer["longitude"],sun["azimuth"],distance)
                nearest=min(columns,key=lambda p:horizontal({"latitude":lat,"longitude":lon},p)[0])
                match=horizontal({"latitude":lat,"longitude":lon},nearest)[0]
                d,bearing=horizontal(observer,nearest)
                gap=abs((bearing-sun["azimuth"]+540)%360-180)
                allowed=math.degrees(math.atan2(nearest["supportKm"],d))
                layer=next((name for name,base,top in layers if altitude(d,base)<=max(0,sun["altitude"])<=altitude(d,top)),None)
                records.append({"date":event["date"],"instantMs":sample["instantMs"],"targetKm":distance,
                    "targetLatitude":lat,"targetLongitude":lon,"nearestLatitude":nearest["latitude"],
                    "nearestLongitude":nearest["longitude"],"nearestDistanceKm":match,"supportKm":nearest["supportKm"],
                    "nearestBearingGapDegrees":gap,"permittedBearingGapDegrees":allowed,
                    "intersectedAssumedLayerIfGeographicGateRelaxed":layer,
                    "passesTargetRadius":match<=nearest["supportKm"],"passesBearing":gap<=allowed})
            cells=sample["cells"]
            colour.append({"instantMs":sample["instantMs"],"cells":len(cells),"area":sample["area"],
                "canvas":sample["canvas"],"unnormalizedColourContribution":sum(cell["weight"]*cell["quality"]
                    for cell in cells),"withDirect":sum(cell["weight"]*cell["quality"]*cell["direct"] for cell in cells),
                "withViewAndUpstream":sample["canvas"],"colour":sample["colour"],"glow":sample["glow"]})
    with (output/"baseline-targets.csv").open("w",encoding="utf-8",newline="") as file:
        writer=csv.DictWriter(file,fieldnames=records[0].keys());writer.writeheader();writer.writerows(records)
    save(output/"baseline-colour.json",colour)
    summary={"targets":len(records),"minimumNearestKm":min(row["nearestDistanceKm"] for row in records),
        "maximumNearestKm":max(row["nearestDistanceKm"] for row in records),
        "withinRadius":sum(row["passesTargetRadius"] for row in records),
        "withinRadiusAndBearing":sum(row["passesTargetRadius"] and row["passesBearing"] for row in records),
        "withinRadiusAndAssumedLayer":sum(row["passesTargetRadius"] and bool(row["intersectedAssumedLayerIfGeographicGateRelaxed"])
            for row in records),
        "intersectIgnoringGeographicGates":sum(bool(row["intersectedAssumedLayerIfGeographicGateRelaxed"]) for row in records),
        "maxVisibleArea":max(row["area"] for row in colour),"maxCanvas":max(row["canvas"] for row in colour)}
    save(output/"baseline-summary.json",summary)
    print(summary)


def acquired(product, output):
    counts=Counter()
    below=[]
    group_locations={}
    variable_support=Counter()
    for column in product["columns"]:
        loc=column["returned"]
        group=column["group"]
        group_locations.setdefault(group,[]).append((loc["latitude"],loc["longitude"]))
        hourly=column["hourly"]
        for field in product["fields"]:
            vals=hourly.get(field,[])
            variable_support[field]+=sum(isinstance(value,(int,float)) and math.isfinite(value) for value in vals)
        mask={}
        for level in PRESSURES:
            frames=hourly.get(f"geopotential_height_{level}hPa",[])
            bad=[]
            for i,height in enumerate(frames):
                elevation=loc["elevationMetres"]
                pressure=hourly.get("surface_pressure",[])
                p=pressure[i] if i<len(pressure) else None
                below_terrain=isinstance(elevation,(int,float)) and isinstance(height,(int,float)) and height<elevation
                below_surface=isinstance(p,(int,float)) and level>p
                if below_terrain or below_surface:
                    bad.append(i)
            if bad:
                mask[str(level)]=bad
                counts[group]+=len(bad)
        if mask:
            below.append({"group":group,"requested":column["requested"],"request":column["request"],
                          "returned":loc,"excludeHourlyIndicesByPressureHPa":mask})
    save(output/"below-terrain-exclusions.json",below)
    result={"groupCells":{name:{"requested":len(points),"distinctReturned":len(set(points)),
        "duplicateReturned":len(points)-len(set(points))} for name,points in group_locations.items()},
        "belowTerrainOrSurfaceFlags":dict(counts),"finiteValuesByVariable":dict(variable_support),
        "allNullOrAbsentVariables":[field for field in product["fields"] if variable_support[field]==0],
        "firstValidTimeUtc":min(column["hourly"]["time"][0] for column in product["columns"]),
        "lastValidTimeUtc":max(column["hourly"]["time"][-1] for column in product["columns"])}
    save(output/"coverage-audit.json",result)
    print(result)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export",type=pathlib.Path)
    parser.add_argument("directory",type=pathlib.Path)
    args=parser.parse_args()
    baseline(json.loads(args.export.read_bytes()),args.directory)
    path=args.directory/"icon-normalized.json"
    if path.exists():
        acquired(json.loads(path.read_bytes()),args.directory)
