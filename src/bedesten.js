import * as T from 'three';
import { dyes, dyeStops, dyeSash, makeBeads, bindGrip } from './regalia.js';
import { makeNecklace } from './necklace.js';
import { attachPurse } from './treasury.js';
import { SLAP } from './powers.js';
import { createDyer } from './garments.js';

// Index zero is the original piece. Keep the order stable in saved wardrobes.
const goods = {
  hat: [
    ['Başlık', 'Headwear'],
    ['Al Fes', 'Red Fez', 0, '#c03739', 'Kırmızı keçe, ipek püskül', 'Red felt, silk tassel'],
    ['Sırma Fes', 'Royal Fez', 80, '#246982', 'Lacivert kadife, sırma şerit', 'Navy velvet, gold braid'],
    [
      'Has Sarık',
      'Silk Turban',
      180,
      '#fce5ba',
      'Bürümcük ipek, zümrüt iğne',
      'Pleated silk, emerald pin',
    ],
  ],
  vest: [
    ['Yelek', 'Waistcoat'],
    ['Şemse', 'Sunburst', 0, '#7e3452', 'Bordo çuha, güneş nakşı', 'Burgundy wool, sun motif'],
    [
      'Lalezar',
      'Tulip Garden',
      130,
      '#1e9782',
      'Yeşil atlas, altın laleler',
      'Green satin, golden tulips',
    ],
    ['Yıldız', 'Starfall', 210, '#364caa', 'Çivit mavisi, yıldız işi', 'Indigo, woven stars'],
  ],
  shoe: [
    ['Çarık', 'Slippers'],
    ['Yakut', 'Ruby', 0, '#a5303c', 'Kıvrık burun, yaldızlı lale', 'Curled toes, gilded tulip'],
    [
      'Kehribar',
      'Amber',
      65,
      '#d87d32',
      'Bal rengi deri, baklava işi',
      'Honey leather, quilted diamonds',
    ],
    [
      'Firuze',
      'Turquoise',
      100,
      '#159998',
      'Turkuaz deri, yaldızlı kıvrımlar',
      'Teal leather, gilded scrolls',
    ],
  ],
  whisker: [
    ['Bıyık', 'Moustache'],
    ['Pala', 'Handlebar', 0, '#412526', 'Kıvrık uçlu kara bıyık', 'Jet black with curled tips'],
    ['Bakır', 'Copper', 55, '#ab4a25', 'Kızıl teller, altın halkalar', 'Auburn with gold rings'],
    ['Kırçıl', 'Silver', 90, '#dedbce', 'Ak teller, gümüş halkalar', 'Frosted tips, silver rings'],
  ],
  trail: [
    ['Dönüş izi', 'Spin trail'],
    ['Kıvılcım', 'Spark', 0, '#ffb945', 'Altın ve turkuaz ışık', 'Gold and turquoise light'],
    ['Kor', 'Embers', 100, '#ff5033', 'Alev ve köz zerreleri', 'Flames and glowing embers'],
    ['Mehtap', 'Moonlight', 160, '#72eaff', 'Mavi ipek, yıldız tozu', 'Blue silk and stardust'],
  ],
  voice: [
    ['Ses paketi', 'Voice pack'],
    ['Pala Rıza', 'Pala Rıza', 0, '#ce9153', 'Pala’nın kendi sesi', 'Pala’s original voice', 1],
    ['Kabadayı', 'Brawler', 75, '#bd5867', 'Tok ve gür', 'Deep and resonant', 0.87],
    ['Çevik', 'Sprightly', 75, '#76cfc0', 'İnce ve kıvrak', 'High and lively', 1.13],
  ],
  reach: [
    ['Hücum', 'Attack'],
    ['Çırak', 'Apprentice', 0, '#bb8556', 'Standart hücum mesafesi', 'Standard attack range', 0],
    ['Kalfa', 'Journeyman', 160, '#98cbd6', 'Hücum mesafesi +18 cm', 'Attack range +18 cm', 0.18],
    ['Usta', 'Master', 340, '#ffca5a', 'Hücum mesafesi +35 cm', 'Attack range +35 cm', 0.35],
  ],
};
goods.sash = [
  ['Kuşak', 'Sash'],
  ['Ocak', 'Original', 0, '#b93435', 'Çizgili dokuma, sırma saçak', 'Woven stripes, gilt fringe'],
];
goods.beads = [
  ['Tespih', 'Prayer beads'],
  ['Çıkar', 'None', 0, '#735142', 'Tespih takma', 'No beads'],
];
goods.shirt = [
  ['Gömlek', 'Shirt'],
  ['Keten', 'Linen', 0, '#efd4aa', 'Krem keten, kıvrık kol', 'Cream linen, rolled sleeves'],
];
goods.pants = [
  ['Şalvar', 'Şalvar'],
  ['Klasik', 'Classic', 0, '#0e606b', 'Petrol mavisi, bol kesim', 'Deep teal, gathered fit'],
];
const pendants = [
  ['Çıkar', 'None', 0, '#976b43', 'Kolye takma', 'No necklace'],
  ['Hilâl', 'Crescent', 145, '#139682', 'Yaldızlı hilâl', 'Gilt crescent'],
  ['Şems', 'Sun', 195, '#2356b8', 'Sekiz köşeli yıldız', 'Eight-pointed star'],
];
const pendantStyle = (id) => Math.ceil(id / dyes.length);
const pendantId = (model, dye) => (model - 1) * dyes.length + dye + 1;
goods.necklace = [['Kolye', 'Necklace'], pendants[0]];
for (const [tr, en, cost] of pendants.slice(1))
  for (const [name, english, tone] of dyes)
    goods.necklace.push([
      tr + ' · ' + name,
      en + ' · ' + english,
      cost,
      tone,
      tr + ' · ' + name,
      en + ' · ' + english,
    ]);
