# Builds the Kara Eşkıya GLB from the four-view turnaround sheet.
#
#   python model/eskiya/build.py konseptler/dusman-kara-eskiya.png model/KaraEskiya.glb
#
# The figure's volume is carved from its front/back and side silhouettes.
# Each horizontal slice is rounded so that the body is not a stack of
# rectangles, and every triangle is textured from the view that sees it best.
import io
import os
import json
import struct
import sys

for name in ('OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS', 'OMP_NUM_THREADS'):
    os.environ[name] = '1'
import cv2
cv2.setNumThreads(2)
import fast_simplification
import numpy as np
from scipy import ndimage
from skimage import measure

sys.path.insert(0, __file__.rsplit('/', 1)[0].rsplit('\\', 1)[0])
from masks import BOXES, masks_for  # noqa: E402

SHEET, OUT = sys.argv[1], sys.argv[2]
STEP = 4  # sheet pixels per voxel
HEIGHT = 2.5  # metres from boot soles to the top of the turban
TRIANGLES = 14000

img = cv2.imread(SHEET)[:, :, ::-1]
H, W, _ = img.shape
masks = masks_for(img)


def bbox(m):
    ys, xs = np.nonzero(m)
    return xs.min(), xs.max(), ys.min(), ys.max()


# Each view's own centre. Front/back share the x axis, the two side views
# share z. Character faces +z; its left hand is +x.
cx = {n: (bbox(m)[0] + bbox(m)[1]) / 2 for n, m in masks.items()}
top = min(bbox(m)[2] for m in masks.values())
sole = int(np.median([bbox(m)[3] for m in masks.values()]))
half_x = int(max(bbox(masks[n])[1] - cx[n] for n in ('front', 'back'))) + 8
half_z = int(max(bbox(masks[n])[1] - cx[n] for n in ('left', 'right'))) + 8
rows = np.arange(top - 4, sole + 2, STEP)
xs = np.arange(-half_x, half_x + 1, STEP)
zs = np.arange(-half_z, half_z + 1, STEP)


def sample(name, u, y):
    u = np.clip(np.round(u).astype(int), 0, W - 1)
    return masks[name][np.clip(y, 0, H - 1)][..., u] > 0


# u in each image for a given x or z.
def u_of(name, c):
    return {'front': cx['front'] + c, 'back': cx['back'] - c, 'left': cx['left'] - c, 'right': cx['right'] + c}[name]


def intervals(line):
    d = np.diff(np.concatenate([[0], line.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0] - 1))


# Depth range of each row from the side views. A beard or a belly that
# juts out only over some rows would otherwise make the whole width of the
# body step forward there, so ease the range along the height.
z_lo = np.full(len(rows), np.nan)
z_hi = np.full(len(rows), np.nan)
for j, y in enumerate(rows):
    side = sample('left', u_of('left', zs), y) & sample('right', u_of('right', zs), y)
    if side.any():
        zi = np.nonzero(side)[0]
        z_lo[j], z_hi[j] = zs[zi[0]], zs[zi[-1]]
ok = ~np.isnan(z_lo)
z_lo[ok] = ndimage.gaussian_filter1d(z_lo[ok], 7, mode='nearest')
z_hi[ok] = ndimage.gaussian_filter1d(z_hi[ok], 7, mode='nearest')
vol = np.zeros((len(rows), len(xs), len(zs)), bool)


def carve(j, x0, x1, kind):
    z0, z1 = z_lo[j], z_hi[j]
    hx = max((x1 - x0) / 2, STEP)
    mx = (x0 + x1) / 2
    if kind == 'limb':
        # Arms and hands hang at mid-depth and are about as deep as wide.
        hz = min(hx * 1.05, (z1 - z0) / 2)
        mz = (z0 + z1) / 2 - 0.08 * (z1 - z0)
        p = 2.0
    else:
        hz, mz, p = (z1 - z0) / 2, (z0 + z1) / 2, 2.6
    a = np.searchsorted(xs, x0)
    b = np.searchsorted(xs, x1, 'right')
    X = (xs[a:b, None] - mx) / (hx + STEP / 2)
    Z = (zs[None, :] - mz) / (hz + STEP / 2)
    vol[j, a:b] |= np.abs(X) ** p + np.abs(Z) ** p <= 1


