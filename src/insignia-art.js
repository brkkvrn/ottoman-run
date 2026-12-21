import { T, bake, mesh, disc, glow, ring, texture, ball } from './shapes.js';
import { gemColors } from './insignia.js';

// A single engraved design for each stop, shared by the road and the journal.
// The line drawing is authored in a 48-unit square.
const designs = [
  'M6 36V20Q8 12 24 5Q40 12 42 20V36M12 40V23Q13 17 24 12Q35 17 36 23V40M4 40H44M19 40V28H29V40M19 28L24 23L29 28',
  'M24 14V42M18 9A6 6 0 1 0 30 9A6 6 0 1 0 18 9M12 20H36M5 29Q24 53 43 29M6 36L5 28L14 29M42 36L43 28L34 29',
  'M24 4L30 11H37V18L44 24L37 30V37H30L24 44L18 37H11V30L4 24L11 18V11H18ZM24 15L33 24L24 33L15 24Z',
  'M24 4V9L12 22H36L24 9M14 22V28H34V22M16 28V42M32 28V42M22 42V36Q24 31 26 36V42M11 42H37M21 22V28M27 22V28',
  'M4 39H44M8 34H18M30 34H40M10 32V18H16V32M32 32V18H38V32M6 17H20M28 17H42M13 14Q24 -2 35 14M21 29Q24 24 24 20Q34 36 21 32Z',
  'M24 29Q11 26 12 9L19 15L24 5L29 15L36 9Q37 26 24 29V43M24 41Q9 41 5 26Q17 30 24 41Q31 30 43 26Q39 41 24 41',
  'M7 40V20H15V25H20V20H28V25H33V20H41V40ZM18 40V34Q24 23 30 34V40M11 20V10H16V14H21V10H27V14H32V10H37V20',
  'M4 32H44M11 40V9M37 40V9M4 27L11 11Q24 39 37 11L44 27M18 23V32M30 23V32M24 26V32M5 40H14M34 40H43',
  'M4 23L14 29Q28 45 44 26Q28 8 14 22L4 16L5 29L14 22M29 19Q22 28 29 33M36 24V25M15 16Q23 5 30 14M14 39Q19 42 24 39T34 39',
  'M6 37H42L37 29H13ZM16 29V24H32V29M19 24V15L24 9L29 15V24M24 9V4H33L30 7H24M17 19H31M7 43Q13 39 19 43T30 43T41 43',
];
export const emblem = (id) =>
  '<path d="' +
  designs[id] +
  '" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
const medallions = new Map();
function enamel(zone, slot) {
  return texture(192, 192, (c) => {
    c.translate(96, 96);
    const ink = c.createRadialGradient(-28, -40, 0, 0, 0, 100);
    ink.addColorStop(0, gemColors[slot]);
    ink.addColorStop(0.63, ['#076563', '#8d1e38', '#1d3e91'][slot]);
    ink.addColorStop(1, '#100927');
    c.fillStyle = ink;
    c.fillRect(-96, -96, 192, 192);
    for (let j = 0; j < 48; j++) {
      c.rotate(Math.PI / 24);
      c.fillStyle = j % 2 ? '#fff5c82a' : '#210b2217';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(90, -4);
      c.lineTo(90, 4);
      c.fill();
    }
    c.strokeStyle = '#ffdd85';
    for (const r of [78, 84]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.lineWidth = 2;
      c.stroke();
    }
    c.scale(3, 3);
    c.translate(-24, -24);
    const path = new Path2D(designs[zone]);
    c.lineCap = c.lineJoin = 'round';
    for (const [col, w] of [
      ['#512123', 4.3],
      ['#ffa935', 3.2],
      ['#fff7b1', 2],
    ]) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke(path);
    }
  });
}
export function insignia(zone, slot) {
  const id = zone * 3 + slot;
  if (!medallions.has(id)) {
    const group = new T.Group();
    disc(group, 0xa24f12, 0, 0, 0, 0.48, 0.12, 32);
    ring(group, 0xffc652, 0, 0, 0.06, 0.46, 0.038);
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6;
      const m = ball(
        group,
        i % 3 === 0 ? 0xffed92 : 0xe09426,
        Math.sin(angle) * 0.493,
        Math.cos(angle) * 0.493,
        0,
        0.07,
        i % 3 === 0 ? 0.13 : 0.084,
        0.06,
        7,
      );
      m.rotation.z = -angle;
    }
    bake(group);
    const map = enamel(zone, slot);
    mesh(
      group,
      new T.CircleGeometry(0.432, 32),
      new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xc4b9ac, roughness: 0.32 }),
      0,
      0,
      0.082,
    );
    glow(group, gemColors[slot], 0, 0, -0.1, 2.14, 0.9);
    medallions.set(id, group);
  }
  return medallions.get(id);
}