goods.slap = [
  ['Osmanlı Tokadı', 'Ottoman Slap'],
  ['Kilitli', 'Locked', 0],
  [
    'Osmanlı Tokadı',
    'Ottoman Slap',
    SLAP.price,
    '#b3302d',
    `4 avuç topla · T veya avuç düğmesi · 3 şerit, ${SLAP.range} m`,
    `Gather 4 palms · T or tap the palm · All lanes, ${SLAP.range} m`,
  ],
];
const sets = {
  hat: [100, 'Sırma işlemeli fes', 'Fez with gold braid'],
  shirt: [55, 'İşlemeli keten gömlek', 'Embroidered linen shirt'],
  vest: [140, 'Altın nakışlı atlas', 'Gold embroidered satin'],
  sash: [70, 'Sırma saçaklı kuşak', 'Gilt-fringed sash'],
  pants: [60, 'Sırma paçalı şalvar', 'Şalvar with gilt cuffs'],
  shoe: [85, 'Lale işlemeli deri', 'Tulip tooled leather'],
  beads: [90, '33 taneli, altın imameli', '33 beads, gold finial'],
  whisker: [55, 'İpek bıyık bağları', 'Silk moustache ties'],
  trail: [95, 'Yıldızlı dönüş izi', 'Starry spin trail'],
};
const setKeys = Object.keys(sets);
const keys = [...setKeys, 'necklace', 'voice', 'reach', 'slap'];
const offset = {};
for (const [key, [cost, tr, en]] of Object.entries(sets)) {
  offset[key] = goods[key].length - 1;
  for (const [name, english, tone] of dyes) goods[key].push([name, english, cost, tone, tr, en]);
}
const shade = (key, id) => dyes[id - offset[key]];
const storageKey = 'ottoman:bedesten';
function wardrobe(testMode, confirmed) {
  const owned = new Set(),
    equipped = {};
  // Keep purchases made with the career's test coins out of campaign runs.
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      if (data && typeof data === 'object' && !Array.isArray(data)) return data;
    } catch {}
    return {};
  }
  const saved = testMode ? read().test : read();
  const receipts = confirmed ?? saved?.owned;
  for (const key of keys) {
    equipped[key] = 0;
    for (let id = 1; id < goods[key].length - 1; id++) {
      const tag = key + id;
      if (!Array.isArray(receipts) || !receipts.includes(tag)) continue;
      owned.add(tag);
      if (saved?.equipped?.[key] === id) equipped[key] = id;
    }
  }
  // Hat colour and cut are separate. Old id 2 is the undyed silk turban.
  equipped.turban =
    owned.has('hat2') &&
    (equipped.hat === 2 || (!!saved?.equipped?.turban && !!shade('hat', equipped.hat)));
  function save() {
    try {
      const state = { owned: [...owned], equipped };
      const data = read();
      if (testMode) data.test = state;
      else Object.assign(data, state);
      localStorage.setItem(storageKey, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  return { owned, equipped, save };
}

function cloth(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
function texture(ctx) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}
const tau = 2 * Math.PI;
// A repeat of satin stitches with a stem and two leaves, or a Seljuk star.
function motif(c, x, y, radius, star) {
  c.save();
  c.translate(x, y);
  c.scale(radius, radius);
  c.beginPath();
  if (star) {
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 0.52 : 1;
      c.lineTo(r * Math.cos((i * tau) / 16), r * Math.sin((i * tau) / 16));
    }
    c.closePath();
    c.moveTo(0.26, 0);
    c.arc(0, 0, 0.26, 0, tau);
  } else {
    c.moveTo(0, 1);
    c.lineTo(0, 0.1);
    for (const s of [-1, 1]) {
      c.moveTo(0, 0.85);
      c.quadraticCurveTo(0.08 * s, 0.24, 0.69 * s, 0.25);
      c.quadraticCurveTo(0.43 * s, 0.79, 0, 0.85);
      c.moveTo(0, 0.1);
      c.quadraticCurveTo(0.57 * s, 0.07, 0.56 * s, -0.84);
      c.lineTo(0.22 * s, -0.51);
      c.lineTo(0, -1);
    }
  }
  c.lineWidth = 0.12;
  c.stroke();
  c.restore();
}
function damask(id) {
  const c = cloth(112, 112);
  c.strokeStyle = '#ffcf71';
  for (let x = 0; x <= 112; x += 56)
    for (let y = 0; y <= 112; y += 56) if ((x + y) % 112 === 0) motif(c, x, y, 32, id % 2 === 0);
  c.strokeStyle = '#ffe7aa66';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 56);
  for (const [x, y] of [
    [56, 0],
    [112, 56],
    [56, 112],
    [0, 56],
  ])
    c.lineTo(x, y);
  c.stroke();
  return c.canvas;
}
function embroider(c, id) {
  // Keep the photographed gold braid, central sun, shirt and belt. Use
  // the original velvet luminance as relief under the new woven repeat.
  const tile = damask(id);
  const thread = tile.getContext('2d').getImageData(0, 0, 112, 112).data;
  const section = c.getImageData(0, 0, 2048, 562),
    p = section.data;
  const chosen = shade('vest', id);
  const dye = chosen
    ? new T.Color(chosen[2])
        .convertLinearToSRGB()
        .toArray()
        .map((v) => v * 218)
    : id === 1
      ? [11, 106, 87]
      : [31, 58, 142];
  const gold = [245, 185, 89];
  for (let y = 0; y < 562; y++) {
    for (let x = 0; x < 2048; x++) {
      const i = (2048 * y + x) * 4;
      const mask = Math.min(1, (p[i + 2] - p[i + 1] - 3) / 13, (112 - p[i]) / 28);
      if (mask <= 0) continue;
      const stitch = thread[4 * (112 * (y % 112) + (x % 112)) + 3] / 255;
      const light = (p[i] + p[i + 2]) / 108;
      const gleam = stitch * (0.72 + ((x + y) % 4) * 0.07);
      for (let k = 0; k < 3; k++) {
        const tone = dye[k] * light + gleam * (gold[k] - dye[k]);
        p[i + k] += (tone - p[i + k]) * mask;
      }
    }
  }
  c.putImageData(section, 0, 0);
}
function band(c, y, width, height, colors) {
  const g = c.createLinearGradient(0, y, 0, y + height);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  c.fillStyle = g;
  c.fillRect(0, y, width, height);
}
const gilt = ['#71371d', '#ffda78', '#fff1b3', '#dc9335', '#62351c'];
function fez(c, id) {
  band(
    c,
    0,
    1024,
    256,
    shade('hat', id)
      ? dyeStops(shade('hat', id))
      : id === 1
        ? ['#102046', '#285386', '#132859', '#0a1026']
        : ['#0f473b', '#159374', '#0d5a52', '#132938'],
  );
  c.fillStyle = c.createPattern(damask(id), 'repeat');
  c.globalAlpha = 0.32;
  c.fillRect(0, 0, 1024, 256);
  for (let x = 0; x < 1024; x++) {
    c.globalAlpha = 0.085 + 0.06 * Math.sin(x * 0.051);
    c.fillStyle = x % 3 ? '#180c1a' : '#ffe4d0';
    c.fillRect(x, 0, 1, 256);
  }
  c.globalAlpha = 1;
  for (const y of [75, 152, 185]) band(c, y, 1024, 9, gilt);
  c.strokeStyle = '#ffda75';
  for (let x = 16; x <= 1024; x += 31) motif(c, x, 173, 12, true);
  // Front, at one quarter of the circumference in model/atlas.js.
  c.fillStyle = shade('hat', id)?.[3] || '#132658';
  c.beginPath();
  c.arc(264, 117, 39, 0, tau);
  c.fill();
  c.lineWidth = 4;
  c.stroke();
  motif(c, 264, 117, 33, true);
}
function whiskers(c, id) {
  const copper = id === 1;
  band(
    c,
    0,
    640,
    128,
    shade('whisker', id)
      ? ['#1b121c', '#402326', '#743f29', '#402326', '#1b121c']
      : copper
        ? ['#572222', '#78301b', '#c6652b', '#82301c', '#50211d', '#572222']
        : ['#545060', '#c6c5bb', '#fff3df', '#919197', '#383242', '#545060'],
  );
  c.lineWidth = 1.4;
  for (let y = 0; y < 128; y += 2) {
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(170, y + 6, 420, y - 9, 640, y);
    c.strokeStyle = y % 6 ? '#35182952' : '#fff0c353';
    c.stroke();
  }
  c.rotate(-Math.PI / 2);
  c.translate(-128, 0);
  for (const y of [402, 433]) band(c, y, 128, 24, copper ? gilt : ['#312a37', '#fffeec', '#685868']);
  const tie = shade('whisker', id);
  if (tie) {
    for (const y of [392, 431]) {
      band(c, y, 128, 38, gilt);
      band(c, y + 5, 128, 28, dyeStops(tie));
    }
  }
}

