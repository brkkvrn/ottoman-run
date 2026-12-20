"""Bake four source cameras to a compact atlas with two hidden-surface strips."""
import cv2
import numpy as np
from scipy.spatial import cKDTree
from masks import HEIGHT, MID
from shape import X, Y, Z, STEP, unit, LANDMARKS, CHINS

DIRECTIONS = np.array([[0,0,1], [-1,0,0], [1,0,0], [0,0,-1]])
TW, TH = 1536, 1024
# Main strip for the four cameras. Recesses behind limbs are half-scale.
CENTERS = np.array([246, 630, 906, 1290])


def projected(p):
    x, y, z = p.T
    return np.stack([x, z, -z, -x], axis=1)


def visibility(vol):
    # Distance to the foremost voxel, including hidden areas between limbs.
    def near(m):
        return np.where(m.any(2), m.argmax(2), 1e4)
    side = vol.transpose(0,2,1)
    maps = [near(vol[:,:,::-1]), near(side), near(side[:,:,::-1]), near(vol)]

    def depth(p):
        i, j, k = np.rint((p-[X[0],0,Z[0]])/STEP).astype(int).T
        i, j, k = i.clip(0,len(X)-1), j.clip(0,len(Y)-1), k.clip(0,len(Z)-1)
        return np.stack([len(Z)-1-k-maps[0][j,i], i-maps[1][j,k],
                         len(X)-1-i-maps[2][j,k], k-maps[3][j,i]], axis=1)
    return depth


def layout(p, f, fn, depth):
    # Smooth the chart boundaries by voting across shared edges.
    score = fn @ DIRECTIONS.T
    direction = np.argmax(score, axis=1)
    incident = f.ravel()
    for _ in range(3):
        votes = np.zeros((len(p), 4))
        np.add.at(votes, (incident, direction.repeat(3)), 1)
        preference = unit(votes)[f].mean(1)
        direction = (score + preference*.42).argmax(1)
    center = p[f].mean(1)
    side = np.sum(center*DIRECTIONS[direction],axis=1)
    hidden = depth(center)[np.arange(len(f)), direction] > 4
    layer = np.where(hidden, np.where(side > 0, 1, 2), 0)
    labels = direction + layer*4
    keys, reverse = np.unique(incident*12+labels.repeat(3), return_inverse=True)
    vertex, view, layer = keys//12, keys%4, keys%12//4
    u = projected(p[vertex])[np.arange(len(keys)), view]
    uv = np.stack([CENTERS[view]+u*.665, 10+p[vertex,1]*.667], 1)
    uv[layer>0] = uv[layer>0]*.48+[10,690]
    uv[layer==2,0] += TW/2
    return vertex, reverse.reshape(-1,3), uv


def raster(uv, faces):
    # Vectorised barycentric coordinates in batches of similar-sized boxes.
    tri = uv[faces]
    lo = np.floor(tri.min(1)).astype(int)
    size = np.ceil(tri.max(1)).astype(int) - lo
    ids = np.argsort(size[:,0]*size[:,1])
    for start in range(0,len(ids),384):
        idx = ids[start:start+384]
        w, h = size[idx].T
        q = np.arange(max(w*h))
        x = q % w[:,None] + lo[idx,0,None]
        y = q // w[:,None] + lo[idx,1,None]
        a,b,c = tri[idx].transpose(1,0,2)
        bx,by = (b-a).T
        cx,cy = (c-a).T
        det = bx*cy-by*cx
        det[np.abs(det) < 1e-8] = np.nan
        rx,ry = x+.5-a[:,0,None], y+.5-a[:,1,None]
        l = (rx*cy[:,None]-ry*cx[:,None])/det[:,None]
        m = (ry*bx[:,None]-rx*by[:,None])/det[:,None]
        ii,jj = np.where((l>=-.035)&(m>=-.035)&(l+m<=1.035)&(q<(w*h)[:,None]))
        bary = np.stack([(1-l[ii,jj]-m[ii,jj]),l[ii,jj],m[ii,jj]], axis=1)
        yield faces[idx[ii]], bary, np.stack([y[ii,jj],x[ii,jj]],axis=1)


