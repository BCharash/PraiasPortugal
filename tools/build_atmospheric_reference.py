"""Convert the verified Lab 7C NPZ and companion JSON to browser assets."""

import argparse
import hashlib
import json
from pathlib import Path
import zlib

import numpy as np


VERSION = "lab07c-a1-v1"
SOURCE_HASHES = {
    "npz": "1da9652fadc6542e93ff96b0fa291cedb7af9e338dc93dca8abb52cb4fbf4cf1",
    "json": "00bb3d555b789f86a1c55f64b489235044ece494ac1839c884b546879da92cec",
}
SHAPE = (19, 33, 49, 3)
PROFILES = {
    "clear": (.06, 1.3, .90, .65),
    "haze": (.30, 1.5, .95, .70),
    "dust-mid": (.50, .30, .92, .80),
}


def build(npz_path, json_path, output):
    for kind, path in (("npz", npz_path), ("json", json_path)):
        if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE_HASHES[kind]:
            raise ValueError(f"Unverified {kind} input: {path}")
    metadata = json.loads(json_path.read_bytes())
    with np.load(npz_path, allow_pickle=False) as source:
        axes = {
            "solar": source["solar_elevation_deg"],
            "view": source["view_elevation_deg"],
            "azimuth": source["relative_azimuth_deg"],
        }
        expected = (
            [-18, -15, -12, -10, -9, -8, -6, -4, -3, -2, 0, 2, 5, 10, 26.5294829, 45, 60, 74, 90],
            90 - (np.arange(33) + .5) * 90 / 33,
            -180 + (np.arange(49) + .5) * 360 / 49,
        )
        for (name, axis), grid in zip(axes.items(), expected):
            if axis.shape != (len(grid),) or not np.allclose(axis, grid, rtol=0, atol=1e-8):
                raise ValueError(f"Unexpected {name} axis")
        for name, info in metadata["profiles"].items():
            values = source[name]
            if (values.shape != SHAPE or list(SHAPE) != info["shape"] or
                    values.dtype.kind != "f" or values.dtype.itemsize != 4 or
                    not values.flags.c_contiguous or not np.isfinite(values).all() or
                    np.count_nonzero(values < 0) != info["negative_channels"] or info["negative_channels"] != 0):
                raise ValueError(f"Invalid source profile: {name}")

        payload = bytearray()
        profiles = []
        for name, (aod, angstrom, ssa, asymmetry) in PROFILES.items():
            encoded = source[name].astype("<f4", copy=False).tobytes(order="C")
            profiles.append(dict(id=name, aod550=aod, angstrom=angstrom, singleScatteringAlbedo=ssa,
                                 asymmetry=asymmetry, offset=len(payload), bytes=len(encoded),
                                 source=metadata["profiles"][name]["source"]))
            payload.extend(encoded)

    digest = hashlib.sha256(payload).hexdigest()
    filename = f"{VERSION}-{digest[:16]}.bin"
    manifest = dict(version=VERSION, encoding="float32-le", axisOrder=["solar", "view", "azimuth", "rgb"],
                    shape=list(SHAPE), angleUnits="degrees", azimuthPeriod=360,
                    rgb="Integrated linear sRGB in source radiance units, without display exposure",
                    sourceDescription=metadata["description"], sourceSha256=SOURCE_HASHES,
                    wavelengths=81, scatteringOrders=24, attribution="Lab 7C, based on Eric Bruneton's atmospheric scattering model",
                    license="Bruneton-LICENSE.txt", axes={key: value.tolist() for key, value in axes.items()},
                    profiles=profiles, asset=filename, bytes=len(payload), sha256=digest,
                    crc32=f"{zlib.crc32(payload):08x}")
    output.mkdir(parents=True, exist_ok=True)
    (output / filename).write_bytes(payload)
    (output / f"{VERSION}.json").write_bytes((json.dumps(manifest, indent=2) + "\n").encode("utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("npz", type=Path)
    parser.add_argument("metadata", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.npz, args.metadata, args.output)
