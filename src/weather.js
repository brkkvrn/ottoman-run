import * as T from 'three';
import { district, districts } from './journey.js';
import { TILE } from './route.js';
import { randomStream } from './runner.js';

// Light colours stay in the same linear workflow as the painted scenery.
// The last three colours are zenith, low sky and the illuminated cloud edges.
const skies = {
  dawn: {
    hemi: [0xffdbdd, 0x977cb2, 1.45],
    key: [0xffc297, 1.84, -8, 4, 5],
    rim: [0xff8050, 3.5, 7, 2, -8],
    haze: 0xffb299,
    density: 0.031,
    lamps: 0.34,
    sky: [0x7164a9, 0xff9878, 0xffdf9b],
  },
  noon: {
    hemi: [0xe2f7ff, 0xe5cdb1, 1.82],
    key: [0xfff4da, 2.34, -4, 12, 4],
    rim: [0xfff7e3, 1.95, 3, 8, -7],
    haze: 0xa5dcea,
    density: 0.022,
    lamps: 0,
    sky: [0x1878bd, 0x94def4, 0xfffef1],
  },
  night: {
    hemi: [0x94b7ff, 0x8d75aa, 1.12],
    key: [0xffc28a, 0.94, -4, 4, 6],
    rim: [0x8cd8ff, 2.48, 4, 6, -8],
    haze: 0x233459,
    density: 0.032,
    lamps: 1,
    sky: [0x080e31, 0x324e86, 0x90b7d7],
  },
  rain: {
    hemi: [0xc0d6ef, 0x9285a6, 1.52],
    key: [0xffdfb9, 1.21, -6, 7, 4],
    rim: [0x9cddff, 1.85, 3, 6, -7],
    haze: 0x668199,
    density: 0.039,
    lamps: 0.72,
    sky: [0x243755, 0x889fb4, 0xc1d9df],
  },
  snow: {
    hemi: [0xdeeaff, 0xb3d6ff, 1.84],
    key: [0xffe2ba, 1.55, -6, 7, 4],
    rim: [0xcdeaff, 2.04, 5, 7, -6],
    haze: 0xc2d7e8,
    density: 0.036,
    lamps: 0.47,
    sky: [0x7298bb, 0xe0ecf8, 0xfff5ec],
  },
  fog: {
    hemi: [0xd5ebee, 0x97afb5, 1.7],
    key: [0xffe1bf, 1.38, -7, 6, 5],
    rim: [0xfff0d5, 1.6, 5, 4, -7],
    haze: 0xb9cecf,
    density: 0.054,
    lamps: 0.49,
    sky: [0x7296a9, 0xe4ded2, 0xffefd5],
  },
};

