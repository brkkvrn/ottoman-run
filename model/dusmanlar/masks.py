"""Extract aligned orthographic silhouettes from the original Higgsfield sheets."""
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
FOLDER = ROOT / 'konseptler' / 'dusmanlar'
# All views share the same scale and vertical coordinates after alignment.
HEIGHT, WIDTH = 1000, 800
MID = WIDTH // 2


def views(index):
    directory = 'satici' if index == 10 else str(index)
    path = next((FOLDER / directory).glob('*.png'))
    image = cv2.imread(str(path))
    bg = np.median(image[:24, ::8], axis=(0, 1)).astype(np.int16)
    delta = np.abs(image.astype(np.int16) - bg).max(axis=2)
    mask = (delta > 12).astype(np.uint8)
    if index == 7:
        mask[1129:] = 0  # remove the registration line and caption
    mask[image.shape[0]*4//5:] &= (delta[image.shape[0]*4//5:] > 52)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
    n, cc, stats, _ = cv2.connectedComponentsWithStats(mask)
    parts = sorted([tuple(map(int, s[:4])) + (i,) for i, s in enumerate(stats)
                    if i and s[4] > 40000])
    assert len(parts) == 4, (index, parts)
    result = []
    for x, y, w, h, i in parts:
        m = (cc[y:y+h, x:x+w] == i).astype(np.uint8)
        # Bridge highlights inside helmets and cloth without closing arm gaps.
        _, labels, holes, _ = cv2.connectedComponentsWithStats(1 - m)
        small = holes[:, 4] < 4500
        small[np.unique(np.r_[labels[0], labels[-1], labels[:, 0], labels[:, -1], 0])] = False
        m |= small[labels]
        scale = HEIGHT / h
        mat = np.array([[scale, 0, MID - (x + w/2)*scale], [0, scale, -y*scale]])
        rgb = cv2.warpAffine(image, mat, (WIDTH, HEIGHT))
        mat[:, 2] += np.array([x, y])*scale
        m = cv2.warpAffine(m, mat, (WIDTH, HEIGHT), flags=cv2.INTER_NEAREST)
        result.append((rgb, m))
    return result