function turban(head) {
  // A single pleated surface follows the elliptical brim of the existing fez.
  const c = cloth(768, 192);
  function weave(dye) {
    for (let y = 0; y < 192; y += 64) {
      band(c, y, 768, 64, dye ? dyeStops(dye) : ['#9f7046', '#ffdfa5', '#fff5d4', '#efcb96', '#ab7147']);
      band(c, y + 7, 768, 6, gilt);
      band(c, y + 16, 768, 3, ['#5c311f', '#086354', '#50321e']);
      for (let x = 0; x < 768; x += 2) {
        c.fillStyle = x % 6 ? '#a068311c' : '#fffacf36';
        c.fillRect(x, y, 1, 64);
      }
    }
    c.strokeStyle = dye ? '#ffcd74' : '#935128';
    for (let x = 24; x < 768; x += 48) motif(c, x, 98, 15, true);
    const g = c.createRadialGradient(373, 80, 3, 384, 96, 41);
    [
      dye?.[4] ?? '#ceffcc',
      dye?.[2] ?? '#1db48f',
      dye?.[3] ?? '#00453f',
      '#ffdd7f',
      '#b16521',
      '#ffd879',
      '#673416',
    ].forEach((color, i) => g.addColorStop([0, 0.18, 0.56, 0.62, 0.74, 0.91, 1][i], color));
    c.fillStyle = g;
    c.beginPath();
    c.arc(384, 96, 41, 0, tau);
    c.fill();
  }
  const geo = new T.BufferGeometry(),
    pos = [],
    uv = [],
    indices = [];
  for (let j = 0; j <= 24; j++) {
    const v = j / 24;
    for (let i = 0; i <= 56; i++) {
      const u = i / 56,
        a = (u - 0.5) * tau;
      const fold = 0.014 * Math.sin(v * Math.PI * 3) ** 2;
      // Tuck both edges into the hat, including the high side of the wrap.
      const tuck = j === 24 ? 0.079 : j === 0 ? 0.038 : 0;
      const r = 0.16 - 0.04 * v + 0.073 * Math.sin(Math.PI * v) ** 0.53 + fold - tuck;
      const y = 0.402 + v * 0.153 + (0.012 + 0.025 * v) * Math.sin(a + 3.2 * v) - (j === 24 ? 0.05 : 0);
      pos.push(0.012 + r * Math.sin(a), y, -0.028 + (r + 0.046) * Math.cos(a));
      uv.push(u, 1 - v);
      const k = i + j * 57;
      if (i && j) indices.push(k - 58, k - 57, k, k - 58, k, k - 1);
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const wrap = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      map: texture(c),
      roughness: 0.78,
      side: T.DoubleSide,
    }),
  );
  wrap.name = 'BedestenSilk';
  wrap.castShadow = wrap.receiveShadow = true;
  head.add(wrap);
  return (visible, id) => {
    wrap.visible = visible;
    if (!visible) return;
    weave(shade('hat', id));
    wrap.material.map.needsUpdate = true;
  };
}

