import { T, mesh } from './shapes.js';
import { ornamentReady } from './ornament.js';
import districtArt from '../model/mekan.jpg';
import districtViews from '../model/menziller.jpg';
import interiors from '../model/kemerler.jpg';
import cityArt from '../model/payitaht.jpg';
import horizonArt from '../model/ufuk.jpg';

// Decode each generated sheet once. Extract the panels inside their gutters,
// then let the GPU mipmap them separately to keep neighbouring tiles out.
const paintings = new Map();
export const waterMap = new T.Texture();
waterMap.wrapS = waterMap.wrapT = T.MirroredRepeatWrapping;
waterMap.repeat.set(2.15, 3);
const horizons = Array.from({ length: 4 }, () => new T.Texture());
const views = Array.from({ length: 10 }, () => new T.Texture());
function extract(img, cols, id, map) {
  const c = document.createElement('canvas');
  const w = img.width / cols,
    h = img.height / 2;
  c.width = Math.floor(w - 10);
  c.height = Math.floor(h - 10);
  c.getContext('2d').drawImage(
    img,
    5 + w * (id % cols),
    5 + h * Math.floor(id / cols),
    c.width,
    c.height,
    0,
    0,
    c.width,
    c.height,
  );
  map.colorSpace = T.SRGBColorSpace;
  map.image = c;
  map.needsUpdate = true;
}
for (let i = 0; i < 8; i++) {
  const map = i === 6 ? waterMap : new T.Texture();
  const m = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0x675c55,
    roughness: 0.84,
    side: T.DoubleSide,
  });
  m.userData.atlas = true;
  paintings.set(i, m);
}
const read = (url, done) =>
  new Promise((resolve, reject) =>
    new T.ImageLoader().load(
      url,
      (img) => {
        done(img);
        resolve();
      },
      undefined,
      reject,
    ),
  );
export const artworkReady = Promise.all([
  ornamentReady,
  read(districtArt, (img) => paintings.forEach((m, i) => extract(img, 4, i, m.map))),
  read(interiors, (img) => [0, 4].forEach((zone, i) => extract(img, 1, i, views[zone]))),
  read(districtViews, (img) => [2, 1, 3, 5].forEach((zone, i) => extract(img, 2, i, views[zone]))),
  read(horizonArt, (img) => horizons.forEach((map, i) => extract(img, 2, i, map))),
  read(cityArt, (img) => views.slice(6).forEach((map, i) => extract(img, 2, i, map))),
]);
export function mural(parent, id, x, y, z, w, h, yaw = 0) {
  const plane = new T.PlaneGeometry(w, h);
  const ratio = w / h / (310 / 347);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      0.5 + (uv.getX(i) - 0.5) * Math.min(1, ratio),
      0.5 + (uv.getY(i) - 0.5) * Math.min(1, 1 / ratio),
    );
  const m = mesh(parent, plane, paintings.get(id), x, y, z);
  m.rotation.y = yaw;
  return m;
}
// Keep the landmark in frame when cropping a panorama for a narrow screen.
const focus = [0.49, 0.27, 0.45, 0.33, 0.5, 0.51, 0.4, 0.5, 0.37, 0.43];
export function districtPainting(id) {
  return { image: views[id].image, focus: focus[id] };
}
const menuTop = [0.76, 0.64, 0.85, 1, 0.88, 0.76, 0.93, 0.89, 1, 0.96];
// In landscape the ship and tower would otherwise sit behind the title.
const menuWidth = [0.94, 0.62, 0.94, 0.71, 0.94, 0.94, 0.94, 0.94, 0.604, 0.64];
// Each horizon keeps its shoreline within the frame, with room for water
// below. Clamp the whole crop, not just its centre, even on a tall phone.
const horizonFor = [0, 1, 3, 1, 2, 3, 0, 3, 0, 2];
const shoreHeight = [0.48, 0.48, 0.54, 0.54];
const landmarkX = [0.49, 0.53, 0.3, 0.39];
function skyline(zone, aspect, yaw, home) {
  const index = horizonFor[zone];
  const map = home ? views[zone] : horizons[index];
  const ratio = map.image.width / map.image.height;
  const width = Math.min(home ? (menuWidth[zone] ?? 0.94) : 0.88, aspect / ratio);
  const height = Math.min(1, (width * ratio) / aspect);
  // In landscape, put the two towers in the breathing room between
  // the title and the runner. Keep the card's original aim on phones.
  const portraitFocus = aspect > 1.6 && zone === 8 ? .307 : aspect > 1.6 && zone === 9 ? .375 : focus[zone];
  const center = home ? portraitFocus : landmarkX[index] + 0.12 * Math.sin(yaw);
  const upper = home ? menuTop[zone] : shoreHeight[index] + 0.43 * height;
  map.repeat.set(width, height);
  map.offset.set(
    T.MathUtils.clamp(center - width / 2, 0, 1 - width),
    T.MathUtils.clamp(upper - height, 0, 1 - height),
  );
  return map;
}

// The vaulted halls and market stalls would hide the entire horizon in the
// menu. Place the painting behind the hero and feather it into the 3D floor.
export const usesBackdrop = (zone, home) => home > .5 && (zone < 6 || zone >= 8);
export function createScenery(scene) {
  const plane = new T.PlaneGeometry(1, 1, 1, 6);
  const colors = [];
  for (let i = 0; i < plane.attributes.uv.count; i++)
    colors.push(1, 1, 1, Math.min(1, plane.attributes.uv.getY(i) * 5));
  plane.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  const material = new T.MeshBasicMaterial({
    map: views[0],
    fog: false,
    transparent: true,
    vertexColors: true,
  });
  const panel = mesh(scene, plane, material, 0, 0, -2.5);
  panel.renderOrder = -1;
  return (zone, camera, yaw, home) => {
    panel.visible = usesBackdrop(zone, home);
    if (!panel.visible) return skyline(zone, camera.aspect, yaw, home);
    const distance = camera.position.z - panel.position.z;
    const halfFov = T.MathUtils.degToRad(camera.fov / 2);
    const height = camera.position.y + distance * Math.tan(halfFov + camera.rotation.x);
    panel.scale.set(2.1 * distance * Math.tan(halfFov) * camera.aspect, height, 1);
    panel.position.y = height / 2;
    material.map = skyline(zone, panel.scale.x / height, yaw, home);
    return material.map;
  };
}
