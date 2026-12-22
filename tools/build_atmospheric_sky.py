"""Build the Praias gas/aerosol sky table from the retained Phase II-E3 archive.

Usage: python tools/build_atmospheric_sky.py E3.zip src/js/atmosphericSkyTable.js
NumPy is used only here. The browser uses the generated table.
"""
import argparse
import base64
import json
from pathlib import Path
import sys
import tempfile
import zipfile

import numpy as np


SOLAR = [-18,-16,-14,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,-.5,0,.5,1,2,3,4,6,8,10,12,16,22,30,40,50,60,70,80,90]
VIEW = [0,.5,1,2,3,4.5,6,9,12,17,22,28,35,50,70,90]
BEARING = [0,3,5,8,12,17,22,30,36,45,55,68,80,95,110,145,180]
AOD = [.06,.12,.20,.30]
STEP_KM = 5
CLOUD_HEIGHT = [.1,.7,1.2,2.5,4,6,8.5,11,14]
CLOUD_SUN = [-24,-21,-18,-16,-14,-12,-10,-8,-6,-5,-4,-3,-2,-1,0,1,2,4,7,12,20,35,55,75,90]


def encode_log(values):
    """Unsigned two-byte log encoding preserves relative precision through twilight."""
    code = np.rint((np.log10(np.maximum(values,1e-20))+20)*1000).astype("<u2")
    return base64.b64encode(code.tobytes()).decode("ascii")


