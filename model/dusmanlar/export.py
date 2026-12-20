# Adapted from model/eskiya/build.py. Keep float positions for rig binding.
import json
import struct

import numpy as np


def glb(name, P, N, UV, F, jpg, extras=None):
    idx = F.astype(np.uint16 if len(P) < 65536 else np.uint32).ravel()
    chunks = [P.tobytes(), N.tobytes(), np.rint(UV * 65535).astype('<u2').tobytes(), idx.tobytes(), jpg.tobytes()]
    views, buf = [], b''
    for c in chunks:
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(c)})
        buf += c + b'\0' * (-len(c) % 4)
    views[0]['target'] = views[1]['target'] = views[2]['target'] = 34962
    views[3]['target'] = 34963
    doc = {
        'asset': {'version': '2.0', 'generator': 'ottoman-run dusmanlar/build.py'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': [{'name': name, 'mesh': 0}],
        'meshes': [{'name': name, 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
        'materials': [{'name': 'Costume', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.9}}],
        'textures': [{'source': 0, 'sampler': 0}],
        'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
        'images': [{'bufferView': 4, 'mimeType': 'image/jpeg'}],
        'accessors': [
            {'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
            {'bufferView': 1, 'componentType': 5126, 'count': len(N), 'type': 'VEC3'},
            {'bufferView': 2, 'componentType': 5123, 'normalized': True, 'count': len(UV), 'type': 'VEC2'},
            {'bufferView': 3, 'componentType': 5123 if idx.dtype == np.uint16 else 5125, 'count': len(idx), 'type': 'SCALAR'},
        ],
        'bufferViews': views,
        'buffers': [{'byteLength': len(buf)}],
    }
    if extras:
        doc['meshes'][0]['primitives'][0]['extras'] = extras
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    body = struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + buf
    return struct.pack('<4sII', b'glTF', 2, 12 + len(body)) + body
