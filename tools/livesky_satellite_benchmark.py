"""Benchmark retained KNMI NetCDF mask/top files. No provider requests."""
import argparse
import gzip
import json
import math
import pathlib
import statistics
import time
import warnings

import numpy as np
from scipy.io import netcdf_file


def decode(path, name):
    with netcdf_file(path, "r", mmap=False) as dataset:
        field = dataset.variables[name]
        data = np.squeeze(field[:].copy())
        x, y = (dataset.variables[axis][:].copy() for axis in ("x", "y"))
        scan = float(dataset.variables["time"][0])
        available = np.isfinite(data) & (data != getattr(field, "_FillValue", np.nan))
        if data.shape != (len(y), len(x)):
            raise ValueError(f"{name} must be a single latitude-major scan")
        return data, available, x, y, scan


def blocks(values, factor):
    rows, cols = values.shape
    padded = np.pad(values, ((0, -rows % factor), (0, -cols % factor)), "constant", constant_values=np.nan)
    return padded.reshape(padded.shape[0]//factor, factor, padded.shape[1]//factor, factor)


def prepare(mask, height, factor):
    if factor == 1:
        return mask, height
    mask_blocks = blocks(mask.astype(float), factor)
    valid = np.isin(mask_blocks, (0, 1))
    cloud = mask_blocks == 1
    present = np.isfinite(mask_blocks).sum(axis=(1,3))
    cloudy = cloud.sum(axis=(1,3))
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        tops = np.nanmedian(blocks(height.astype(float),factor),axis=(1,3))
    invalid = ((mask_blocks == 255).sum(axis=(1,3)) > 0) | (present != valid.sum(axis=(1,3)))
    down = np.where(invalid,255,np.where(2*cloudy >= present,1,0)).astype(np.uint8)
    return down, np.where(down == 1,tops,np.nan)


def compact(mask, top):
    metres = np.where(np.isfinite(top), np.rint(top), 65535).astype("<u2")
    return mask.tobytes() + metres.tobytes()


def parallax_shift(latitude, longitude, height_km, sub_satellite_longitude):
    """Approximate ground-to-cloud displacement assuming uncorrected geolocation."""
    radius, orbit = 6371., 42164.
    p, longitude, subpoint = map(math.radians, (latitude, longitude, sub_satellite_longitude))
    ground = radius * np.array([math.cos(p)*math.cos(longitude), math.cos(p)*math.sin(longitude),math.sin(p)])
    satellite = orbit * np.array([math.cos(subpoint),math.sin(subpoint),0.])
    ray = ground-satellite
    ray /= np.linalg.norm(ray)
    projection = float(np.dot(satellite,ray))
    distance = -projection-math.sqrt(projection**2-orbit**2+(radius+height_km)**2)
    cloud = satellite+distance*ray
    cosine = np.dot(ground,cloud)/(radius*np.linalg.norm(cloud))
    return radius*math.acos(float(np.clip(cosine,-1,1)))


def benchmark(mask_path, height_path):
    start = time.process_time()
    mask, known, x, y, scan = decode(mask_path,"cldmask")
    top, has_height, xx, yy, height_scan = decode(height_path,"cth")
    if scan != height_scan or not np.array_equal(x,xx) or not np.array_equal(y,yy):
        raise ValueError("Mask/top timestamps and returned grids must align")
    source_mask = np.where(known & ((mask == 0) | ((mask == 1) & has_height & (top > 0) & (top < 20000))),
                           mask,255).astype(np.uint8)
    source_top = np.where(source_mask == 1,top,np.nan)
    decode_ms = (time.process_time()-start)*1000
    results = []
    for factor in (1,2,4):
        timings = []
        for _ in range(25):
            start = time.perf_counter()
            coarse, heights = prepare(source_mask,source_top,factor)
            packed = compact(coarse,heights)
            compressed = gzip.compress(packed,6)
            timings.append((time.perf_counter()-start)*1000)
        assert gzip.decompress(compressed) == packed
        comparison = coarse.repeat(factor,axis=0).repeat(factor,axis=1)[:mask.shape[0],:mask.shape[1]]
        eligible = (source_mask != 255) & (comparison != 255)
        results.append({"requestedApproxKm":2*factor,"shape":coarse.shape,
                        "packedBytes":len(packed),"gzipBytes":len(compressed),
                        "prepareP50Ms":round(statistics.median(timings),3),
                        "prepareP95Ms":round(sorted(timings)[23],3),
                        "knownCellAgreement":round(float(np.mean(comparison[eligible] == source_mask[eligible])),4),
                        "lostKnownCells":int(np.sum((source_mask != 255) & (comparison == 255)))})
    return {"scanEpochSeconds":scan,"inputBytes":mask_path.stat().st_size+height_path.stat().st_size,
            "netcdfDecodeCpuMs":round(decode_ms,3),"layouts":results,
            "illustrativeParallaxKmAtSantaRita":{str(height):round(parallax_shift(39.17,-9.36,height,0),3)
                                                for height in (1,5,10)}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mask",type=pathlib.Path)
    parser.add_argument("height",type=pathlib.Path)
    args = parser.parse_args()
    print(json.dumps(benchmark(args.mask,args.height),indent=2))