// Periodic turbulence, fine grain and sparse star cores. A single small
// mipmapped texture supplies both distant cloud banks and close surface detail.
function weatherMap() {
  const size = 128,
    rng = randomStream(1453);
  const data = new Uint8Array(size * size * 4);
  const field = new Float32Array(size * size);
  for (let n = 4; n <= size; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, rng);
    const at = (x, y) => grid[(x % n) + n * (y % n)];
    const fade = (x) => x * x * (3 - 2 * x);
    for (let y = 0; y < size; y++) {
      const v = (y * n) / size,
        j = Math.floor(v);
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size,
          i = Math.floor(u);
        const a = T.MathUtils.lerp(at(i, j), at(i + 1, j), fade(u - i));
        const b = T.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), fade(u - i));
        field[y * size + x] += (T.MathUtils.lerp(a, b, fade(v - j)) - 0.5) * (4 / n) ** 0.72;
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    data[4 * i] = T.MathUtils.clamp(128 + 154 * field[i], 0, 255);
    data[4 * i + 1] = rng() * 256;
    data[4 * i + 2] = rng() < 0.0028 ? 100 + 155 * rng() : 0;
    data[4 * i + 3] = 255;
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const atmosphere = /* glsl */ `
  uniform sampler2D panorama, grainMap;
  uniform vec4 crop;
  uniform vec3 zenith, horizon, silver, haze;
  uniform float clockTime, aspect, sunX, lamps, night, dawn, fogBank, rainfall, snowfall, hall;
  varying vec2 screenUV;
  varying float opacityAtEdge;

  vec3 moon(vec2 p) {
    float radius = length(p);
    float maria = texture2D(grainMap, p * .41 + .25).r;
    float dust = texture2D(grainMap, p * 1.3).r;
    float relief = .74 + .28 * smoothstep(.28, .66, maria) + .1 * dust;
    relief -= .1 * smoothstep(.74, 1., radius);
    vec3 disk = vec3(.88,.96,1.) * relief * (1. - smoothstep(.96, 1., radius));
    return disk + vec3(.38,.65,1.) * (.6 * exp(-1.65 * radius) + .16 * exp(-.43 * radius));
  }

  void main() {
    vec2 uv = screenUV * crop.xy + crop.zw;
    vec3 art = texture2D(panorama, uv).rgb;
    float light = dot(art, vec3(.299,.587,.114));
    if (hall > .5) {
      // Keep the warm lamp glass and the cistern's turquoise braziers.
      float fire = smoothstep(.52, .9, max(art.r, art.g)) * smoothstep(.21,.57,art.g);
      vec3 dim = art * (.51 + .34 * horizon) + vec3(.012,.017,.036);
      art = mix(art, dim, (1. - fire) * (.35 + .65 * night));
      gl_FragColor = vec4(art * (1. + lamps * fire * .55), opacityAtEdge);
    } else {
      // Isolate the peach sky in the original paintings. Keep the birds,
      // minarets, shoreline, reflected sails and all of the authored crop.
      float high = smoothstep(.46,1.,uv.y);
      float sky = smoothstep(.65,.91,art.r + .27 * high) * smoothstep(.24,.42,art.g + .24 * high)
                * smoothstep(.29,.49,uv.y);
      vec2 q = uv * vec2(1.76, 1.);
      vec2 wind = vec2(clockTime * .003, 0.);
      float cloud = texture2D(grainMap, q * vec2(.89,2.9) + wind).r;
      float wisps = texture2D(grainMap, q * vec2(1.6,8.2) + wind * 1.7).r;
      float bank = smoothstep(.35,.8,.71 * cloud + .29 * wisps);
      vec3 air = mix(horizon, zenith, high);
      air += (light - .56) * mix(.21,.024,night);
      air = mix(air, silver, bank * (.43 - .36 * night));
      air *= 1. - rainfall * (.28 + .58 * bank);

      // Keep the disk circular in portrait and at ultrawide aspect ratios.
      vec2 p = (screenUV - vec2(sunX, .846 - .16 * dawn)) * vec2(aspect,1.);
      p /= min(1.,aspect * 1.38);
      if (night > .5) {
        vec3 stars = texture2D(grainMap, q * 2.).rgb;
        air += stars.b * (.78 - .63 * bank) * (.8 + .2 * sin(clockTime * 1.4 + stars.g * 37.));
        air += moon(p / .057) * (1. - bank * .13);
      } else if (dawn > .5) {
        float r = length(p);
        air += vec3(1.,.63,.24) * (.95 * exp(-7. * r) + .8 * (1. - smoothstep(.049,.054,r)));
      }

      vec3 city = mix(art, vec3(light) * vec3(.82,.94,1.15), .26 + .31 * rainfall);
      city *= mix(vec3(.9,.94,1.),vec3(.2,.25,.34),rainfall);
      city += dawn * art * vec3(.26,.04,.01);
      city = mix(city, vec3(.006,.013,.045) + light * vec3(.085,.15,.29),night);
      city += snowfall * (.09 + .25 * light) * vec3(.81,.91,1.);
      float windows = smoothstep(.49,.9,art.r) * smoothstep(.075,.38,art.g)
                    * (1. - smoothstep(.17,.4,art.b)) * (1. - high);
      float shore = exp(-abs(uv.y - .51) * 12.);
      vec3 lights = texture2D(grainMap, q * vec2(2.6,1.45)).rgb;
      windows += shore * smoothstep(.74,.99,lights.g) * smoothstep(.055,.23,art.r);
      city += lamps * vec3(1.2,.52,.115) * windows;
      float water = smoothstep(.005,.075,art.g - art.r);
      float glint = max(0.,1. - abs(p.x + (wisps - .5) * .1) * 8.);
      city += water * glint * (.04 + .68 * lights.g) *
              (night * vec3(.45,.7,1.) + dawn * vec3(1.,.5,.19));
      vec3 result = mix(city, max(air,vec3(0.)), sky);
      float low = 1. - smoothstep(.025,.43,abs(uv.y - .48 + .115 * (cloud - .5)));
      float mist = (.05 + .13 * rainfall + .13 * snowfall) * low;
      mist += fogBank * (.19 + .6 * low + .16 * (wisps - .5));
      gl_FragColor = vec4(mix(result,haze,clamp(mist,0.,.94)),opacityAtEdge);
    }
    #include <colorspace_fragment>
  }
`;

