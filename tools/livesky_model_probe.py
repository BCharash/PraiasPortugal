"""Fetch one bounded, explicitly initialized ICON run and write a Praias regional bundle."""
import argparse
import datetime as dt
import json
import pathlib
import subprocess
import time
import urllib.parse
import urllib.request

PRESSURES = (1000, 925, 850, 700, 500, 300)
LAYERS = ("low", "mid", "high")
FIELDS = tuple(f"cloud_cover_{layer}" for layer in LAYERS) + tuple(
    f"{field}_{pressure}hPa" for pressure in PRESSURES
    for field in ("wind_speed", "wind_direction", "geopotential_height")
)
# One view-independent tile with extra latitude for summer rise/set bearings.
# The publication bounds describe supported beach locations, not the sample domain.
SITES = [(latitude, longitude) for latitude in (35.8, 37.5, 39.2, 40.9, 42.6)
         for longitude in (-14.0, -12.0, -10.0, -8.0, -6.0)]
BOUNDS = {"south": 36.8, "north": 42.2, "west": -14.2, "east": -7.0}


def millis(value):
    return int(dt.datetime.fromisoformat(value).replace(tzinfo=dt.timezone.utc).timestamp() * 1000)


def bundle(rows, run, received):
    if not isinstance(rows, list) or not rows:
        raise ValueError("Expected multiple returned ICON locations")
    issued = millis(run)
    wind, clouds = [], []
    for row in rows:
        if row.get("utc_offset_seconds") != 0:
            raise ValueError("Expected UTC model timestamps")
        units, hourly = row["hourly_units"], row["hourly"]
        times = hourly["time"]
        expected_units = {"wind_speed": "m/s", "wind_direction": "°", "geopotential_height": "m"}
        for field in FIELDS:
            unit = "%" if field.startswith("cloud_cover") else expected_units[field.rsplit("_", 1)[0]]
            if units.get(field) != unit or len(hourly.get(field, [])) != len(times):
                raise ValueError(f"Unexpected units or dimensions for {field}")
        location = {"latitude": row["latitude"], "longitude": row["longitude"]}
        wind_frames, cloud_frames = [], []
        for index, timestamp in enumerate(times):
            valid = millis(timestamp)
            if valid < issued:
                continue
            cover = {layer: hourly[f"cloud_cover_{layer}"][index] for layer in LAYERS}
            cloud_frames.append({"validTimeMs": valid, "cover": cover})
            levels = [{"heightMetres": hourly[f"geopotential_height_{p}hPa"][index],
                       "speed": hourly[f"wind_speed_{p}hPa"][index],
                       "fromDegrees": hourly[f"wind_direction_{p}hPa"][index]} for p in PRESSURES]
            wind_frames.append({"validTimeMs": valid, "levels": levels})
        clouds.append({**location, "supportKm": 12, "frames": cloud_frames})
        wind.append({**location, "supportKm": 140, "surfaceHeightMetres": row.get("elevation"),
                     "frames": wind_frames})
    if not any(frame["validTimeMs"] <= received for frame in clouds[0]["frames"]):
        raise ValueError("Run has no currently valid cloud frame")
    if not any(value is not None for point in clouds for frame in point["frames"] for value in frame["cover"].values()):
        raise ValueError("Provider returned no cloud coverage data")
    if not any(all(value is not None for value in level.values()) for column in wind
               for frame in column["frames"] for level in frame["levels"]):
        raise ValueError("Provider returned no complete wind levels")
    return {"schemaVersion": 1, "mode": "live", "region": "mainland-portugal-v1", "bounds": BOUNDS,
            "receivedAtMs": received, "model": {"provider": "Open-Meteo", "product": "ICON Global",
            "initializedAtMs": issued, "expiresAtMs": min(received + 8*3600000, issued + 18*3600000),
            "speedUnit": "m/s", "cloudColumns": clouds, "windColumns": wind}}


def fetch_run(run):
    params = {"latitude": ",".join(str(point[0]) for point in SITES),
              "longitude": ",".join(str(point[1]) for point in SITES),
              "hourly": ",".join(FIELDS), "run": run, "models": "icon_global",
              "timezone": "GMT", "wind_speed_unit": "ms", "forecast_days": 2}
    url = "https://single-runs-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(params)
    started = time.monotonic()
    if hasattr(urllib.request, "HTTPSHandler"):
        with urllib.request.urlopen(url, timeout=25) as response:
            raw = response.read(2_000_001)
    else:
        raw = subprocess.check_output(["curl", "--fail", "--silent", "--show-error",
                                       "--max-time", "25", "--max-filesize", "2000000", url])
    if len(raw) > 2_000_000:
        raise ValueError("Response exceeds probe size cap")
    rows = json.loads(raw)
    if len(rows) != len(SITES):
        raise ValueError("Unexpected returned location count")
    product = bundle(rows, run, int(time.time()*1000))
    return product, {"locations":len(rows), "fields":len(FIELDS), "httpRequests":1,
                     "illustrativeWeightedCalls":len(rows)*len(FIELDS)/10,
                     "responseBytes":len(raw), "seconds":round(time.monotonic()-started, 3)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", required=True, help="Explicit UTC ICON cycle, e.g. 2026-12-21T06:00")
    parser.add_argument("--output", required=True, type=pathlib.Path)
    args = parser.parse_args()
    age = time.time() - millis(args.run)/1000
    if not 0 <= age < 18*3600:
        parser.error("Use a current UTC run less than 18 hours old")
    if args.output.exists():
        parser.error("Output already exists")
    product, measurements = fetch_run(args.run)
    with args.output.open("x", encoding="utf-8") as output:
        json.dump(product, output, separators=(",", ":"), allow_nan=False)
    print(json.dumps({**measurements,"bundleBytes":args.output.stat().st_size}))


if __name__ == "__main__":
    main()