# Walk up from the boots. Where an upper arm touches the body in the front
# view, keep carving it as an arm up to the shoulder rather than letting it
# take the full depth of the torso.
arms = []
for j in range(len(rows) - 1, -1, -1):
    y = rows[j]
    front = sample('front', u_of('front', xs), y) & sample('back', u_of('back', xs), y)
    if not front.any() or np.isnan(z_lo[j]):
        continue
    spans = [(xs[a], xs[b]) for a, b in intervals(front)]
    widest = max(b - a for a, b in spans)
    separate = [s for s in spans if len(spans) >= 3 and s[1] - s[0] < 0.5 * widest]
    if separate:
        arms = separate
        for s_ in spans:
            carve(j, *s_, 'limb' if s_ in separate else 'body')
    else:
        follow = []
        for x0, x1 in spans:
            lo, hi = x0, x1
            for a0, a1 in arms:
                w = a1 - a0
                if a0 - 3 * STEP <= x0 <= (a0 + a1) / 2 and x1 > a1 + w:
                    # Left arm: it follows the outer edge of the span.
                    follow.append((x0, x0 + w))
                    carve(j, x0, x0 + w, 'limb')
                    lo = x0 + 0.55 * w
                elif (a0 + a1) / 2 <= x1 <= a1 + 3 * STEP and x0 < a0 - w:
                    follow.append((x1 - w, x1))
                    carve(j, x1 - w, x1, 'limb')
                    hi = x1 - 0.55 * w
            carve(j, lo, hi, 'body')
        arms = follow
    vol[j] &= front[:, None]

vol = ndimage.binary_closing(vol, iterations=1)
vol = ndimage.binary_fill_holes(vol)
field = ndimage.gaussian_filter(vol.astype(np.float32), (1.6, 1.0, 1.0))
field = np.pad(field, 2)
verts, faces, _, _ = measure.marching_cubes(field, 0.5)
verts -= 2
print('marching cubes', len(verts), len(faces))

# Grid index -> sheet coordinates (x, y, z in pixels).
px = np.stack(
    [
        np.interp(verts[:, 1], np.arange(len(xs)), xs),
        np.interp(verts[:, 0], np.arange(len(rows)), rows),
        np.interp(verts[:, 2], np.arange(len(zs)), zs),
    ],
    1,
)
pts, faces = fast_simplification.simplify(px.astype(np.float32), faces.astype(np.int32), 1 - TRIANGLES / len(faces))
print('simplified', len(pts), len(faces))

# Marching cubes on a (y, x, z) grid winds triangles for that axis order;
# swapping to (x, y, z) mirrors them, so flip the winding.
faces = faces[:, ::-1]


def normals(p, f):
    n = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)


# A few Taubin passes take the voxel steps off without shrinking the figure.
nbr = [[] for _ in pts]
for a, b, c in faces:
    nbr[a] += [b, c]
    nbr[b] += [a, c]
    nbr[c] += [a, b]
nbr = [np.unique(n) for n in nbr]
for lam in [0.5, -0.53] * 6:
    avg = np.array([pts[n].mean(0) if len(n) else pts[i] for i, n in enumerate(nbr)])
    pts = pts + lam * (avg - pts)

# Image-space y grows downwards; flip so up is +y in the model.
model = np.stack([pts[:, 0], sole - pts[:, 1], pts[:, 2]], 1)
fn = normals(model, faces)
if (fn[:, 2] * (model[faces].mean(1)[:, 2] - model[:, 2].mean()))[np.abs(fn[:, 2]) > 0.5].mean() < 0:
    faces = faces[:, ::-1]
    fn = -fn