def build(spectral, optics, air, cloud_diffuse=False):
    R, top = optics.R, optics.TOP
    observer = np.array([0.,0.,R])
    shells = R + optics.AIR_SHELLS
    # The gas/aerosol pass has no cloud cells. Optical effects of cloud are
    # unknown here even when a cloud fraction forecast is available.
    grid = tuple(np.array(axis) for axis in ([-2000,2000],[-2000,2000],[0,13])) + (
        np.zeros((1,1,1)), np.zeros((1,1,1)))

    def columns(radius, sine):
        radius, sine = np.broadcast_arrays(radius, sine)
        b = radius * sine
        discriminant = b[:,None]**2 + shells**2 - radius[:,None]**2
        root = np.sqrt(np.maximum(0, discriminant))
        cuts = np.concatenate((np.zeros((len(radius),1)), -b[:,None]-root, -b[:,None]+root), axis=1)
        cuts = np.sort(np.maximum(0,cuts), axis=1)
        start, end = cuts[:,:-1], cuts[:,1:]
        half = (end-start)/2
        distance = (end+start)[:,:,None]/2 + half[:,:,None]*optics.GA
        height = np.sqrt(radius[:,None,None]**2 + 2*b[:,None,None]*distance + distance**2)-R
        return np.stack([np.sum((profile(height) @ optics.GB)*half,axis=1) for profile in (
            lambda h:air.density(h,8), lambda h:air.density(h,1.5), spectral.ozone_density)],axis=1)

    def xyz_weights(w):
        # Trapezoidal CIE integration and the archive's single solar reference.
        weight = spectral.cmf(w) * spectral.solar(w)[:,None]
        weight[[0,-1]] *= .5
        return weight/weight[:,1].sum()

    def spectral_coefficients(w, aods):
        return np.stack([spectral.coefficients(w,aod,0,1)[[0,1,3]] for aod in aods])

    def view_path(elevation, point=observer, bearing=0):
        direction = optics.sun(bearing,elevation,0)
        length = optics.length_top(point,direction)
        ground = [distance for distance in optics.roots(point,direction,R) if 1e-7<distance<length]
        if ground:
            length = min(ground)
        q, ds, col, _, h, _, _ = spectral.path(point,direction,grid,"synthetic",1.5,length,STEP_KM)
        return direction,q,ds,col[:,[0,1,3]],h

    def incident(q, sun):
        radius = np.linalg.norm(q,axis=1)
        sine = (q @ sun)/radius
        cut = -np.sqrt(np.maximum(0,1-(R/radius)**2))
        edge = np.sin(np.radians(optics.SUN_RADIUS))
        near = np.abs(sine-cut) <= edge
        above = (sine > cut) & ~near
        indices = np.flatnonzero(above)
        owner = indices.copy()
        paths = columns(radius[above],sine[above])
        weights = np.ones(len(owner))
        if near.any():
            directions = np.array(optics.diskdirs(sun))
            samples = (q[near] @ directions.T)/radius[near,None]
            row, ray = np.nonzero(samples >= cut[near,None])
            owner = np.concatenate((owner,np.flatnonzero(near)[row]))
            weights = np.concatenate((weights,np.full(len(row),1/len(directions))))
            paths = np.concatenate((paths,columns(radius[near][row],samples[row,ray])))
        return owner,paths,weights

    def sky(path, sun, w, aods, light=None):
        direction,q,ds,col,h = path
        owner, paths, weight = light if light is not None else incident(q,sun)
        coeff = spectral_coefficients(w,aods)
        tau = col @ coeff
        previous = np.cumsum(tau,axis=1)-tau
        average = np.divide(-np.expm1(-tau),tau,out=np.ones_like(tau),where=tau>1e-14)
        view = np.exp(-previous)*average*ds[None,:,None]
        direct = np.zeros_like(view)
        if len(owner):
            beam = np.exp(-paths @ coeff)*weight[None,:,None]
            for layer in range(len(aods)):
                np.add.at(direct[layer], owner, beam[layer])
        mu = direction @ sun
        scatter = (air.density(h,8)[None,:,None]*coeff[:,0,None,:]*air.rayleigh(mu) +
                   air.density(h,1.5)[None,:,None]*coeff[:,1,None,:]*(.9*air.hg(mu,.65)))
        return (direct*view*scatter).sum(axis=1) @ xyz_weights(w)

    w = spectral.W[::4]
    if cloud_diffuse:
        def hemisphere_paths(height,nmu,naz):
            point = np.array([0.,0.,R+height])
            nodes,weights = np.polynomial.legendre.leggauss(nmu)
            limb = np.sqrt(1-(R/(R+height))**2)
            # Lower-hemisphere rays change from open atmosphere to surface
            # intersections at the limb. Resolve the narrow open-air interval
            # even when the unsplit Gauss nodes would all hit the ground.
            for side,start,end in ((0,0,1),(1,0,limb),(1,limb,1)):
                for mu,weight in zip(start+(nodes+1)*(end-start)/2,weights*(end-start)/2):
                    elevation = np.degrees(np.arcsin(mu)) * (1 if side==0 else -1)
                    for j in range(naz):
                        bearing = (j+.5)*360/naz
                        yield side,view_path(elevation,point,bearing),2*np.pi*weight*mu/naz

        def flux(paths,elevation):
            sun = optics.sun(0,elevation,0)
            result = np.zeros((len(AOD),2,3))
            for side,path,weight in paths:
                # The E3 boundary integral integrates incident radiance times
                # projected solid angle. Direct disk irradiance is separate.
                result[:,side] += sky(path,sun,w,AOD)*weight
            return result

        values = []
        refinement = []
        for height in CLOUD_HEIGHT:
            paths = tuple(hemisphere_paths(height,4,6))
            for elevation in CLOUD_SUN:
                result = flux(paths,elevation)
                values.extend(result.ravel())
                if height in (1.2,8.5) and elevation in (-6,2):
                    reference = flux(tuple(hemisphere_paths(height,8,12)),elevation)
                    error = np.abs(result[:,:,1]-reference[:,:,1])
                    refinement.append({"height":height,"elevation":elevation,
                        "referenceY":reference[:,:,1].tolist(),"absoluteY":error.tolist(),
                        "relativeY":(error/np.maximum(reference[:,:,1],1e-9)).tolist()})
        assert np.isfinite(values).all() and np.min(values)>=0
        return {"height":CLOUD_HEIGHT,"solar":CLOUD_SUN,"aod":AOD,"flux":encode_log(values)},refinement

    paths = [view_path(elevation) for elevation in VIEW]
    table = []
    disk = []
    for elevation in SOLAR:
        # The display reuses the horizon geometry. Hold tangent extinction
        # below geometric zero for the refraction-positioned disk.
        disk_columns = columns(np.array([R]),np.array([np.sin(np.radians(max(0,elevation)))]))
        disk.extend((np.exp(-disk_columns @ spectral_coefficients(w,AOD))[:,0,:] @ xyz_weights(w)).ravel())
        for path in paths:
            for bearing in BEARING:
                table.extend(sky(path,optics.sun(-bearing,elevation,0),w,AOD).ravel())

    def xy(xyz):
        return xyz[:2]/max(xyz.sum(),1e-20)

    checks = []
    for elevation, altitude, bearing, aod in [
        (60,50,36,.12),(12,6,55,.30),(1,3,12,.06),(-3,6,0,.12),
        (-6,12,36,.12),(-12,1,0,.06),(-18,0,0,.12)
    ]:
        path = paths[VIEW.index(altitude)]
        sun = optics.sun(-bearing,elevation,0)
        light = incident(path[1],sun)
        reduced = sky(path,sun,w,[aod],light)[0]
        reference = sky(path,sun,spectral.W,[aod],light)[0]
        archived = spectral.colour(spectral.compute(observer,path[0],sun,grid,aod=aod,k=0,
                                                     step=STEP_KM)["total"])["XYZ"]
        y_error = abs(reduced[1]-reference[1])/max(reference[1],1e-10)
        xy_error = np.linalg.norm(xy(reduced)-xy(reference))
        archive_error = abs(reference[1]-archived[1])/max(archived[1],1e-10)
        checks.append(dict(solar=elevation,view=altitude,bearing=bearing,aod=aod,
                           relativeY=y_error,xy=xy_error,archiveY=archive_error))
        assert y_error <= .01 and xy_error <= .005 and archive_error <= .01, checks[-1]
    assert np.isfinite(table).all() and np.min(table)>=0
    lattice = np.reshape(table,(len(SOLAR),len(VIEW),len(BEARING),len(AOD),3))
    interpolation = []
    for coordinates in [(34,18,28,.16),(9,4,43,.2),(-2.5,8,7,.1),(-5.5,14,50,.12),(-11,.5,2,.1)]:
        ambient = lattice
        for axis,value in zip((SOLAR,VIEW,BEARING,AOD),coordinates):
            high = np.searchsorted(axis,value)
            low = high-1
            weight = (value-axis[low])/(axis[high]-axis[low])
            ambient = (1-weight)*ambient[low]+weight*ambient[high]
        elevation,altitude,bearing,aod = coordinates
        reference = sky(view_path(altitude),optics.sun(-bearing,elevation,0),spectral.W,[aod])[0]
        error = abs(ambient[1]-reference[1])
        interpolation.append(dict(coordinates=coordinates,absoluteY=error,relativeY=error/max(reference[1],1e-10),
                                  xy=np.linalg.norm(xy(ambient)-xy(reference))))
    return (dict(solar=SOLAR,view=VIEW,bearing=BEARING,aod=AOD,sky=encode_log(table),disk=encode_log(disk)),
            dict(quadrature=checks,interpolation=interpolation))