function slippers(mesh) {
  const { geometry, material } = mesh;
  const { position: p, color, uv } = geometry.attributes;
  // GLTFLoader shares these attributes with the hands and costume.
  const localUV = uv.clone(),
    leather = color.clone();
  const c = cloth(256, 384),
    map = texture(c);
  const a = Math.cos(0.195),
    b = Math.sin(0.195);
  for (const i of new Set(geometry.index.array)) {
    const x = Math.abs(p.getX(i)) / 0.00204 - 131,
      z = p.getZ(i) / 0.00204;
    const side = x * a - z * b,
      forward = x * b + z * a;
    // Preserve the bevelled sole, the gilded piping and raised tulip inlay.
    if (color.getY(i) > color.getZ(i) * 1.4 || color.getX(i) < 0.05) {
      localUV.setXY(i, 0.025, 0.025);
    } else {
      localUV.setXY(i, 0.5 + side / 180, (forward + 100) / 328);
      const shade = Math.min(1, 0.42 + color.getX(i) * 2.65);
      leather.setXYZ(i, shade, shade, shade);
    }
  }
  return (id) => {
    if (id) {
      band(
        c,
        0,
        256,
        384,
        shade('shoe', id)
          ? dyeStops(shade('shoe', id))
          : id === 1
            ? ['#77391d', '#ec9943', '#9d4323', '#ffac50', '#773119']
            : ['#063d47', '#19afb0', '#076267', '#2ab9b8', '#065059'],
      );
      c.strokeStyle = '#ffe19f88';
      for (let y = 0; y <= 384; y += 48) {
        for (let x = 8; x < 256; x += 48) {
          if (id === 1) {
            c.beginPath();
            c.moveTo(x, y - 24);
            c.lineTo(x + 24, y);
            c.lineTo(x, y + 24);
            c.lineTo(x - 24, y);
            c.closePath();
            c.stroke();
          } else motif(c, x, y, 20, false);
        }
      }
      for (let i = 0; i < 6000; i++) {
        c.fillStyle = i % 2 ? '#2f101435' : '#ffe8aa41';
        c.fillRect((i * 79) % 256, (i * i * 17 + i) % 383, 1.5, 1);
      }
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 16, 22);
      map.needsUpdate = true;
    }
    geometry.setAttribute('uv', id ? localUV : uv);
    geometry.setAttribute('color', id ? leather : color);
    material.map = id ? map : null;
    material.needsUpdate = true;
  };
}

function ribbons(fx) {
  const defaults = fx.children.map((m) => m.material.color.clone());
  const colors = [
    [0xffe356, 0xff6223, 0xff2823],
    [0xddfffe, 0x4ef1fe, 0x857aff],
  ];
  const c = cloth(256, 64),
    map = texture(c);
  return (id) => {
    if (id) {
      c.clearRect(0, 0, 256, 64);
      band(c, 0, 256, 64, ['#fff0', '#fff5', '#ffff', '#fff6', '#fff0']);
      c.fillStyle = '#fff';
      for (let x = 6; x < 256; x += 16) {
        const y = 31 + 21 * Math.cos(x);
        if (id === 1) c.fillRect(x, y, 13, 4);
        else {
          c.strokeStyle = '#fff';
          motif(c, x, y, 7, true);
        }
      }
      map.needsUpdate = true;
    }
    fx.children.forEach(({ geometry, material }, i) => {
      if (!geometry.attributes.uv) {
        const uv = [],
          count = geometry.attributes.position.count;
        for (let j = 0; j < count; j++) uv.push(Math.floor(j / 2) / (count / 2 - 1), j % 2);
        geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      }
      if (shade('trail', id)) material.color.set(shade('trail', id)[[2, 4, 2][i % 3]]);
      else if (id) material.color.setHex(colors[id - 1][i % 3]);
      else material.color.copy(defaults[i]);
      material.map = id ? map : null;
      material.needsUpdate = true;
    });
  };
}

