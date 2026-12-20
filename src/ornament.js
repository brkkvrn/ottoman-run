import { T, mesh, box, cyl, group, ball, disc, ring } from './shapes.js';
import url from '../model/istanbul.jpg';
import { loadFinishes } from './surfaces.js';
const map = new T.Texture();
const tiles = new T.Texture();
tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
tiles.colorSpace = T.SRGBColorSpace;
tiles.anisotropy = 8;
export const ornamentReady = new T.ImageLoader().loadAsync(url).then((img) => {
  map.image = img;
  map.needsUpdate = true;
  loadFinishes(img);
  tiles.image = straightenTiles(img);
  tiles.needsUpdate = true;
});
map.colorSpace = T.SRGBColorSpace;
map.anisotropy = 4;
export const textile = new T.MeshStandardMaterial({
  map,
  side: T.DoubleSide,
  roughness: 0.8,
  emissiveMap: map,
  emissive: 0x66605b,
});
textile.userData.atlas = true;
const terracotta = textile.clone();
terracotta.map = terracotta.emissiveMap = tiles;

// The source is a perspective view. Reproject seven channels between
// troughs, using the midpoint of each course as a horizontal control line.
// This leaves every lip intact, all facing the eaves, even across repeats.
function straightenTiles(img) {
  const canvas = document.createElement('canvas');
  const w = (canvas.width = 448),
    h = (canvas.height = 288);
  const ctx = canvas.getContext('2d');
  const courses = [
    [53, 42, 465],
    [114, 35, 472],
    [177, 28, 479],
    [249, 21, 487],
    [334, 12, 496],
  ];
  for (let y = 0; y < h; y++) {
    const t = ((y + 0.5) * 4) / h;
    const row = Math.floor(t);
    const at = (i) => T.MathUtils.lerp(courses[row][i], courses[row + 1][i], t - row);
    ctx.drawImage(img, 1024 + at(1), 1024 + at(0) - 0.5, at(2) - at(1), 1, 0, y, w, 1);
  }
  // Blend only the clay between lips at the wrap, never mirror the shadows.
  const pixels = ctx.getImageData(0, 0, w, h);
  const a = pixels.data;
  for (let y = 0; y < 15; y++) {
    for (let x = 0; x < w * 4; x++) {
      const i = y * w * 4 + x,
        j = (h - y - 1) * w * 4 + x;
      const delta = (a[j] - a[i]) * 0.5 * (1 - y / 15);
      a[i] += delta;
      a[j] -= delta;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
// Map UVs onto the inscribed faces of the Higgsfield sheet. Leave a gutter
// at each border so the other tiles don't bleed in at oblique angles.
const cuts = {
  4: [12, 250, 177, 366],
  5: [208, 224, 364, 361],
  6: [397, 197, 560, 378],
  7: [596, 199, 755, 376],
  13: [212, 600, 364, 751],
};
function bounds(id) {
  const u = (id % 4) * 192,
    v = Math.floor(id / 4) * 192;
  return cuts[id] ?? [u + 5, v + 5, u + 187, v + 187];
}
function mapped(geo, id) {
  const [x, y, r, b] = bounds(id);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + uv.getX(i) * (r - x)) / 768, 1 - (b - uv.getY(i) * (b - y)) / 768);
  return geo;
}
export function fabric(p, geo, id) {
  return mesh(p, mapped(geo, id), textile);
}
export function ceramicBand(p, y, radius, height, n = 12) {
  const geo = new T.CylinderGeometry(radius, radius, height, n, 1, true);
  const uv = geo.attributes.uv;
  // A floral border from the İznik panel, repeated by half-turns.
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      1 - Math.abs(2 * uv.getX(i) - 1),
      0.25 + ((uv.getY(i) - 0.5) * height) / (Math.PI * radius),
    );
  return fabric(p, geo, 2).translateY(y);
}
// All faces use the source pixels' aspect ratio. Tile masonry, timber and
// ceramics at a fixed physical pitch. Clip the last repeat at the edge.
// Mirrored repeats meet at identical texels, staying inside the atlas.
const pitch = { 2: 0.94, 8: 2.56, 9: 2.56, 10: 2.56, 11: 2.56 };
export function facing(id, w, h, repeat = pitch[id], offsetX = 0, offsetY = 0) {
  if (id === 10) {
    // Four 50 cm courses fit the 12 m segment exactly six times.
    const geo = new T.PlaneGeometry(w, h);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (offsetX + w * uv.getX(i)) / repeat, (offsetY + h * uv.getY(i)) / 2);
    return geo;
  }
  const [x, y, r, b] = bounds(id),
    ratio = (r - x) / (b - y);
  const tw = repeat || Math.max(w, h * ratio),
    th = tw / ratio;
  function segments(len, unit, start) {
    const points = [];
    if (!repeat) start = (unit - len) * 0.5;
    let u = start;
    for (let k = Math.floor(start / unit); u < start + len - 1e-6; k++) {
      const end = Math.min((k + 1) * unit, start + len);
      const f = (v) => (k % 2 ? 1 - (v / unit - k) : v / unit - k);
      if (end > u + 1e-6) points.push([u - start - len / 2, end - start - len / 2, f(u), f(end)]);
      u = end;
    }
    return points;
  }
  const pos = [],
    uv = [],
    indices = [];
  for (const [a, b, u, v] of segments(w, tw, offsetX)) {
    for (const [c, d, s, t] of segments(h, th, offsetY)) {
      const i = pos.length / 3;
      pos.push(a, c, 0, b, c, 0, b, d, 0, a, d, 0);
      uv.push(u, s, v, s, v, t, u, t);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return mapped(geo, id);
}
export function panel(p, id, x, y, z, w, h, yaw = 0, repeat, ox, oy) {
  const m = mesh(p, facing(id, w, h, repeat, ox, oy), id === 10 ? terracotta : textile, x, y, z);
  m.rotation.y = yaw;
  return m;
}
export function plank(p, id, x, y, z, w, h, d) {
  const g = group(p, x, y, z);
  for (const side of [-1, 1]) {
    panel(g, id, 0, 0, (side * d) / 2, w, h, side === 1 ? 0 : Math.PI);
    panel(g, id, (side * w) / 2, 0, 0, d, h, (side * Math.PI) / 2);
    panel(g, id === 5 ? 8 : id, 0, (side * h) / 2, 0, w, d).rotation.x = (-side * Math.PI) / 2;
  }
  return g;
}
export const oak = 0x572938,
  brass = 0xe4a443,
  lime = 0xffdeb1,
  lapis = 0x174c69,
  ruby = 0xa31532,
  jade = 0x108780;
export function mosaic(p, x, y, z, s, id = 12) {
  const g = group(p, x, y, z);
  disc(g, brass, 0, 0, 0, s, 0.085, 16);
  mesh(g, mapped(new T.CircleGeometry(0.91 * s, 24), id), textile, 0, 0, 0.048);
  ring(g, brass, 0, 0, 0.056, 0.95 * s, 0.033);
  return g;
}
export function fountain(g) {
  box(g, lapis, 0, 1.6, 0, 1.84, 3.2, 1.13);
  panel(g, 14, 0, 1.76, 0.59, 1.71, 1.71);
  panel(g, 2, 0, 2.81, 0.59, 1.71, 0.36);
  for (const s of [-1, 1]) {
    cyl(g, lime, 0.85 * s, 1.48, 0.56, 0.09, 0.11, 2.94, 8);
    panel(g, 2, s * 0.93, 1.5, 0, 1.1, 2.85, (s * Math.PI) / 2);
  }
  for (const y of [0.11, 3.02, 3.19]) box(g, y === 3.02 ? brass : lime, 0, y, 0, 1.97, 0.125, 1.36);
  cyl(g, lime, 0, 0.52, 0.61, 0.58, 0.43, 0.34, 12);
  cyl(g, jade, 0, 0.7, 0.61, 0.52, 0.52, 0.022, 12);
  ball(g, brass, 0, 1.25, 0.72, 0.095);
  cyl(g, 0x99effc, 0, 0.97, 0.79, 0.022, 0.04, 0.54, 7);
  ball(g, lapis, 0, 3.25, 0, 0.88, 0.54, 0.65, 12);
  cyl(g, brass, 0, 3.88, 0, 0.01, 0.09, 0.52);
}
