"""From the project root: python -B model/dusmanlar/build.py [0 1 ... 10]"""
import os
import sys
from pathlib import Path

for name in ('OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ[name] = '1'
import cv2
import numpy as np
from masks import views
from shape import hull, mesh
from bake import bake
from export import glb

NAMES = ['Baharatci', 'Tersaneci', 'Cinici', 'CatilarinHirsizi', 'SarnicBekcisi',
         'Laleci', 'Topcu', 'BogazAkincisi', 'Balikci', 'KuleBeyi', 'SeyyarSatici']


def build(i):
    if i == 10:
        from vendor import build_vendor
        return build_vendor()
    stem = str(i)
    images = views(i)
    vol = hull(i, images)
    p, f, fn, vn = mesh(vol)
    vertex, faces, uv, atlas = bake(i, images, vol, p, f, fn, vn)
    assert (uv >= 0).all() and (uv <= 1).all()
    model = p[vertex]*[1,-1,1]
    model[:,1] -= model[:,1].min()
    model *= 2.5/model[:,1].max()
    # Remove sub-millimetre differences from marching cubes on the soles.
    for s in (-1, 1):
        foot = (model[:,0]*s > 0) & (model[:,1] < .1)
        y = model[foot,1]
        model[foot,1] = (y-y.min()) * (.1/(.1-y.min()))
    for quality in range(92, 69, -2):
        ok, jpg = cv2.imencode('.jpg', atlas, [cv2.IMWRITE_JPEG_QUALITY, quality,
                                               cv2.IMWRITE_JPEG_OPTIMIZE, 1])
        assert ok
        data = glb(NAMES[i], model.astype('<f4'), vn[vertex].astype('<f4'), uv, faces, jpg)
        if len(data) <= 500000:
            break
    path = Path(__file__).with_name(f'{stem}.glb')
    path.write_bytes(data)
    print(i, NAMES[i], len(vertex), len(faces), np.round(np.ptp(model,axis=0),3),
          'JPEG', quality, len(data), flush=True)


if __name__ == '__main__':
    cv2.setNumThreads(2)
    for index in (map(int, sys.argv[1:]) if sys.argv[1:] else range(len(NAMES))):
        build(index)