def sample(index, views, points, normals, depth):
    # Blend where both cameras see the same surface. Favour the front of
    # the face to avoid double pupils and ghosting on moustache tips.
    dist = depth(points)
    u = projected(points)+MID
    v = points[:,1].clip(0,HEIGHT-1)
    weight = np.maximum(0, normals@DIRECTIONS.T)
    weight[:,0] *= np.where(v < 340, 1.38, 1.08)
    weight[:,3] *= 1.09
    weight *= np.clip((4.0-dist)/2, 0, 1)
    # In profile the hand obscures the belt/hip. Perspective differences
    # between views can otherwise paint part of a fist onto the trousers.
    _, gap, _, _, _, _ = LANDMARKS[index]
    hand_bottom = [686,675,688,601,663,733,693,651,674,674][index]
    body_width = [176,165,137,115,145,189,160,159,174,150][index]
    x = abs(points[:,0])
    limit = body_width+np.clip((v-gap)*.16,0,31)
    waist = (v > gap-30) & (v < hand_bottom+35)
    flank = waist & (x < limit)
    weight[flank,1:3] = 0
    if index == 3:
        # Keep the hooded thief's dark jerkin off his bare forearms.
        weight[(x>220) & (v>412) & (v<532),1:3] *= .33
    # At grazing angles use an inset strip of fabric, fading front into
    # rear at the side seam. This keeps the belt level around the body.
    side_seam = flank & (x > body_width-35)
    front_share = np.clip(.5+points[:,2]/90,0,1)
    for camera, share in [(0,front_share),(3,1-front_share)]:
        offset = u[:,camera]-MID
        inset = np.minimum(abs(offset)*.91, limit-26)
        u[side_seam,camera] = MID+(np.sign(offset)*inset)[side_seam]
        weight[side_seam,camera] = np.maximum(weight[side_seam,camera],
                                               .65*share[side_seam]**(1/6))
    if index in CHINS:
        start, tip, *_ = CHINS[index]
        chin = (v > start) & (v < tip) & (points[:,2]>20)
        weight[chin,0] *= 1.35
    color = np.zeros_like(points)
    total = np.zeros(len(points))
    for k, (img, mask) in enumerate(views):
        # Closed gaps in the hull may still contain studio grey in the
        # source pixels. Keep them out of the texture at armpits and cuffs.
        bg = np.median(img[::30, :10], axis=(0,1)).astype(np.int16)
        if bg.max() < 10:  # the aligned view extends beyond the sheet edge
            bg = np.median(img[:50, MID-220:MID+220], axis=(0,1)).astype(np.int16)
        original = np.abs(img.astype(np.int16)-bg).max(axis=2) > 35
        original[:365] = True  # preserve specular highlights and pupils
        if index in (1, 2, 6):
            original[:515] = True  # ivory stripes, pale sleeves and polished steel
        inner = cv2.erode(mask & original.astype(np.uint8), np.ones((7,7),np.uint8))
        inside = inner[np.rint(v).astype(int),np.rint(u[:,k]).astype(int)]
        w = (weight[:,k]*inside)**6
        keep = np.where(w > .0001)[0]
        src = np.stack([u[keep,k],v[keep]],axis=1).astype('f')
        src = np.pad(src, ((0, -len(src)%1024), (0,0)), mode='constant')
        pixels = cv2.remap(img,src.reshape(-1,1024,2),None,cv2.INTER_LINEAR)
        color[keep] += pixels.reshape(-1,3)[:len(keep)]*w[keep,None]
        total[keep] += w[keep]
    good = total > .005
    color[good] /= total[good,None]
    # Fill unseen undersides with nearby colours from similar surfaces.
    key = np.column_stack([points*[1,2,1], normals*42, flank*170])
    tree = cKDTree(key[good])
    d, idx = tree.query(key[~good], 5)
    blend = 1/(d+2)
    color[~good] = (color[good][idx]*blend[:,:,None]).sum(1)/blend.sum(1)[:,None]
    return color


def bake(index, views, vol, p, f, fn, vn):
    depth = visibility(vol)
    vertex, faces, uv = layout(p, f, fn, depth)
    tris, weights, coords = map(np.vstack, zip(*raster(uv,faces)))
    def interp(values):
        return np.einsum('ij,ijk->ik', weights, values[vertex[tris]])
    colors = sample(index,views,interp(p),unit(interp(vn)),depth)
    atlas = np.zeros((TH,TW,3), np.uint8)
    holes = np.ones((TH,TW), np.uint8)
    y, x = coords.T
    atlas[y,x] = colors.clip(0,255)
    holes[y,x] = 0
    # Extend each island for trilinear filtering and soften distant padding
    # so blank space compresses well.
    distances, labels = cv2.distanceTransformWithLabels(holes,cv2.DIST_L2,5,
                                                        labelType=cv2.DIST_LABEL_PIXEL)
    border = atlas[holes==0][labels-1]
    padded = cv2.GaussianBlur(border,(0,0),5)
    padded[distances<6] = border[distances<6]
    atlas[holes==1] = padded[holes==1]
    return vertex, faces, uv/[TW,TH], atlas