// The menu has its own perspective painting in front of the course. Use
// its original four-component vertex colours for the fade into the floor.
function createSky(scene, uniforms) {
  const panel = scene.children.find(
    (o) =>
      o.isMesh &&
      o.renderOrder === -1 &&
      o.material.isMeshBasicMaterial &&
      o.geometry.attributes.color?.itemSize === 4,
  );
  const original = panel?.material;
  function material(menu) {
    return new T.ShaderMaterial({
      uniforms: menu ? { ...uniforms, aspect: { value: 1 } } : uniforms,
      vertexColors: menu,
      transparent: menu,
      depthWrite: menu,
      vertexShader: `
        varying vec2 screenUV;
        varying float opacityAtEdge;
        void main() {
          screenUV = uv;
          #ifdef USE_COLOR_ALPHA
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
            opacityAtEdge = color.a;
          #else
            gl_Position = vec4(position.xy,1.,1.);
            opacityAtEdge = 1.;
          #endif
        }`,
      fragmentShader: atmosphere,
    });
  }
  const foreground = material(true);
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), material(false));
  sky.name = 'BosphorusSky';
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  scene.add(sky);
  return (map, camera) => {
    sky.visible = !!map;
    if (panel) panel.material = map && panel.visible ? foreground : original;
    if (!map) return;
    uniforms.panorama.value = map;
    uniforms.crop.value.set(map.repeat.x, map.repeat.y, map.offset.x, map.offset.y);
    uniforms.aspect.value = camera.aspect;
    if (panel?.visible) foreground.uniforms.aspect.value = panel.scale.x / panel.scale.y;
    scene.background = scene.fog.color;
  };
}

