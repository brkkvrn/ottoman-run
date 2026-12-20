import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

// The standalone game bundles gzip streams. Tools can still import plain GLB files.
export function loadModel(bytes) {
  const data = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
  return new GLTFLoader().parseAsync(data.buffer, '');
}
