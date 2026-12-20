# Separates the four figures of the turnaround sheet from its studio backdrop.
#
#   python model/eskiya/masks.py konseptler/dusman-kara-eskiya.png preview.jpg
import sys

import cv2
import numpy as np

# Horizontal extents of front, left-facing, right-facing and back figures.
BOXES = {'front': (70, 1015), 'left': (1095, 1555), 'right': (1595, 2065), 'back': (2120, 3060)}


def masks_for(rgb):
    img = rgb.astype(np.float32)
    H, W, _ = img.shape
    # The backdrop is a smooth gradient: fit a cubic surface to pixels that
    # lie in the gaps between figures and along the top edge.
    free = np.zeros((H, W), bool)
    free[:60] = True
    xs = [0] + [v for b in BOXES.values() for v in b] + [W]
    for a, b in zip(xs[0::2], xs[1::2]):
        free[:, a:b] = True
    yy, xx = np.mgrid[0:H, 0:W]
    u, v = xx / W, yy / H
    basis = np.stack([np.ones_like(u), u, v, u * u, u * v, v * v, u ** 3, v ** 3], -1)
    A = basis[free][::7]
    bg = np.zeros_like(img)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(A, img[:, :, c][free][::7], rcond=None)
        bg[:, :, c] = basis @ coef
    diff = np.abs(img - bg).sum(2)
    sat = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[:, :, 1].astype(np.float32)
    fg = (diff > 42) | (sat > 70)
    # Below the trouser hems only dark boots and brass count: the lit studio
    # floor and its contact shadows are not part of the figure.
    luma = img.mean(2)
    floor = yy > 1040
    fg[floor] = ((luma < bg.mean(2) - 70) | ((sat > 90) & (luma > 60)))[floor]
    fg = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    masks = {}
    for name, (x0, x1) in BOXES.items():
        m = np.zeros((H, W), np.uint8)
        m[:, x0:x1] = fg[:, x0:x1]
        n, cc, stats, _ = cv2.connectedComponentsWithStats(m)
        m = (cc == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
        # Fill only small holes; the gap between turban tail and neck is real.
        holes = 1 - m
        n, cc, stats, _ = cv2.connectedComponentsWithStats(holes)
        small = np.isin(cc, np.nonzero(stats[:, cv2.CC_STAT_AREA] < 900)[0])
        masks[name] = m | small.astype(np.uint8)
    return masks


if __name__ == '__main__':
    rgb = cv2.imread(sys.argv[1])[:, :, ::-1]
    masks = masks_for(rgb)
    preview = (rgb * 0.35).astype(np.uint8)
    for name, m in masks.items():
        preview[m > 0] = rgb[m > 0]
        ys, xs = np.nonzero(m)
        print(name, 'x', xs.min(), xs.max(), 'y', ys.min(), ys.max())
    H, W, _ = rgb.shape
    cv2.imwrite(sys.argv[2], cv2.resize(preview[:, :, ::-1], (W // 2, H // 2)))