// Keep the original UVs, relief channels, lighting and fog. Only the
// stationary batches of the course get these material variants.
const finish = /* glsl */ `
  float wxLuma = dot(diffuseColor.rgb,vec3(.3,.59,.11));
  vec2 track = wxPosition.xz;
  float up = smoothstep(.36,.94,wxPosition.w);
  float exposure = 1. - sheltered;
  if (bazaar > .5 && hall < .5) {
    exposure = smoothstep(.0,1.2,wxDepth - entrance);
    if (wxDepth > entrance + 2. && wxDepth < entrance + 10. && wxPosition.y < 3.5)
      exposure *= 1. - smoothstep(2.4,2.9,abs(track.x));
  }
  vec3 amber = vec3(1.,.39,.074);

  #ifdef WX_SEA
    vec2 wash = texture2D(grainMap,track * vec2(.14,.72) + clockTime * .019).rg;
    vec3 waterView = normalize(vViewPosition);
    float path = 1. - smoothstep(.0,.24,abs(waterView.x + .23 + .145 * (wash.r - .5)));
    vec3 shimmer = night * vec3(.35,.64,1.) + dawn * amber;
    totalEmissiveRadiance += path * shimmer * smoothstep(.27,.93,wash.g * .49 + wash.r * .51);
    roughnessFactor = .32 + .14 * rainfall;
  #else
    // The original glass colours survive merging in the painted batches.
    #ifdef USE_COLOR
      vec3 glass = vColor.rgb;
      float warm = step(.98,glass.r) * step(.105,glass.g) * step(.048,glass.b)
                 * (1. - step(.26,glass.b));
      float turquoise = step(.95,glass.g) * step(.76,glass.b) * (1. - step(.2,glass.r));
      totalEmissiveRadiance += lamps * (warm * vec3(1.7,.83,.19) +
        turquoise * vec3(.08,1.,1.2)) * (.77 + .45 * wxLuma);
    #endif
    #ifdef WX_ATLAS
      // Lattice and stained glass panels 15 and 7 of the Iznik sheet.
      if (vMapUv.x > .75 && fract(vMapUv.y * 2.) < .5) {
        float pane = smoothstep(.22,.72,diffuseColor.r) * smoothstep(.08,.36,diffuseColor.g);
        totalEmissiveRadiance += lamps * pane * amber * 1.28;
      }
    #endif

    // Finite pools under each pair of lamps. Work in segment space,
    // including the previous and following lamps at the joints.
    vec3 bulb = vec3(4.08,2.86,-.93);
    if (sheltered > .5) bulb = vec3(3.44,3.64,-.25);
    vec3 delta = vec3(abs(track.x),wxPosition.y,track.y) - bulb;
    float spacing = 12. - 6. * sheltered;
    delta.z -= spacing * floor(delta.z / spacing + .5);
    float pool = max(0.,1. - dot(delta,delta) * .048);
    totalEmissiveRadiance += lamps * pool * pool * (.067 + diffuseColor.rgb * 1.25)
                             * mix(amber,vec3(.1,.72,1.),cistern);
    if (snowfall * exposure * up > .001) {
      vec2 grit = texture2D(grainMap,track * .25).rg;
      float crust = texture2D(grainMap,track * 1.5).r;
      float cover = .58 * grit.r + .24 * crust + .18 * grit.g;
      #ifdef WX_DECK
        // Keep a trampled path through the centre and the gaps readable.
        float drift = smoothstep(2.67,3.84,abs(track.x));
        cover += drift * .51 - .16;
      #else
        cover += .24 + .14 * smoothstep(.04,.6,wxLuma);
      #endif
      float frost = up * exposure * smoothstep(.42,.78,cover);
      vec3 ice = mix(vec3(.44,.62,.8),vec3(.88,.94,1.),.36 * crust + .64 * grit.r);
      diffuseColor.rgb = mix(diffuseColor.rgb,ice,frost * .88);
      totalEmissiveRadiance *= 1. - frost * .85;
      roughnessFactor = mix(roughnessFactor,.92,frost);
    }
    #ifdef WX_DECK
      if (rainfall * exposure * up > .01) {
        vec2 grain = texture2D(grainMap,track * .25).rg;
        float puddle = smoothstep(.32,.69,grain.r + .17 * wxLuma);
        // Drops scatter rings at independent phases in each paving cell.
        vec2 cell = track * 2.;
        vec2 seed = texture2D(grainMap,(floor(cell) + .5) / 128.).rg;
        float age = fract(clockTime * 1.84 + seed.g * 24.);
        vec2 radial = fract(cell) - .25 - .5 * seed;
        float ring = (1. - smoothstep(.0,.046,abs(length(radial) - .25 * age))) * (1. - age);
        float ripple = (grain.g - .5) * .048 + ring * .08;
        vec3 ray = reflect(-normalize(vViewPosition),normal);
        vec2 reproject = vec2(.5 + ray.x * .48, clamp(.49 + ray.y * .52,.46,.97));
        vec3 view = texture2D(panorama,reproject + ripple * vec2(.24,1.)).rgb;
        vec3 reflection = vec3(.38,.58,.81) * dot(view,vec3(.32,.55,.13));
        float fresnel = 1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        // Intersect the mirrored eye ray with the height of the lamp glass.
        vec2 hit = track + (track - wxEye.xz) * bulb.y / max(.8,wxEye.y);
        hit.x = abs(hit.x) + ripple * 14.;
        vec2 streak = hit - bulb.xz;
        streak.y -= 12. * floor(streak.y / 12. + .5);
        streak *= vec2(1.7,.37);
        float glint = 1. / (1. + dot(streak,streak) * 2.);
        diffuseColor.rgb *= mix(1.,.65 - .24 * puddle,exposure);
        roughnessFactor = mix(roughnessFactor,.48 - .3 * puddle,exposure);
        totalEmissiveRadiance *= 1. - .66 * exposure;
        totalEmissiveRadiance += exposure * (.21 + .79 * puddle) *
          (reflection * (.15 + .56 * fresnel) + amber * glint * 1.16 + ring * vec3(.12,.17,.22));
      }
    #endif
  #endif
`;

