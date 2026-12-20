"""Rounded visual hull in sheet coordinates (x right, y down, z forward)."""
import cv2
import fast_simplification
import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes

from masks import MID, HEIGHT

STEP = 4
X = np.arange(-376, 377, STEP)
Z = np.arange(-224, 225, STEP)
Y = np.arange(0, HEIGHT, STEP)
# Landmarks in thousandths of height. Shoulder, arm separation, elbow depth,
# fist depth, nose, crotch. Positive depth is towards the front camera.
LANDMARKS = [
    (288, 496, -70, -40, 170, 744),
    (222, 408, -48, 15, 126, 704),
    (287, 435, -60, -18, 191, 705),
    (214, 341, -43, -9, 122, 625),
    (233, 428, -65, -19, 143, 680),
    (308, 532, -82, -15, 207, 749),
    (260, 462, -70, -14, 173, 715),
    (214, 431, -58, -15, 155, 703),
    (195, 437, -61, -7, 134, 701),
    (311, 487, -49, -10, 212, 711),
]
# Chin overlaps the shoulder in silhouette. Separate it from the chest so
# that a long beard does not cause the entire upper torso to jut forward.
# start, tip, half width, torso depth at start, torso depth at tip
CHINS = {1: (174,283,92,30,96), 5: (277,330,79,24,51),
         6: (221,306,78,25,70), 9: (286,382,91,31,87)}


def depths(index, views):
    # The camera on the character's right sees +Z pointing to image right.
    edges = []
    for _, m in views[1:3]:
        if len(edges):
            m = m[:, ::-1]
        rows = np.nonzero(m.any(1))[0]
        bounds = np.array([m.argmax(1)-MID, MID-1-m[:, ::-1].argmax(1)])
        edges.append(np.array([np.interp(Y, rows, b[rows]) for b in bounds]))
    # Two sheets have one slightly oblique profile with a visible far boot.
    both = edges[1] if index in (0, 4) else np.mean(edges, axis=0)
    if index == 4:
        # Ignore the far knuckles in the oblique side silhouette.
        both[1] = np.minimum(both[1], np.interp(Y, [510,560,645,685,730],
                                               [180,122,113,109,180]))
    if index in (0, 4):
        # The far toe sticks out beyond the instep of the closer boot.
        both[1,Y>=904] = np.interp(Y[Y>=904], [904,925,960,986,996],
            [33,53,79,68,50] if index == 0 else [53,63,88,72,48])
    return ndi.gaussian_filter1d(both, 1.65, axis=1, mode='nearest')


def spans(line):
    d = np.diff(np.r_[0, line, 0].astype(np.int16))
    return [(a, b) for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0]) if b-a > 5]


