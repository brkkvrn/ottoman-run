import { T } from './shapes.js';

// A puffy 3D speech balloon that pops up beside Pala Rıza's head in the menu
// while he says his line. It always turns to face the camera.
const W = 1.5,
  H = 0.78,
  R = 0.3;
function outline() {
  const s = new T.Shape();
  const x0 = -W / 2,
    y0 = -H / 2;
  s.moveTo(x0 + R, y0);
  // The tail points down and right, towards his head.
  s.lineTo(0.22, y0);
  s.lineTo(0.62, y0 - 0.36);
  s.lineTo(0.45, y0);
  s.lineTo(x0 + W - R, y0);
  s.quadraticCurveTo(x0 + W, y0, x0 + W, y0 + R);
  s.lineTo(x0 + W, y0 + H - R);
  s.quadraticCurveTo(x0 + W, y0 + H, x0 + W - R, y0 + H);
  s.lineTo(x0 + R, y0 + H);
  s.quadraticCurveTo(x0, y0 + H, x0, y0 + H - R);
  s.lineTo(x0, y0 + R);
  s.quadraticCurveTo(x0, y0, x0 + R, y0);
  return s;
}
function label(top) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5a2131';
  ctx.font = '600 128px Barlow, sans-serif';
  ctx.fillText(top, 512, 160);
  const gold = ctx.createLinearGradient(0, 250, 0, 420);
  gold.addColorStop(0, '#c2402a');
  gold.addColorStop(1, '#7a1d1f');
  ctx.fillStyle = gold;
  ctx.font = '900 150px Cinzel, Georgia, serif';
  ctx.fillText('PALA RIZA', 512, 340);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function makeBubble(scene, top) {
  const root = new T.Group();
  const body = new T.Mesh(
    new T.ExtrudeGeometry(outline(), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 5,
      curveSegments: 14,
    }),
    new T.MeshStandardMaterial({ color: 0xfff4dc, roughness: 0.55, emissive: 0x3a2a1c }),
  );
  body.position.z = -0.06;
  // A gold rim behind the cream body frames it against the bazaar.
  const rim = new T.Mesh(
    new T.ShapeGeometry(outline(), 14),
    new T.MeshBasicMaterial({ color: 0xffc457 }),
  );
  rim.scale.setScalar(1.07);
  rim.position.set(0.0, -0.02, -0.14);
  const text = new T.Mesh(
    new T.PlaneGeometry(W * 0.92, H * 0.92),
    new T.MeshBasicMaterial({ map: label(top), transparent: true, depthWrite: false }),
  );
  text.position.z = 0.14;
  root.add(rim, body, text);
  root.visible = false;
  scene.add(root);
  let shown = 0,
    life = 0;
  return {
    root,
    // Repaint the first line in another language.
    write(next) {
      text.material.map.dispose();
      text.material.map = label(next);
    },
    // Call every frame; `on` says whether he is speaking right now.
    update(on, dt, t, head, camera) {
      life = on ? Math.min(1, life + dt * 3.2) : Math.max(0, life - dt * 5);
      if (!life) {
        root.visible = false;
        shown = 0;
        return;
      }
      shown += dt;
      root.visible = true;
      // Pop with a little overshoot, then float gently.
      const x = Math.min(1, shown * 3.4);
      const pop = on ? 1 + 0.32 * Math.sin(Math.PI * x) * (1 - x) : life;
      root.scale.setScalar(0.62 * pop * (on ? Math.min(1, x * 1.6) : 1));
      root.position.set(head.x - 0.78, head.y + 0.5 + 0.04 * Math.sin(t * 2.6), head.z + 0.25);
      root.quaternion.copy(camera.quaternion);
      root.rotateZ(0.05 * Math.sin(t * 1.7));
    },
  };
}