export function tailor(root, fx) {
  const holdBeads = bindGrip(root);
  const head = root.getObjectByName('Head');
  const tassel = root.getObjectByName('FezTassel');
  const materials = new Set();
  let shoe, wrap, paintShoe, paintFX, atlas, map, beads, dyer, necklace;
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (o.material.name === 'Leather') shoe = o;
    if (o.material.map && ['Cloth', 'Skin'].includes(o.material.name)) materials.add(o.material);
  });
  const source = [...materials][0]?.map;
  const panels = {
    hat: [1024, 832, 1024, 256, fez],
    vest: [0, 0, 2048, 562, embroider],
    sash: [0, 562, 2048, 270],
    whisker: [0, 1920, 640, 128, whiskers],
    shirt: [0, 1280, 640, 640],
    pants: [640, 1280, 768, 640],
  };
  // One reusable canvas per hero, allocated only after choosing a custom
  // garment. Never modify the loaded image or replace the animated meshes.
  function prepareAtlas() {
    if (!atlas) {
      atlas = cloth(2048, 2048);
      atlas.drawImage(source.image, 0, 0);
      map = texture(atlas);
      map.flipY = source.flipY;
      for (const m of materials) {
        m.map = map;
        if (m.emissiveMap === source) m.emissiveMap = map;
      }
    }
  }
  function paint(key, id) {
    const [x, y, w, h, draw] = panels[key];
    if (key === 'sash') {
      for (const rect of [
        [x, y, w, h],
        [1408, 1280, 640, 320],
        [1408, 1600, 448, 448],
      ]) {
        atlas.drawImage(source.image, ...rect, ...rect);
        if (id) dyeSash(atlas, ...rect, shade(key, id));
      }
      map.needsUpdate = true;
      return;
    }
    atlas.drawImage(source.image, x, y, w, h, x, y, w, h);
    if (id) {
      atlas.save();
      atlas.translate(x, y);
      atlas.beginPath();
      atlas.rect(0, 0, w, h);
      atlas.clip();
      draw(atlas, id);
      atlas.restore();
    }
    map.needsUpdate = true;
  }
  const worn = {};
  const pending = new Set();
  // A single outfit preview can change four regions of the same UV island.
  // Compose it once, in a fixed order, from the undyed source.
  function flush() {
    if (!pending.size) return;
    prepareAtlas();
    const shirt = shade('shirt', worn.shirt);
    const pants = shade('pants', worn.pants);
    if ((shirt || pants) && !dyer) dyer = createDyer(source.image);
    const body = ['vest', 'sash', 'shirt', 'pants'].some((key) => pending.has(key));
    for (const key of ['hat', 'whisker']) if (pending.has(key)) paint(key, worn[key]);
    if (body) {
      paint('vest', worn.vest);
      paint('sash', worn.sash);
      if (shirt || pants) dyer.body(atlas, shirt, pants);
    }
    if (pending.has('shirt')) {
      paint('shirt', 0);
      atlas.drawImage(source.image, 1024, 1920, 384, 128, 1024, 1920, 384, 128);
      if (shirt) dyer.shirt(atlas, shirt);
    }
    if (pending.has('pants')) {
      paint('pants', 0);
      if (pants) dyer.pants(atlas, pants);
    }
    pending.clear();
  }
  function wear(key, id, silk = false) {
    if (key === 'hat' && head && (worn.turban !== silk || worn.hat !== id)) {
      worn.turban = silk;
      if (tassel) tassel.visible = !silk;
      if (silk && !wrap) wrap = turban(head);
      wrap?.(silk, id);
    }
    if ((worn[key] || 0) === id) return;
    worn[key] = id;
    if (key === 'necklace') {
      necklace ??= makeNecklace(root);
      necklace.set(id);
    }
    if (key === 'beads') {
      holdBeads(!!id);
      beads ??= makeBeads(root);
      beads.set(id - offset.beads);
    }
    if (panels[key] && source) pending.add(key);
    if (key === 'shoe' && shoe) {
      if (!paintShoe) paintShoe = slippers(shoe);
      paintShoe(id);
    }
    if (key === 'trail') {
      if (!paintFX) paintFX = ribbons(fx);
      paintFX(id);
    }
  }
  function releaseUnusedAtlas() {
    if (Object.keys(panels).some((key) => worn[key])) return;
    pending.clear();
    if (!atlas) return;
    for (const m of materials) {
      if (m.map === map) m.map = source;
      if (m.emissiveMap === map) m.emissiveMap = source;
    }
    map.dispose();
    dyer = map = atlas = null;
  }
  return {
    wear,
    flush,
    releaseUnusedAtlas,
    sway: (s, t) => {
      beads?.update(s, t);
      necklace?.update(s, t);
    },
  };
}

