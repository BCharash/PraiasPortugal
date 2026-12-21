"""Backend-only, two-request KNMI pilot for one explicitly identified scan."""
import argparse
import datetime as dt
import json
import os
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

from livesky_model_probe import BOUNDS
from livesky_satellite_benchmark import decode, prepare
import numpy as np


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def acquire(scan, directory, factor, key, ttl):
    # mkdir is the single-host claim. Repeated invocations cannot acquire this scan.
    # Distributed deployments need a persistent region/scan coordinator.
    work = directory / scan.strftime("%Y%m%dT%H%M%SZ")
    work.mkdir(exist_ok=False)
    audit = {"requestedScanTime": scan.isoformat(), "observationTimeMs": None,
             "scanCompletionTimeMs": None, "firstProviderPublicationTimeMs": None,
             "downloadCompletionTimeMs": None, "processingCompletionTimeMs": None,
             "firstClientAvailabilityTimeMs": None, "requests": []}
    endpoint = "https://api.dataplatform.knmi.nl/wms/adaguc-server"
    opener = urllib.request.build_opener(NoRedirect())
    try:
        for name, coverage in (("mask", "cloud_area_fraction"), ("height", "height_at_cloud_top")):
            query = urllib.parse.urlencode({"DATASET":"mtg_cpp_products_1.0", "SERVICE":"WCS",
                "VERSION":"1.0.0", "REQUEST":"GetCoverage", "CRS":"EPSG:4326",
                "BBOX":"-14.8,36.5,-9,39.8", "WIDTH":250, "HEIGHT":180, "FORMAT":"NetCDF3",
                "TIME":scan.strftime("%Y-%m-%dT%H:%M:%SZ"), "COVERAGE":coverage})
            req = urllib.request.Request(endpoint+"?"+query, headers={
                "Authorization":key, "User-Agent":"PraiasPortugal bounded MTG-CPP research pilot"})
            record = {"coverage":coverage, "startedAtMs":int(time.time()*1000)}
            audit["requests"].append(record)
            try:
                with opener.open(req,timeout=25) as response:
                    record["httpStatus"] = response.status
                    content = response.read(2_000_001)
            except urllib.error.HTTPError as error:
                record["httpStatus"] = error.code
                raise
            record.update(bytes=len(content),completedAtMs=int(time.time()*1000))
            if len(content)>2_000_000 or content[:3] != b"CDF":
                raise ValueError("Unexpected NetCDF3 payload or size")
            (work / f"{name}.nc").write_bytes(content)
        received = audit["downloadCompletionTimeMs"] = int(time.time()*1000)
        started = time.perf_counter()
        mask, valid, x, y, observed = decode(work/"mask.nc","cldmask")
        top, has_height, xx, yy, height_time = decode(work/"height.nc","cth")
        if observed != height_time or observed != scan.timestamp() or not np.array_equal(x,xx) or not np.array_equal(y,yy):
            raise ValueError("Coverage did not return the same requested scan and grid")
        audit["observationTimeMs"] = int(observed*1000)
        if y[0] > y[-1]:
            y, mask, valid, top, has_height = y[::-1],mask[::-1],valid[::-1],top[::-1],has_height[::-1]
        if x[0] > x[-1]:
            x, mask, valid, top, has_height = x[::-1],mask[:,::-1],valid[:,::-1],top[:,::-1],has_height[:,::-1]
        if not (np.allclose(np.diff(x), x[1]-x[0]) and np.allclose(np.diff(y), y[1]-y[0])):
            raise ValueError("Coverage does not use a regular grid")
        # Use full aggregation blocks only, preserving a regular grid for the consumer.
        height,width = len(y)//factor*factor,len(x)//factor*factor
        mask,valid,top,has_height = (array[:height,:width] for array in (mask,valid,top,has_height))
        mask = np.where(valid & ((mask == 0) | ((mask == 1) & has_height & (top > 0) & (top < 20000))),mask,255).astype(np.uint8)
        cloud, heights = prepare(mask,np.where(mask == 1,top,np.nan),factor)
        grid = {"longitudes":x[:width].reshape(-1,factor).mean(axis=1).tolist(),
                "latitudes":y[:height].reshape(-1,factor).mean(axis=1).tolist(),
                "mask":cloud.ravel().tolist(),
                "topMetres":np.where(np.isfinite(heights),np.rint(heights),65535).astype(int).ravel().tolist()}
        observed_ms = audit["observationTimeMs"]
        bundle = {"schemaVersion":1,"mode":"live","region":"mainland-portugal-v1","bounds":BOUNDS,
                  "receivedAtMs":received,"satellite":{"schemaVersion":1,"mode":"live","kind":"satellite",
                  "provider":"KNMI","product":"MTG-CPP","observedAtMs":observed_ms,"validTimeMs":observed_ms,
                  "expiresAtMs":observed_ms+ttl*60000,"grid":grid}}
        if bundle["satellite"]["expiresAtMs"] <= received:
            raise ValueError("Scan expired before download completed")
        temporary = work/"bundle.tmp"
        temporary.write_text(json.dumps(bundle,separators=(",", ":")),encoding="utf-8")
        temporary.replace(work/"bundle.json")
        audit.update(processingCompletionTimeMs=int(time.time()*1000),processingMs=round((time.perf_counter()-started)*1000,3),
                     bundleBytes=(work/"bundle.json").stat().st_size,status="processed")
    except Exception as error:
        audit.update(status="failed",errorType=type(error).__name__)
        raise
    finally:
        (work/"audit.json").write_text(json.dumps(audit,indent=2),encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scan",required=True,help="Exact current scan timestamp in UTC ISO 8601")
    parser.add_argument("--directory",required=True,type=pathlib.Path,help="Existing private backend pilot directory")
    parser.add_argument("--delivery-km",type=int,choices=(2,4,8),default=4)
    parser.add_argument("--ttl-minutes",type=int,choices=range(10,61),required=True)
    args = parser.parse_args()
    key = os.environ.get("PRAIAS_KNMI_WCS_KEY")
    if not key:
        parser.error("Configure a WCS-authorized key in the backend environment")
    scan = dt.datetime.fromisoformat(args.scan.replace("Z","+00:00"))
    if scan.tzinfo is None or scan.utcoffset() != dt.timedelta(0) or not 0 <= time.time()-scan.timestamp() < args.ttl_minutes*60:
        parser.error("Provide an unexpired UTC scan")
    acquire(scan,args.directory,args.delivery_km//2,key,args.ttl_minutes)