function surfaceMaterial(original, role, uniforms) {
  const mat = original.clone();
  mat.defines = { ...mat.defines, [role]: 1 };
  if (original.userData.atlas && original.map.image?.width === original.map.image?.height)
    mat.defines.WX_ATLAS = 1;
  mat.customProgramCacheKey = () => 'weather-' + role + original.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const varyings = `
      varying vec4 wxPosition;
      varying float wxDepth;
      #ifdef WX_DECK
        varying vec3 wxEye;
      #endif
    `;
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      wxPosition = vec4(position,normal.y);
      wxDepth = (modelMatrix * vec4(position,1.)).z;
      #ifdef WX_DECK
        wxEye = position - mvPosition.xyz * mat3(modelViewMatrix);
      #endif
    `,
      );
    shader.fragmentShader =
      varyings +
      `
      uniform sampler2D grainMap, panorama;
      uniform float clockTime, lamps, night, dawn, rainfall, snowfall, sheltered, cistern;
      uniform float entrance, bazaar, hall;
    ` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' + finish,
      );
  };
  return mat;
}

function createSurfaces(scene, sea, uniforms) {
  const variants = new WeakMap(),
    batches = new WeakMap(),
    active = new Set();
  const water = sea.material;
  const litWater = surfaceMaterial(water, 'WX_SEA', uniforms);
  function collect(root) {
    const parts = [];
    // Actors use the same materials as the buildings. Stay inside the
    // static groups of this tile, leaving people, hazards and pickups alone.
    for (const group of root.children) {
      if (
        !group.isGroup ||
        (group.name && !['Deck', 'BrokenDeck', 'Landmark', 'Crane'].includes(group.name))
      )
        continue;
      const role = group.name.endsWith('Deck') ? 'WX_DECK' : 'WX_WALL';
      group.traverse((o) => {
        const mat = o.material;
        if (!o.isMesh || !mat.isMeshStandardMaterial || !mat.map || mat.transparent) return;
        if (!variants.has(mat)) variants.set(mat, {});
        const byRole = variants.get(mat);
        byRole[role] ??= surfaceMaterial(mat, role, uniforms);
        parts.push({ mesh: o, original: mat, weather: byRole[role] });
      });
    }
    return parts;
  }
  return (enabled) => {
    sea.material = enabled ? litWater : water;
    for (const tile of active) {
      if (enabled && tile.parent === scene && tile.visible) continue;
      for (const part of batches.get(tile)) part.mesh.material = part.original;
      active.delete(tile);
    }
    if (!enabled) return;
    for (const tile of scene.children) {
      if (!tile.isGroup || tile.matrixAutoUpdate || !tile.visible || active.has(tile)) continue;
      if (!batches.has(tile)) {
        if (!tile.children.some((child) => child.name === 'Deck' || child.name === 'BrokenDeck'))
          continue;
        batches.set(tile, collect(tile));
      }
      for (const part of batches.get(tile)) part.mesh.material = part.weather;
      active.add(tile);
    }
  };
}

// A wrapped world-space volume. Turning the camera rotates the same flakes
// around the runner. No per-drop JS updates or buffer uploads during play.
function precipitation(scene, uniforms) {
  const rng = randomStream(1923);
  const count = 1760,
    seeds = Float32Array.from({ length: count * 4 }, rng);
  const geometry = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1);
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('uv', quad.attributes.uv);
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float clockTime, snowfall, entrance, bazaar, menu;
      uniform vec4 origin;
      varying vec2 pointUV;
      varying float opacity;
      void main() {
        float t = clockTime;
        float speed = mix(14. + 6. * seed.w, .83 + .85 * seed.w, snowfall);
        float h = mod(seed.y * 12. - t * speed, 12.);
        vec2 drift = vec2(t * mix(2.25,.51,snowfall), t * .36);
        float flutter = sin(2.34 * t + seed.y * 71.);
        drift.x += snowfall * .38 * flutter;
        vec2 relative = mod(seed.xz * 36. + drift - origin.xy + 18.,36.) - 18.;
        vec2 local = mat2(origin.z,-origin.w,origin.w,origin.z) * relative;
        vec4 view = viewMatrix * vec4(local.x,h,local.y,1.);
        float depth = -view.z;
        opacity = smoothstep(1.5,3.5,depth) * (1. - smoothstep(13.,18.,length(relative)));
        opacity *= smoothstep(.0,.38,h) * (.52 + seed.w * .48);
        if (bazaar > .5) {
          // At the first vault stop at the threshold, including while the
          // camera is still outside. Stay clear of the two canvas awnings.
          opacity *= smoothstep(.12,.9,local.y - entrance);
          if (local.y < entrance + 9.8 && local.y > entrance + 2.2 && abs(local.x) > 2.61)
            opacity = 0.;
        }
        opacity *= 1. - .46 * menu;
        float diameter = (.026 + .065 * seed.w) * (1. + .32 * flutter);
        vec2 scale = mix(vec2(.009 + depth * .0013,.22 + seed.w * .28), vec2(diameter),snowfall);
        vec2 offset = position.xy * scale;
        offset.x -= offset.y * .13 * (1. - snowfall);
        view.xy += offset;
        pointUV = uv * 2. - 1.;
        gl_Position = opacity > .001 ? projectionMatrix * view : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float snowfall;
      varying vec2 pointUV;
      varying float opacity;
      void main() {
        float r = length(pointUV);
        float shape = 1. - smoothstep(.14,1.,r);
        vec3 tint = mix(vec3(.63,.84,1.),vec3(.94,.98,1.),snowfall);
        if (snowfall > .5) {
          // Six feathered branches and a brighter ice crystal at the core.
          vec2 p = abs(pointUV);
          float branch = min(p.x,abs(p.x * .5 - p.y * .866));
          shape += .36 * (1. - smoothstep(.025,.17,branch)) * (1. - smoothstep(.6,1.,r));
        } else {
          shape *= .17 + .46 * (1. - pointUV.y) * .5;
        }
        gl_FragColor = vec4(tint,min(.94,shape * opacity));
        #include <colorspace_fragment>
      }`,
  });
  const drops = new T.Mesh(geometry, material);
  drops.name = 'Precipitation';
  drops.renderOrder = 3;
  drops.frustumCulled = false;
  scene.add(drops);
  return (sim, camera, home, enabled) => {
    drops.visible = enabled;
    if (!enabled) return;
    const p = sim.route.sample(sim.distance);
    uniforms.origin.value.set(p.x % 36, p.z % 36, Math.cos(p.yaw), Math.sin(p.yaw));
    uniforms.entrance.value = sim.distance - TILE;
    uniforms.menu.value = home;
    geometry.instanceCount = camera.aspect < 0.85 ? 1152 : count;
  };
}