def javascript_table(table):
    head = "// Generated by tools/build_atmospheric_sky.py from Phase II-E3.\nconst atmosphericSkyTable = {\n"
    for key in ("solar","view","bearing","aod"):
        head += f"    {key}:" + json.dumps(table[key],separators=(",",":")) + ",\n"
    for key in ("disk","sky"):
        encoded = table[key]
        rows = (json.dumps(encoded[i:i+120]) for i in range(0,len(encoded),120))
        head += f"    {key}:\n        " + " +\n        ".join(rows) + ",\n"
    return head + "};\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--cloud-diffuse",action="store_true",help="Write the E3 gas-only cloud boundary flux table")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as work, zipfile.ZipFile(args.archive) as source:
        for name in ("spectral.py","prior_optics.py","radiance.py"):
            member, = [item for item in source.namelist() if item.endswith("/"+name)]
            (Path(work)/name).write_bytes(source.read(member))
        sys.path.insert(0,work)
        import spectral
        import prior_optics
        import radiance
        table,checks = build(spectral,prior_optics,radiance,args.cloud_diffuse)
    if args.cloud_diffuse:
        output = "// Generated by tools/build_atmospheric_sky.py --cloud-diffuse from Phase II-E3.\n"
        output += "const atmosphericCloudDiffuseTable = {\n"
        for key in ("height","solar","aod"):
            output += f"    {key}:" + json.dumps(table[key],separators=(",",":")) + ",\n"
        rows = (json.dumps(table["flux"][i:i+120]) for i in range(0,len(table["flux"]),120))
        output += "    flux:\n        " + " +\n        ".join(rows) + "\n};\n"
    else:
        output = javascript_table(table)
    args.output.write_text(output,encoding="utf-8")
    print(json.dumps(checks,indent=2))


if __name__ == "__main__":
    main()