const icons = {
  necklace:
    '<path d="M5 3Q8 18 20 21Q32 18 35 3"/><path fill="var(--dye)" d="M20 18l8 8-8 10-8-10z"/><circle cx="20" cy="26" r="3"/>',
  hilal:
    '<path d="M6 4Q9 15 18 18Q29 12 34 4"/><path fill="var(--dye)" d="M24 17A10 10 0 1 0 24 35A9 9 0 1 1 24 17Z"/><circle cx="25" cy="26" r="4" fill="var(--dye)"/>',
  sems: '<path d="M6 4Q12 15 20 16Q28 15 34 4"/><path fill="var(--dye)" d="M20 13l4 6 6-2-1 6 4 3-5 3 1 6-6-2-3 5-3-5-6 2 1-6-5-3 4-3-1-6 6 2z"/><circle cx="20" cy="26" r="5"/>',
  remove: '<circle cx="20" cy="20" r="13"/><path d="M11 11L29 29"/>',
  shirt:
    '<path fill="var(--dye)" d="M14 5 6 9 2 20l7 3 2-5-1 17h20l-1-17 2 5 7-3-4-11-8-4-6 4z"/><path d="M14 5l-1 9 7-4 7 4-1-9M20 10v14M4 16l6 3m20 0 6-3M10 31h20"/><circle cx="23" cy="18" r=".7"/>',
  pants:
    '<path fill="var(--dye)" d="M11 5h18l1 5c7 6 8 15 1 20l-1 6h-7l-1-6-2-6-2 6-1 6h-7l-1-6c-7-5-6-14 1-20z"/><path d="M10 10h20M9 30h9m4 0h9M10 33h7m6 0h7M14 11q-6 9-1 16M26 11q6 9 1 16M20 10v5"/>',
  sash: '<path fill="var(--dye)" d="M4 10Q19 15 36 9L36 23Q19 29 4 23Z"/><path d="M4 13Q19 18 36 12M4 20Q19 26 36 20M8 12l5 11m5-9 5 10m4-11 4 9"/><path fill="var(--dye)" d="m24 20 6-3 6 14-6 4zM21 16l7-2 3 6-7 3z"/>',
  beads:
    '<path d="M24 27 30 34m-2-1 4-4 5 6-4 3z"/>' +
    Array.from(
      { length: 16 },
      (_, i) =>
        '<circle fill="var(--dye)" cx="' +
        (17 + 11 * Math.sin((i * tau) / 16)) +
        '" cy="' +
        (17 + 13 * Math.cos((i * tau) / 16)) +
        '" r="2.35"/>',
    ).join(''),
  hat: '<path fill="var(--dye)" d="M5 30 10 12Q20 7 30 12L35 30Q20 36 5 30Z"/><path d="M6 27Q20 33 34 27M20 11Q35 6 36 17L37 23M20 17l3 4-3 4-3-4Z"/>',
  turban:
    '<path fill="var(--dye)" d="M4 27C-1 5 38 3 36 25Q35 34 5 31Z"/><path d="M5 29Q21 21 30 13M12 31Q31 22 34 17M5 20L13 24M8 15L19 21"/><path fill="#086954" d="M19 17l4 5-4 5-4-5Z"/>',
  vest: '<path fill="var(--dye)" d="M14 5 7 8Q10 17 5 20L6 35 17 33 20 27 23 33 34 35 35 20Q30 17 33 8L26 5 20 16Z"/><path d="M12 6L18 17 16 30 6 32M28 6L22 17 24 30 34 32M11 20l2 3-2 3-2-3ZM29 20l2 3-2 3-2-3Z"/>',
  shoe: '<path fill="var(--dye)" d="M5 15Q9 20 15 15C19 21 34 29 36 11Q40 28 28 31H4Q2 21 5 15Z"/><path d="M4 27Q34 33 36 19M5 18Q11 23 17 18M17 24L21 27 26 25"/>',
  whisker:
    '<path fill="var(--dye)" d="M20 16C10 7 7 35 2 15 1 32 14 30 20 24 26 30 39 32 38 15 33 35 30 7 20 16Z"/><path d="M9 25Q15 23 17 19M31 25Q25 23 23 19"/>',
  trail:
    '<path fill="var(--dye)" d="M34 11C11 -2 -16 31 24 25 6 24 13 9 34 11ZM6 29C29 42 56 9 16 15 34 16 27 31 6 29Z"/><path d="M19 20l2-3 2 3-2 3Z"/>',
  voice:
    '<path fill="var(--dye)" d="M4 15H10L19 7V33L10 25H4Z"/><path d="M24 14Q30 20 24 26M28 10Q39 20 28 30M32 6Q45 20 32 34M10 16V24"/>',
  slap: '<use href="#palmIcon" width="40" height="40"/>',
  reach:
    '<path fill="var(--dye)" d="M12 23Q31 16 35 4Q36 21 16 27Z"/><path stroke-width="3" d="M14 26L5 35M7 21L19 32M4 30L10 36"/>',
  back: '<path stroke-width="3" d="M20 9L8 20 20 31M9 20H33"/>',
  turn: '<path d="M4 16C7 8 31 7 36 16M29 16H36V9M36 24C33 32 9 33 4 24M11 24H4V31"/>',
};
const icon = (key, dye = 'transparent') =>
  '<svg aria-hidden="true" viewBox="0 0 40 40" style="--dye:' +
  dye +
  '"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
  icons[key] +
  '</g></svg>';
const coin = '<i class="bd-coin" aria-hidden="true"></i>';