# Depth maps per view on the voxel grid, to tell what each camera can see.
occ = vol
first = {
    'front': np.where(occ.any(2), len(zs) - 1 - np.argmax(occ[:, :, ::-1], 2), -1),  # max z per (y, x)
    'back': np.where(occ.any(2), np.argmax(occ, 2), len(zs)),  # min z
    'left': np.where(occ.any(1), len(xs) - 1 - np.argmax(occ[:, ::-1, :], 1), -1),  # max x per (y, z)
    'right': np.where(occ.any(1), np.argmax(occ, 1), len(xs)),  # min x
}
dirs = {'front': (0, 0, 1), 'back': (0, 0, -1), 'left': (1, 0, 0), 'right': (-1, 0, 0)}


def grid(v):
    iy = np.clip(np.round((v[:, 1] - rows[0]) / STEP).astype(int), 0, len(rows) - 1)
    ix = np.clip(np.round((v[:, 0] - xs[0]) / STEP).astype(int), 0, len(xs) - 1)
    iz = np.clip(np.round((v[:, 2] - zs[0]) / STEP).astype(int), 0, len(zs) - 1)
    return iy, ix, iz


iy, ix, iz = grid(pts)
tol = 3
visible = {
    'front': iz >= first['front'][iy, ix] - tol,
    'back': iz <= first['back'][iy, ix] + tol,
    'left': ix >= first['left'][iy, iz] - tol,
    'right': ix <= first['right'][iy, iz] + tol,
}
names = list(dirs)
score = np.stack([fn @ np.array(dirs[n], float) for n in names], 1)
seen = np.stack([visible[n][faces].all(1) for n in names], 1)
choice = np.argmax(np.where(seen, score, score - 3), 1)
# Tidy the chart borders: a face whose neighbours mostly use another view,
# and that view can see it, joins them.
edges = {}
for i, f in enumerate(faces):
    for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
        edges.setdefault((min(a, b), max(a, b)), []).append(i)
adj = [[] for _ in faces]
for pair in edges.values():
    if len(pair) == 2:
        adj[pair[0]].append(pair[1])
        adj[pair[1]].append(pair[0])
for _ in range(4):
    nxt = choice.copy()
    for i, nb in enumerate(adj):
        if len(nb) < 2:
            continue
        labels, counts = np.unique(choice[nb], return_counts=True)
        best = labels[np.argmax(counts)]
        if counts.max() >= 2 and best != choice[i] and seen[i, best] and score[i, best] > 0.05:
            nxt[i] = best
    choice = nxt
# A face no view sees squarely (the inside of a forearm, facing the belly)
# would get only a sliver of the sheet, which reads as streaks. It takes the
# view it faces instead, on a layer of its own below; its colour comes from
# the neighbour fill after the bake.
F = len(faces)
facing = np.argmax(score, 1)
regrade = (score[np.arange(F), choice] < 0.45) & (score[np.arange(F), facing] > 0.7)
choice[regrade] = facing[regrade]
print('faces given the view they face', int(regrade.sum()))
print('views', {n: int((choice == k).sum()) for k, n in enumerate(names)})

vn = np.zeros_like(model)
np.add.at(vn, faces.ravel(), np.repeat(fn, 3, 0))
vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9

# Texture layout: each face keeps the place its chosen view shows it at in
# the sheet (scaled to 2048 wide). Faces that view sees first own that
# place. A face hidden behind another one in its view (the flank behind a
# hanging forearm) would share the forearm's texels, so it goes to a second
# layer in the free lower half of the texture.
TW = 2048
scale = TW / W
SH = int(round(H * scale))
LAYER = 1000
TH = 2880
strict = {
    'front': iz >= first['front'][iy, ix] - 1,
    'back': iz <= first['back'][iy, ix] + 1,
    'left': ix >= first['left'][iy, iz] - 1,
    'right': ix <= first['right'][iy, iz] + 1,
}
front_most = np.stack([strict[n][faces].all(1) for n in names], 1)
# Hidden faces on the near half of the body (the flank behind an arm) go to
# the second layer, those on the far half (the inside of the other arm) to
# the third, so the two never share texels.
centre = pts.mean(0)
ahead = np.einsum('ij,ij->i', pts[faces].mean(1) - centre, np.array([dirs[n] for n in names], float)[choice])
layer = np.where(front_most[np.arange(len(faces)), choice], 0, np.where(ahead > 0, 1, 2))
print('faces on hidden layers', int((layer == 1).sum()), int((layer == 2).sum()))
remap = {}
out_p, out_n, out_uv, out_src, out_f = [], [], [], [], []
for f, k, h in zip(faces, choice, layer):
    tri = []
    for v in f:
        key = (v, k, h)
        if key not in remap:
            remap[key] = len(out_p)
            n = names[k]
            u = u_of(n, pts[v, 0] if n in ('front', 'back') else pts[v, 2])
            out_p.append(model[v])
            out_n.append(vn[v])
            out_src.append(pts[v])
            out_uv.append((u * scale / TW, (pts[v, 1] * scale + h * LAYER) / TH))
        tri.append(remap[key])
    out_f.append(tri)

