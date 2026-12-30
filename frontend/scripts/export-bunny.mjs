import {
  deflateSync,
  crc32
} from 'node:zlib';
import {
  AnimationClip,
  QuaternionKeyframeTrack,
  Quaternion,
  Vector3
} from 'three';
import fs from 'node:fs/promises';
import {
  GLTFExporter
} from 'three/addons/exporters/GLTFExporter.js';
import {
  MeshoptEncoder
} from 'meshoptimizer/encoder';
import {
  buildBunny
} from '../src/components/interview/bunnyRig.mjs';

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const mesh = buildBunny();

function pose(clip, bone, axis, angle, period) {
  const values = [0, angle, 0].flatMap(r => new Quaternion().setFromAxisAngle(new Vector3(...axis), r).toArray());
  return new AnimationClip(clip, period, [new QuaternionKeyframeTrack(bone + '.quaternion', [0, period / 2, period], values)]);
}
const animations = [pose('idle', 'Chest', [1, 0, 0], .023, 3.8), pose('listening', 'Head', [1, 0, 0], .083, 2.4),
  pose('speaking', 'ShoulderR', [0, 0, 1], .14, 1.8), pose('thinking', 'Head', [0, 0, 1], .14, 3.2),
  pose('reacting', 'EarL_Base', [0, 0, 1], .15, .5)
];
const raw = Buffer.from(await new GLTFExporter().parseAsync(mesh, {
  binary: true,
  animations
}));
const jsonEnd = 20 + raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, jsonEnd));
const bin = raw.subarray(jsonEnd + 8);
await MeshoptEncoder.ready;
const chunks = [];
let length = 0;
for (const [i, v] of doc.bufferViews.entries()) {
  const a = doc.accessors.find(a => a.bufferView === i);
  const input = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  const stride = a && v.byteLength / a.count;
  let bytes = input;
  if (stride && stride % 4 === 0 && stride <= 256) {
    bytes = MeshoptEncoder.encodeGltfBuffer(input, a.count, stride, 'ATTRIBUTES');
    v.extensions = {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset: length,
        byteLength: bytes.length,
        byteStride: stride,
        count: a.count,
        mode: 'ATTRIBUTES'
      }
    };
    v.buffer = 1;
  } else v.byteOffset = length;
  const padding = (4 - bytes.length % 4) % 4;
  chunks.push(bytes, Buffer.alloc(padding));
  length += bytes.length + padding;
}
// Deterministic tangent-space microrelief atlas. Shared UV regions keep all layers in one draw.
const size = 1024;
const scans = Buffer.alloc(size * (1 + size * 3));
let seed = 245;

function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const fur = x < size / 3,
      woven = x < 2 * size / 3;
    const grain = fur ? Math.sin(x * 1.3 + .65 * Math.sin(y * .09 + x * .17)) * 15 + noise() * 10 - 5 : woven ? Math.sin(x * 1.5) * 12 : 0;
    const cross = fur ? grain * .18 : woven ? Math.cos(y * 1.3) * 12 : 0;
    const i = y * (size * 3 + 1) + 1 + x * 3;
    scans[i] = 128 + grain;
    scans[i + 1] = 128 + cross;
    scans[i + 2] = Math.sqrt(127 ** 2 - grain ** 2 - cross ** 2) + 128;
  }
}

function pngChunk(name, data) {
  const len = Buffer.alloc(4),
    check = Buffer.alloc(4),
    type = Buffer.from(name);
  len.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([len, type, data, check]);
}
doc.images=[];
doc.textures=[];
function embedPng(width,height,scanlines) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),
    pngChunk('IDAT',deflateSync(scanlines)),pngChunk('IEND',Buffer.alloc(0))]);
  const index=doc.images.length;
  doc.images.push({bufferView:doc.bufferViews.length,mimeType:'image/png'});
  doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:png.length});
  doc.textures.push({source:index});
  const pad=(4-png.length%4)%4;chunks.push(png,Buffer.alloc(pad));length+=png.length+pad;
  return index;
}
doc.materials[0].normalTexture={index:embedPng(size,size,scans),scale:.58};
const roughness=Buffer.alloc(1+96*3);
for(let x=0;x<96;x++)roughness[2+x*3]=x<32?218:x<64?242:54;
doc.materials[0].pbrMetallicRoughness.roughnessFactor=1;
doc.materials[0].pbrMetallicRoughness.metallicRoughnessTexture={index:embedPng(96,1,roughness)};
doc.extensionsUsed = [...(doc.extensionsUsed || []), 'EXT_meshopt_compression'];
doc.extensionsRequired = ['EXT_meshopt_compression'];
doc.buffers = [{
  byteLength: length
}, {
  byteLength: bin.length,
  extensions: {
    EXT_meshopt_compression: {
      fallback: true
    }
  }
}];
const json = Buffer.from(JSON.stringify(doc));
const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32);
json.copy(padded);
const header = Buffer.alloc(20),
  chunk = Buffer.alloc(8);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + padded.length + length, 8);
header.writeUInt32LE(padded.length, 12);
header.write('JSON', 16);
chunk.writeUInt32LE(length);
chunk.write('BIN\0', 4);
await fs.writeFile(new URL('../public/models/rabbit.glb', import.meta.url), Buffer.concat([header, padded, chunk, ...chunks]));
console.log({
  triangles: mesh.geometry.index.count / 3,
  bytes: header.readUInt32LE(8),
  bones: mesh.skeleton.bones.length,
  drawCalls: 1,
  shapes: Object.keys(mesh.morphTargetDictionary)
});