def hull(index, views):
    shoulder, gap, elbow_z, fist_z, nose, crotch = LANDMARKS[index]
    low, high = depths(index, views)
    # The nose and moustache project from the central part of the face only.
    base = ndi.gaussian_filter1d(high, 6)
    vol = np.zeros((len(Y), len(X), len(Z)), bool)
    front, back = views[0][1], views[3][1][:, ::-1]
    section = cv2.morphologyEx(front & back, cv2.MORPH_CLOSE,
                               np.ones((7, 5), np.uint8))
    for j, y in enumerate(Y):
        z0, z1 = low[j], high[j]
        if z1 - z0 < 5:
            continue

        def ring(a, b, near, far, power=2.25, relief=0):
            sl = slice(*np.searchsorted(X, [a-2, b+3]))
            x = X[sl, None]
            u = np.abs((x - (a+b)/2) / ((b-a)/2+1))
            r = np.maximum(0, 1-u**power)**(1/power)
            zmid = (near + far)/2
            zrad = (far - near)/2
            limit = zmid + r*zrad
            if relief:
                limit += relief*np.exp(-(x/31)**2)
            vol[j, sl] |= (u <= 1) & (Z >= zmid - r*zrad) & (Z <= limit)

        intervals = [(a-MID, b-MID) for a,b in spans(section[y])]
        if not intervals:
            continue
        a, b = intervals[0][0], intervals[-1][1]
        if index in CHINS:
            start, tip, width, neck, chest = CHINS[index]
            if start <= y < tip:
                t = (y-start)/(tip-start)
                width *= (1-t*t)**.5
                ring(-width,width, -10 + 75*t, z1, 2.15)
                z1 = min(z1, neck+(chest-neck)*t)
        if y < shoulder:
            relief = 0
            if abs(y - nose) < 65:
                relief = max(0, z1 - base[j]) + 18*np.exp(-((y-nose)/20)**2)
            if index == 0 and 180 < y < 235 and b-a > 176:
                # The moustache tips sit on the face in front of the ears.
                ring(-81,81,z0,z1-relief,2.48,relief)
                ring(a,b,z1-58,z1,2.1)
            else:
                ring(a, b, z0, z1-relief, 2.48, relief)
            continue

        middle = [s for s in intervals if s[0] <= 0 <= s[1]]
        if not middle and y > crotch-65:
            # Each boot has its own rounded toe and sole.
            for a, b in intervals:
                ring(a, b, z0, z1, 2.45 if y > 865 else 2.15)
            continue

        torso = middle[0] if middle else (a,b)
        arms = [s for s in intervals if s != torso and abs(sum(s)/2) > 160]
        if y < gap+30 and len(arms) < 2:
            # Follow the outside edge up from the armpit and taper into the
            # shoulder. Leave the core at full depth and round the deltoids.
            t = np.clip((y - shoulder)/(gap - shoulder), 0, 1)
            w = np.interp(t, [0, .45, .8, 1], [0, 95, 123, 117])
            cut = min(w*(.4+.56*t), max(0, (b-a)/2 - 101))
            torso = a+cut, b-cut
            if w > 8:
                arms = [(a, a+w), (b-w, b)]
        if arms:
            mz = np.interp(y, [shoulder, gap+20, 665], [(z0+z1)/2, elbow_z, fist_z])
            for left, right in arms:
                radius = min((right-left)*.535, (z1-z0)*.47)
                center = np.clip(mz, z0+radius, z1-radius)
                ring(left, right, center-radius, center+radius, 2.05)

        a,b = torso
        # Soften the transition from the waistband to two trouser legs.
        t = np.clip((y-crotch+94)/95, 0, 1)
        if t > 0:
            overlap = (1-t)*min(-a,b)
            ring(a, overlap, z0, z1)
            ring(-overlap, b, z0, z1)
        else:
            ring(a,b,z0,z1)
    return vol


def unit(n):
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)


def mesh(volume, triangles=10600):
    field = ndi.gaussian_filter(np.pad(volume.astype('f'), 4), (1.22, 1.04, 1.04))
    # Ignore tiny islands from ornaments and anti-aliasing.
    labels, _ = ndi.label(field > .5)
    main = np.argmax(np.bincount(labels.ravel())[1:])+1
    field[(labels > 0) & (labels != main)] = 0
    p, f, _, _ = marching_cubes(field, .5, allow_degenerate=False)
    p = (p[:, [1,0,2]]-4)*STEP + [X[0],0,Z[0]]
    p, f = fast_simplification.simplify(p, f, target_count=triangles)
    # Non-shrinking surface smoothing, including the toes and helmet tips.
    a = f.ravel()
    b = f[:, [1,2,0]].ravel()
    degree = np.bincount(a, minlength=len(p))[:, None]
    for lam in [.48, -.5]*5:
        avg = np.zeros_like(p)
        np.add.at(avg, a, p[b])
        p += lam*(avg/np.maximum(degree, 1)-p)
    model = p*[1,-1,1]
    v = model[f]
    fn = unit(np.cross(v[:,1]-v[:,0], v[:,2]-v[:,0]))
    if np.sum(fn*v.mean(1)) < 0:
        f, fn = f[:,::-1], -fn
    vn = np.zeros_like(p)
    np.add.at(vn, f.ravel(), np.repeat(fn,3,axis=0))
    return p, f, fn, unit(vn)
