import * as T from 'three';

// Local Y is height above the deck even after a piece turns or climbs.
// The key represents the light inside a hall, below its roof. Prevent
// the baked canopy and distant skyline from blacking out that light.
const lowScenery = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
lowScenery.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying float deckHeight;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n deckHeight=position.y;',
    );
  shader.fragmentShader =
    'varying float deckHeight;\n' +
    shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n if(deckHeight>3.75)discard;',
    );
};

export function lightActor(root) {
  root.traverse((m) => {
    if (!m.isMesh || m.material.transparent || m.material.isMeshBasicMaterial) return;
    m.castShadow = m.receiveShadow = true;
  });
}
// The painted floor has its own emissive fill. Attenuate that fill and
// bounced light in shade, reusing Three's filtered sample from the key.
const floors = new WeakMap();
export function floorMaterial(original) {
  if (floors.has(original)) return floors.get(original);
  const mat = original.clone();
  mat.customProgramCacheKey = () => 'floor-shade-' + original.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer);
    const lighting = T.ShaderChunk.lights_fragment_begin.replace(
      /directLight\.color \*= (.*getShadow\( directionalShadowMap.*);/,
      'runnerShade = $1; directLight.color *= runnerShade;',
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_fragment_begin>', 'float runnerShade = 1.;\n' + lighting)
      .replace(
        '#include <opaque_fragment>',
        `
        float umbra=(1.-runnerShade)*(1.-smoothstep(14.,23.,length(vViewPosition)));
        outgoingLight *= mix(vec3(1.),vec3(.51,.55,.68),umbra);
        #include <opaque_fragment>`,
      );
  };
  floors.set(original, mat);
  return mat;
}
export function lightTile(root) {
  for (const part of root.children) {
    const floor = ['Pavement', 'Deck', 'BrokenDeck'].includes(part.name);
    part.traverse((m) => {
      if (!m.isMesh || m.material.isMeshBasicMaterial) return;
      m.receiveShadow = true;
      if (floor && m.material.isMeshStandardMaterial) m.material = floorMaterial(m.material);
      if (floor || m.material.transparent || part.name === 'Landmark') return;
      m.castShadow = true;
      if (!part.name) m.customDepthMaterial = lowScenery;
    });
  }
  return root;
}

export function followSun(scene, key) {
  const { shadow } = key;
  scene.add(key.target);
  key.castShadow = true;
  shadow.mapSize.set(1536, 1536);
  Object.assign(shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 74 });
  shadow.camera.updateProjectionMatrix();
  shadow.bias = -0.00019;
  shadow.normalBias = 0.026;
  const base = key.position.clone(),
    axis = new T.Vector3(0, 1, 0);
  return (yaw, indoors, weather, localLights) => {
    // Weather owns colour and direction. Always start from an absolute
    // direction, never from the last frame's camera-relative position.
    key.position.copy(base);
    localLights();
    if (indoors) key.position.y = Math.max(8.5, key.position.y);
    key.position.applyAxisAngle(axis, yaw).setLength(36);
    key.target.position.set(0, 0, -8);
    key.position.add(key.target.position);
    shadow.intensity = ['rain', 'snow', 'fog'].includes(weather) ? 0.78 : 1;
  };
}
