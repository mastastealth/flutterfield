// Runtime decoder for Blender-authored critter meshes.
// Geometry is authored in tools/blender/build_critters.py, packed by
// tools/build-models.mjs, and decoded synchronously here so the game keeps
// its existing sync world setup and geometry caches.
import * as THREE from 'three';
import { MODEL_DATA } from './models.generated.js';

function decodeBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeU16(b64) {
  const u8 = decodeBytes(b64);
  return new Uint16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1);
}

function decodeI16(b64) {
  const u8 = decodeBytes(b64);
  return new Int16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1);
}

const _geometryCache = new Map();

/**
 * Decode one Blender model into a BufferGeometry with smooth/hard normals.
 * Directly coloured meshes receive a `color` attribute; tag-driven bodies
 * keep their per-vertex tag list on `geometry.userData.tags` for species tinting.
 */
export function getBlenderGeometry(name) {
  if (_geometryCache.has(name)) return _geometryCache.get(name);
  const m = MODEL_DATA[name];
  if (!m) throw new Error(`Unknown Blender model: ${name}`);

  const count = m.v;
  const q = decodeI16(m.p);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < pos.length; i += 1) pos[i] = q[i] / m.ps;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(decodeU16(m.i), 1));

  if (m.uv) {
    const quv = decodeU16(m.uv);
    const uv = new Float32Array(count * 2);
    for (let i = 0; i < uv.length; i += 1) uv[i] = quv[i] / 65535;
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  if (m.c) {
    const qc = decodeBytes(m.c);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < col.length; i += 1) col[i] = qc[i] / 255;
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }

  if (m.t) geo.userData.tags = decodeBytes(m.t);

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  _geometryCache.set(name, geo);
  return geo;
}

/**
 * Clone a tag-driven body geometry and bake species palette colours onto it.
 * `palette` is an array of THREE.Color-compatible values indexed by region tag.
 */
export function getTaggedGeometry(name, palette) {
  const base = getBlenderGeometry(name);
  const g = base.clone();
  const tags = base.userData.tags;
  if (!tags) return g;
  const count = base.attributes.position.count;
  const arr = new Float32Array(count * 3);
  const cache = palette.map((c) => (c && c.isColor ? c : new THREE.Color(c || '#5a4634')));
  for (let i = 0; i < count; i += 1) {
    const c = cache[tags[i]] || cache[0];
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