# Bake: every texel blends all views that see its surface point, weighted
# by how squarely each one faces it. This hides the seams between charts.
UVp = np.array(out_uv) * [TW, TH]
SRC = np.array(out_src)
NRM = np.array(out_n)
sample_pos, sample_nrm, sample_px = [], [], []
for f in out_f:
    t = UVp[f]
    x0, y0 = np.floor(t.min(0) - 1).astype(int)
    x1, y1 = np.ceil(t.max(0) + 1).astype(int)
    gx, gy = np.meshgrid(np.arange(max(x0, 0), min(x1, TW - 1) + 1), np.arange(max(y0, 0), min(y1, TH - 1) + 1))
    q = np.stack([gx.ravel() + 0.5, gy.ravel() + 0.5], 1)
    m = np.array([[t[1, 0] - t[0, 0], t[2, 0] - t[0, 0]], [t[1, 1] - t[0, 1], t[2, 1] - t[0, 1]]])
    if abs(np.linalg.det(m)) < 1e-9:
        continue
    l12 = np.linalg.solve(m, (q - t[0]).T).T
    bary = np.column_stack([1 - l12.sum(1), l12])
    keep = (bary >= -0.08).all(1)
    if not keep.any():
        continue
    b = np.clip(bary[keep], 0, None)
    b /= b.sum(1, keepdims=True)
    sample_pos.append(b @ SRC[f])
    sample_nrm.append(b @ NRM[f])
    sample_px.append(q[keep].astype(int))
spos = np.concatenate(sample_pos)
snrm = np.concatenate(sample_nrm)
snrm /= np.linalg.norm(snrm, axis=1, keepdims=True) + 1e-9
spx = np.concatenate(sample_px)
siy, six, siz = grid(spos)
svis = {
    'front': siz >= first['front'][siy, six] - tol,
    'back': siz <= first['back'][siy, six] + tol,
    'left': six >= first['left'][siy, siz] - tol,
    'right': six <= first['right'][siy, siz] + tol,
}
sheet = img.astype(np.float32)


def lookup(u, v):
    # cv2.remap needs maps under 32767 on each side: fold the samples.
    n = len(u)
    cols = 2048
    pad = -n % cols
    U = np.concatenate([u, np.zeros(pad)]).astype(np.float32).reshape(-1, cols)
    V = np.concatenate([v, np.zeros(pad)]).astype(np.float32).reshape(-1, cols)
    return cv2.remap(sheet, U, V, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 3)[:n]


acc = np.zeros((len(spos), 3))
wsum = np.zeros(len(spos))
conf = np.zeros(len(spos))
# Keep clear of each silhouette's rim, where the backdrop bleeds in.
inner = {n: cv2.erode(m, np.ones((7, 7), np.uint8)) for n, m in masks.items()}
for n in names:
    facing = np.clip(snrm @ np.array(dirs[n], float), 0, None)
    u = u_of(n, spos[:, 0] if n in ('front', 'back') else spos[:, 2]).astype(np.float32)
    v = spos[:, 1].astype(np.float32)
    inside = inner[n][np.clip(v.astype(int), 0, H - 1), np.clip(u.astype(int), 0, W - 1)] > 0
    w = facing ** 4 * svis[n] * inside
    conf = np.maximum(conf, facing * svis[n] * inside)
    col = lookup(u, v)
    acc += w[:, None] * col
    wsum += w