export function createBedesten({ root, fx, pose, wallet, close, lang, testMode = false, audio }) {
  const { owned, equipped, save } = wardrobe(testMode, wallet.snapshot().owned);
  const { wear, flush, releaseUnusedAtlas, sway } = tailor(root, fx);
  for (const k of keys) wear(k, equipped[k], equipped.turban);
  const shop = document.createElement('section');
  shop.id = 'bedesten';
  shop.hidden = true;
  shop.setAttribute('role', 'dialog');
  shop.setAttribute('aria-modal', 'true');
  shop.setAttribute('aria-labelledby', 'bd-title');
  shop.innerHTML = `
    <div class="bd-drag" aria-hidden="true"></div>
    <div class="bd-hint">${icon('turn')}<span></span></div>
    <div class="bd-panel">
      <div class="bd-top">
        <div class="bd-head">
          <button class="bd-back" type="button">${icon('back')}</button>
          <b id="bd-title">Bedesten</b>
          <button class="bd-purse" type="button" aria-haspopup="dialog">${coin}<b></b></button>
        </div>
        <div class="bd-tabs">${keys.map((k) => '<button type="button" data-key="' + k + '">' + icon(k) + '</button>').join('')}</div>
        <div class="bd-name"><b></b></div>
      </div>
      <div class="bd-stock">
        <div class="bd-list">${[0, 1, 2].map((i) => '<button type="button" data-id="' + i + '"></button>').join('')}</div>
        <div class="bd-dyes"></div>
        <div class="bd-detail" role="status"></div>
        <div class="bd-actions">
          <button class="bd-try" type="button" hidden></button>
          <button class="bd-listen" type="button">${icon('voice')}</button>
          <button class="bd-match" type="button" hidden></button>
          <button class="bd-buy" type="button"></button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(shop);
  const $ = (s) => shop.querySelector(s);
  const back = $('.bd-back'),
    drag = $('.bd-drag'),
    buy = $('.bd-buy'),
    listen = $('.bd-listen');
  const tabs = [...shop.querySelectorAll('[data-key]')];
  const cards = [...shop.querySelectorAll('[data-id]')];
  const match = $('.bd-match');
  let full = false,
    silk = equipped.turban,
    now = 0;
  const preview = $('.bd-try');
  preview.onclick = () => {
    pose.showSlap = { start: now };
  };
  const stoneIndex = () => (id ? (id - 1) % dyes.length : 0);
  const jewelOption = (model) => (model ? pendantId(model, stoneIndex()) : 0);
  const swatches = dyes.map(([, , tone, shade, glint], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.dye = i;
    b.style.cssText = '--tone:' + tone + ';--dark:' + shade + ';--glint:' + glint;
    b.onclick = () =>
      choose(key, key === 'necklace' ? pendantId(pendantStyle(id) || 1, i) : offset[key] + i);
    $('.bd-dyes').appendChild(b);
    return b;
  });
  const voice = () => goods.voice[equipped.voice + 1][6];
  const reach = () => goods.reach[equipped.reach + 1][6];
  const has = (i) => i === 0 || owned.has(key + i);
  const selection = () => (full ? setKeys.map((k) => [k, offset[k] + id - offset[key]]) : [[key, id]]);
  const includesHat = () => full || key === 'hat';
  const extraSilk = () =>
    includesHat() && silk && !owned.has('hat2') && (full || id !== 2) ? goods.hat[3][2] : 0;
  const total = () =>
    extraSilk() +
    selection().reduce((sum, [k, i]) => sum + (i && !owned.has(k + i) ? goods[k][i + 1][2] : 0), 0);
  let key = 'hat',
    id = 0,
    en,
    grab,
    previous,
    yaw;
  const tr = (turkish, english) => (en ? english : turkish);
  const number = (n) => n.toLocaleString(en ? 'en-US' : 'tr-TR');
  const purse = attachPurse(shop, wallet, tr, number, testMode, () => render());
  const price = (n) => coin + number(n);
  const label = (el, title) => {
    el.title = title;
    el.setAttribute('aria-label', title);
  };
  function render(notice) {
    const money = wallet.balance();
    const list = goods[key],
      item = list[id + 1],
      cost = total();
    const currency = tr('akçe', 'coins');
    $('#bd-title').textContent = tr('Bedesten', 'Bazaar');
    const using = tr('Kuşanıldı', 'Equipped');
    const ownedText = tr('Sende var', 'Owned');
    const short = money < cost;
    const wearing =
      (!includesHat() || !!silk === equipped.turban) && selection().every(([k, i]) => equipped[k] === i);
    $('.bd-purse b').textContent = number(money);
    label($('.bd-purse'), tr('Akçe Kesesi · ', 'Coin purse · ') + number(money) + ' ' + currency);
    $('.bd-name b').textContent = list[0][en];
    $('.bd-hint span').textContent = tr('Çevirmek için sürükle', 'Drag to rotate');
    label(back, tr('Otağa dön', 'Back to camp'));
    tabs.forEach((tab, i) => {
      label(tab, goods[keys[i]][0][en]);
      tab.setAttribute('aria-pressed', String(key === keys[i]));
    });
    cards.forEach((card, i) => {
      card.hidden = key === 'slap' ? i !== 1 : i >= (offset[key] ?? 3);
      if (card.hidden) return;
      const jewel = key === 'necklace';
      const option = jewel ? jewelOption(i) : i;
      const row = jewel ? pendants[i] : list[i + 1],
        active = option === equipped[key];
      const mark = active
        ? '✓ ' + (key === 'slap' ? tr('Açıldı', 'Unlocked') : using)
        : has(option)
          ? ownedText
          : price(row[2]);
      card.setAttribute('aria-pressed', String(option === id || (key === 'hat' && silk && i === 2)));
      card.innerHTML =
        '<span>' +
        icon(
          jewel ? ['remove', 'hilal', 'sems'][i] : key === 'hat' && i === 2 ? 'turban' : key,
          jewel ? list[option + 1][3] : row[3],
        ) +
        '</span><b>' +
        row[en] +
        '</b><small>' +
        mark +
        '</small>';
      label(card, row[en] + ', ' + (has(option) ? mark : row[2] + ' ' + currency));
    });
    $('.bd-list').classList.toggle('single', offset[key] === 1 || key === 'slap');
    $('.bd-dyes').hidden = !sets[key] && key !== 'necklace';
    if (sets[key] || key === 'necklace')
      swatches.forEach((b, i) => {
        const n = key === 'necklace' ? pendantId(pendantStyle(id) || 1, i) : i + offset[key],
          row = list[n + 1];
        b.setAttribute('aria-pressed', String(id === n));
        b.textContent = equipped[key] === n ? '✓' : has(n) ? '◆' : '';
        label(b, row[en] + ' · ' + (has(n) ? ownedText : row[2] + ' ' + currency));
      });
    const detail = $('.bd-detail');
    const color = shade(key, id);
    detail.textContent =
      notice ||
      (color ? color[en] + ' · ' : '') +
        (full
          ? setKeys.length + tr(' parçalık takım', '-piece set')
          : key === 'hat' && silk && color
            ? tr('Sırma işlemeli sarık', 'Embroidered silk turban')
            : item[4 + en]) +
        (full && silk ? tr(' · Sarıklı', ' · Turban') : '');
    preview.hidden = key !== 'slap';
    preview.textContent = tr('Dene', 'Try');
    match.hidden = !color;
    match.textContent = full ? tr('Tek parça', 'Single') : tr('Takımı dene', 'Try set');
    match.setAttribute('aria-pressed', String(full));
    listen.hidden = key !== 'voice';
    label(listen, tr('Sesi dinle', 'Play sample'));
    buy.disabled = wearing || short;
    buy.classList.toggle('bd-short', short);
    buy.innerHTML = short
      ? tr(number(cost - money) + ' akçe eksik', 'Need ' + number(cost - money) + ' more coins')
      : wearing
        ? '✓ ' + (key === 'slap' ? tr('Açıldı', 'Unlocked') : using)
        : !cost
          ? tr('Kuşan', 'Equip')
          : (key === 'slap'
              ? tr('Aç ', 'Unlock ')
              : full
                ? tr('Takımı al ', 'Buy set ')
                : color
                  ? tr('Satın al ', 'Buy ')
                  : tr('Satın al ve kuşan ', 'Buy & equip ')) + price(cost);
  }
  function restore() {
    pose.showSlap = null;
    silk = equipped.turban;
    for (const [k] of selection()) wear(k, equipped[k], silk);
    if (full || key === 'trail') fx.visible = false;
    full = false;
  }
  match.onclick = () => {
    const type = silk;
    if (full) restore();
    else full = true;
    if (key === 'hat') silk = type;
    for (const [k, i] of selection()) wear(k, i, silk);
    render();
  };
  listen.onclick = () => {
    if (!audio.enabled || audio.levels.voice === 0) {
      render(tr('Oyun sesi kapalı', 'Game sound is muted'));
      return;
    }
    audio.wake();
    if (!audio.quiet()) return render(tr('Ses çalıyor…', 'Voice playing…'));
    audio.shout('sample', goods.voice[id + 1][6]);
  };
  function choose(next, index) {
    const keepSet = full && key === next && !!shade(next, index);
    const type = silk;
    if (key !== next || (full && !keepSet)) restore();
    if (next === 'hat') silk = index === 2 || (!!shade(next, index) && type);
    key = next;
    id = key === 'slap' ? 1 : index;
    for (const [k, i] of selection()) wear(k, i, silk);
    if (key === 'slap') preview.onclick();
    render();
  }
  tabs.forEach((tab, i) => (tab.onclick = () => choose(keys[i], equipped[keys[i]])));
  cards.forEach(
    (card, i) => (card.onclick = () => choose(key, key === 'necklace' ? jewelOption(i) : i)),
  );
  buy.onclick = async () => {
    if (shop.hidden || buy.disabled || wallet.pending) return;
    const cost = total();
    if (cost > 0) {
      const items = selection()
        .filter(([k, i]) => i && !owned.has(k + i))
        .map(([k, i]) => k + i);
      if (extraSilk()) items.push('hat2');
      shop.inert = true;
      let accepted = false;
      try {
        accepted = await wallet.redeem(items, cost);
      } finally {
        shop.inert = false;
      }
      if (!accepted) {
        render(tr('Satın alınamadı', 'Purchase failed'));
        return;
      }
      audio.wake();
      audio.play('purchase');
    }
    if (includesHat()) {
      equipped.turban = !!silk;
      if (silk) owned.add('hat2');
    }
    for (const [k, i] of selection()) {
      if (i) owned.add(k + i);
      equipped[k] = i;
    }
    render(save() ? null : tr('Yalnız bu oturumda geçerli', 'Saved for this session only'));
    (shade(key, id)
      ? swatches[id - offset[key]]
      : cards[key === 'necklace' ? pendantStyle(id) : id]
    ).focus({ preventScroll: true });
  };
  drag.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag.setPointerCapture(e.pointerId);
    grab = { pointer: e.pointerId, x: e.clientX, start: pose.yaw };
  };
  drag.onpointermove = (e) => {
    if (grab?.pointer !== e.pointerId) return;
    pose.yaw = grab.start + ((e.clientX - grab.x) * tau) / Math.min(540, innerWidth * 0.78);
  };
  drag.onlostpointercapture =
    drag.onpointercancel =
    drag.onpointerup =
      () => {
        grab = null;
      };
  function keyboard(e) {
    if (purse.open || wallet.pending) {
      e.stopPropagation();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    e.stopPropagation();
    if (e.key === 'Escape') exit();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      pose.yaw += ((e.key === 'ArrowLeft' ? -1 : 1) * Math.PI) / 9;
    } else if (e.key === 'Tab') {
      const buttons = [...shop.querySelectorAll('button:not(:disabled):not([hidden])')].filter(
        (b) => b.offsetWidth,
      );
      const i = buttons.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === buttons.length - 1)) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length - 1 : 0].focus();
      }
    }
  }
  function open() {
    if (!shop.hidden) return;
    previous = document.activeElement;
    yaw = pose.yaw;
    pose.yaw = 0;
    en = Number(lang() === 'en');
    shop.lang = en ? 'en' : 'tr';
    shop.hidden = false;
    choose('hat', equipped.hat);
    window.addEventListener('keydown', keyboard, true);
    back.focus({ preventScroll: true });
  }
  function hide() {
    if (shop.hidden) return;
    shop.hidden = true;
    window.removeEventListener('keydown', keyboard, true);
    grab = null;
    pose.yaw = yaw;
    restore();
    releaseUnusedAtlas();
    if (key === 'trail') fx.visible = false;
    previous?.focus({ preventScroll: true });
  }
  function exit() {
    hide();
    close();
  }
  back.onclick = exit;
  function update(sim, t) {
    now = t;
    flush();
    sway(sim, t);
    if (shop.hidden || (!full && key !== 'trail')) return;
    fx.visible = true;
    fx.position.copy(root.position);
    if (full) fx.position.y -= 0.83;
    fx.rotation.y = t * 3;
    fx.scale.set(0.77, 1, 0.77);
    for (const m of fx.children) m.material.opacity = full ? 0.32 : 0.68 + 0.15 * Math.sin(t * 3);
  }
  return { open, hide, update, voice, reach, hasSlap: () => owned.has('slap1') };
}