function lighting(light, [color, intensity, x, y, z]) {
  light.color.setHex(color);
  light.intensity = intensity;
  light.position.set(x, y, z);
}

export function createWeather(scene, { hemi, key, rim, sea }) {
  const fog = scene.fog;
  const base = {
    hemi: hemi.color.clone(),
    ground: hemi.groundColor.clone(),
    key: [key.color.getHex(), key.intensity, ...key.position.toArray()],
    rim: [rim.color.getHex(), rim.intensity, ...rim.position.toArray()],
    fog: fog.color.clone(),
    density: fog.density,
    intensity: hemi.intensity,
  };
  const districtFog = new T.Color();
  let sky,
    surfaces,
    drops,
    u,
    active = false;
  function init() {
    u = {
      grainMap: { value: weatherMap() },
      panorama: { value: null },
      origin: { value: new T.Vector4() },
      crop: { value: new T.Vector4() },
      zenith: { value: new T.Color() },
      horizon: { value: new T.Color() },
      silver: { value: new T.Color() },
      haze: { value: fog.color },
    };
    for (const name of [
      'clockTime',
      'aspect',
      'sunX',
      'lamps',
      'night',
      'dawn',
      'fogBank',
      'rainfall',
      'snowfall',
      'hall',
      'sheltered',
      'cistern',
      'entrance',
      'bazaar',
      'menu',
    ])
      u[name] = { value: 0 };
    sky = createSky(scene, u);
    surfaces = createSurfaces(scene, sea, u);
    drops = precipitation(scene, u);
  }

  return (sim, camera, dt, time, home, weather) => {
    const style = Object.hasOwn(skies, weather) && skies[weather];
    if (!style && !active) return;

    const zone = district(sim, sim.distance);
    const cistern = zone === 4,
      market = zone === 0;
    const limit = 1.3 / Math.max(1, sim.speed);
    if (!active) {
      if (!u) init();
      // The first frame has already received the world's normal lerp.
      base.fog.copy(fog.color);
      base.density = fog.density;
      base.intensity = hemi.intensity;
      active = true;
    } else {
      // Continue that same unmodified sunset underneath the weather. Never
      // feed a weather-tinted frame into the next interpolation.
      const f = 1 - Math.exp(-2 * dt);
      base.fog.lerp(districtFog.setHex(districts[zone].fog), f);
      base.density += (Math.min(cistern ? 0.046 : 0.026, limit) - base.density) * f;
      base.intensity += ((cistern ? 1.02 : 1.63) - base.intensity) * f;
    }

    if (!style) {
      active = false;
      sky(null);
      surfaces(false);
      drops(sim, camera, home, false);
      hemi.color.copy(base.hemi);
      hemi.groundColor.copy(base.ground);
      hemi.intensity = base.intensity;
      lighting(key, base.key);
      lighting(rim, base.rim);
      fog.color.copy(base.fog);
      fog.density = base.density;
      return;
    }

    const sheltered = cistern || market;
    const inside = cistern || (market && (home > 0 || sim.distance > TILE + camera.position.z));
    const [top, bottom, power] = style.hemi;
    hemi.color.setHex(top);
    hemi.groundColor.setHex(bottom);
    hemi.intensity = power * (cistern ? 0.67 : 1);
    lighting(key, style.key);
    lighting(rim, style.rim);
    if (sheltered) {
      hemi.color.lerp(base.hemi, 0.26);
      key.color.lerp(districtFog.setHex(cistern ? 0x83dfed : 0xffbc73), 0.29);
    }
    fog.color.setHex(style.haze);
    if (cistern) fog.color.lerp(districtFog.setHex(districts[zone].fog), 0.88);
    else if (market) fog.color.lerp(districtFog.setHex(0x9c6359), 0.24);
    fog.density = Math.min(
      cistern ? 0.046 : market ? Math.min(0.032, style.density) : style.density,
      limit,
    );

    u.clockTime.value = time;
    u.zenith.value.setHex(style.sky[0]);
    u.horizon.value.setHex(style.sky[1]);
    u.silver.value.setHex(style.sky[2]);
    u.lamps.value = style.lamps;
    u.night.value = +(weather === 'night');
    u.dawn.value = +(weather === 'dawn');
    u.fogBank.value = +(weather === 'fog');
    u.rainfall.value = +(weather === 'rain');
    u.snowfall.value = +(weather === 'snow');
    u.sheltered.value = +sheltered;
    u.cistern.value = +cistern;
    u.bazaar.value = +market;
    u.hall.value = +inside;
    // Follow the horizontal pan used by artwork.skyline during a bend.
    const pan = home ? 0 : 0.12 * Math.sin(sea.rotation.y - camera.rotation.y);
    const width = scene.background?.repeat?.x || 1;
    u.sunX.value = 0.68 - T.MathUtils.clamp(pan / width, -0.18, 0.36);
    sky(scene.background?.isTexture ? scene.background : null, camera);
    surfaces(style.lamps > 0);
    drops(sim, camera, home, !inside && (weather === 'rain' || weather === 'snow'));
  };
}