# Texels no view sees well keep the chart's own view.
direct = lookup(spx[:, 0] / scale, (spx[:, 1] % LAYER) / scale)
color = np.where(wsum[:, None] > 1e-3, acc / np.maximum(wsum, 1e-6)[:, None], direct)
# Where no camera sees the surface squarely (the flank behind a hanging arm,
# under the chin), a view would only smear its rim across it. Fill those
# texels from the nearest well-seen surface instead, so the front and back
# don't meet in a stretched seam down the side.
from scipy.spatial import cKDTree

good = conf >= 0.45
# Search in position and normal together: a forearm hanging beside the belt
# must not borrow the belt's colour, since the two face different ways.
key = np.hstack([spos, snrm * 80])
tree = cKDTree(key[good])
d, k = tree.query(key[~good], 8)
wts = 1 / (d + 2.0)
color[~good] = (color[good][k] * wts[..., None]).sum(1) / wts.sum(1)[:, None]
print('texels filled from neighbours', int((~good).sum()), 'of', len(good))
tex = np.zeros((TH, TW, 3), np.float32)
filled = np.zeros((TH, TW), np.uint8)
tex[spx[:, 1], spx[:, 0]] = color
filled[spx[:, 1], spx[:, 0]] = 1
# Bleed charts outward so mip levels at their borders stay on-model.
tex8 = np.clip(tex, 0, 255).astype(np.uint8)
tex8 = cv2.inpaint(tex8[:, :, ::-1].copy(), 1 - filled, 4, cv2.INPAINT_TELEA)[:, :, ::-1]
ok, jpg = cv2.imencode('.jpg', tex8[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
P = np.array(out_p, np.float32)
N = np.array(out_n, np.float32)
UV = np.array(out_uv, np.float32)
F = np.array(out_f, np.uint32)
k = HEIGHT / (sole - top)
P *= k
print('vertices', len(P), 'triangles', len(F), 'height', P[:, 1].max(), 'width', np.ptp(P[:, 0]), 'depth', np.ptp(P[:, 2]))


def glb(P, N, UV, F, jpg):
    idx = F.astype(np.uint16 if len(P) < 65536 else np.uint32).ravel()
    chunks = [P.tobytes(), N.tobytes(), UV.tobytes(), idx.tobytes(), jpg.tobytes()]
    views, buf = [], b''
    for c in chunks:
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(c)})
        buf += c + b'\0' * (-len(c) % 4)
    views[0]['target'] = views[1]['target'] = views[2]['target'] = 34962
    views[3]['target'] = 34963
    doc = {
        'asset': {'version': '2.0', 'generator': 'ottoman-run eskiya/build.py'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': [{'name': 'KaraEskiya', 'mesh': 0}],
        'meshes': [{'name': 'KaraEskiya', 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
        'materials': [{'name': 'Costume', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.9}}],
        'textures': [{'source': 0, 'sampler': 0}],
        'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
        'images': [{'bufferView': 4, 'mimeType': 'image/jpeg'}],
        'accessors': [
            {'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
            {'bufferView': 1, 'componentType': 5126, 'count': len(N), 'type': 'VEC3'},
            {'bufferView': 2, 'componentType': 5126, 'count': len(UV), 'type': 'VEC2'},
            {'bufferView': 3, 'componentType': 5123 if idx.dtype == np.uint16 else 5125, 'count': len(idx), 'type': 'SCALAR'},
        ],
        'bufferViews': views,
        'buffers': [{'byteLength': len(buf)}],
    }
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    body = struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + buf
    return struct.pack('<4sII', b'glTF', 2, 12 + len(body)) + body


data = glb(P, N, UV, F, jpg)
open(OUT, 'wb').write(data)
print('wrote', OUT, len(data) // 1024, 'KB')
