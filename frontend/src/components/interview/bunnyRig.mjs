import * as T from 'three';
import {
  mergeGeometries
} from 'three/addons/utils/BufferGeometryUtils.js';

export const shapes = ['mouthOpen', 'viseme_E', 'viseme_O', 'viseme_M', 'mouthSmile', 'eyeBlinkLeft', 'eyeBlinkRight', 'browRaise', 'browFocus'];
const fur = '#f8eee3',
  pink = '#e49c9c',
  cloth = '#25242a',
  ink = '#19151a';

export function buildBunny() {
  const bones = [],
    joints = {},
    origins = {},
    pieces = [],
    deformations = [];

  function joint(name, parent, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    origins[name] = new T.Vector3(x, y, z);
    b.position.copy(origins[name]);
    if (parent) {
      joints[parent].add(b);
      b.position.sub(origins[parent]);
    }
    joints[name] = b;
    bones.push(b);
  }
  joint('Root', null, 0, 0, 0);
  joint('Chest', 'Root', 0, .1, 0);
  joint('Neck', 'Chest', 0, .8, 0);
  joint('Head', 'Neck', 0, 1, 0);
  joint('Jaw', 'Head', 0, 1, .25);

  function part(bone, color, center, scale, tilt = 0, kind = 'oval', detail = 16, face = '') {
    const g = kind === 'stitch' ? new T.PlaneGeometry(1,1) : kind === 'ring' ? new T.TorusGeometry(1, .065, 8, 32) : new T.SphereGeometry(1, detail, 12);
    if (bone.startsWith('Ear') || face === 'lip') {
      const position = g.attributes.position;
      for (let i=0;i<position.count;i++) {
        const x=position.getX(i), y=position.getY(i);
        if(face==='lip')position.setY(i,y*.78+x*x*.54);
        else position.setX(i,x*(1-.22*y*y+.09*y));
      }
    }
    g.scale(...scale).rotateZ(tilt).translate(...center);
    // Reserve three atlas regions for fur, woven cotton and smooth details.
    const uv = g.attributes.uv;
    const region = color === fur ? 0 : (color === cloth || color === '#353139' || color === '#302d32') ? 1 : 2;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (region + .015 + uv.getX(i) * .97) / 3);
    const pos = g.attributes.position,
      colors = [],
      ids = [],
      weights = [];
    const base = new T.Color(color);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const shade = .94 + .06 * Math.sin(y * 38 + x * 24) * Math.cos(z * 32);
      colors.push(base.r * shade, base.g * shade, base.b * shade);
      const tip = bone.replace('_Base', '_Tip');
      const w = tip !== bone ? T.MathUtils.smoothstep(y, 2.22, 2.62) : 0;
      ids.push(bones.indexOf(joints[bone]), bones.indexOf(joints[tip]), 0, 0);
      weights.push(1 - w, w, 0, 0);
      deformations.push({
        face,
        x: x - center[0],
        y: y - center[1],
        sign: Math.sign(center[0])
      });
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    pieces.push(g);
  }
  part('Chest', cloth, [0, .19, 0], [.7, .66, .44]);
  part('Chest', '#353139', [0, .78, -.04], [.53, .25, .41]);
  part('Head', fur, [0, 1.31, 0], [.61, .57, .47], 0, 'oval', 32);
  // Overlapping tapered locks soften the crown and cheek silhouette.
  for (const [x, y, tilt] of [
      [-.13, 1.83, .75],
      [0, 1.855, .52],
      [.105, 1.82, .33]
    ]) {
    part('Head', fur, [x, y, .105], [.05, .115, .06], tilt);
  }
  part('Jaw', fur, [0, 1, .27], [.32, .22, .24], 0, 'oval', 20, 'chin');
  part('Jaw', '#532c31', [0, 1.055, .482], [.19, .105, .038], 0, 'oval', 20, 'lip');
  part('Jaw', '#ce797c', [0, 1.006, .514], [.1, .03, .014], 0, 'oval', 12, 'chin');
  for (const [s, side] of [
      [1, 'L'],
      [-1, 'R']
    ]) {
    const ear = 'Ear' + side,
      eye = 'Eye' + side,
      arm = 'Arm' + side,
      hand = 'Hand' + side;
    joint(ear + '_Base', 'Head', s * .26, 1.69, -.06);
    joint(ear + '_Tip', ear + '_Base', s * .37, 2.36, -.08);
    joint(eye, 'Head', s * .253, 1.42, .42);
    joint('Shoulder' + side, 'Chest', s * .52, .58, 0);
    joint(arm, 'Shoulder' + side, s * .62, .34, .06);
    joint(hand, arm, s * .69, .12, .24);
    part(ear + '_Base', fur, [s * .355, 2.23, -.08], [.178, .59, .123], -s * .17);
    part(ear + '_Base', pink, [s * .359, 2.25, .004], [.123, .492, .058], -s * .17);
    part('Shoulder' + side, cloth, [s * .596, .39, 0], [.23, .35, .25], s * .24);
    part(arm, '#302d32', [s * .672, .20, .20], [.205, .275, .24], s * .13);
    part(hand, fur, [s * .652, .22, .39], [.157, .163, .178]);
    for (let i = -1; i <= 1; i++) part(hand, fur, [s * .652 + i * .078, .212, .52], [.055, .092, .07]);
    part('Head', fur, [s * .265, 1.14, .31], [.31, .206, .177], s * .17);
    part('Head', '#fff6ec', [s * .039, 1.1, .528], [.038, .071, .033]);
    part('Head', '#fff3e5', [s * .118, 1.184, .463], [.165, .116, .113], s * .12, 'oval', 20, 'muzzle');
    part(eye, '#fff8e9', [s * .253, 1.418, .396], [.145, .153, .076], 0, 'oval', 16, 'eye' + side);
    part(eye, '#784828', [s * .247, 1.42, .45], [.098, .112, .049], 0, 'oval', 16, 'eye' + side);
    part(eye, ink, [s * .247, 1.419, .479], [.066, .082, .03], 0, 'oval', 16, 'eye' + side);
    part(eye, '#ffffff', [s * .247 - .029, 1.465, .506], [.025, .029, .012], 0, 'oval', 12, 'eye' + side);
    part('Head', '#594a43', [s * .254, 1.634, .34], [.128, .031, .043], -s * .14, 'oval', 16, 'brow');
    for (let i = 0; i < 3; i++) {
      part('Head', fur, [s * (.505 + i * .015), 1.135 + i * .05, .125], [.125, .049, .094], s * (.02 + i * .18));
      part('Head', '#c4b5a6', [s * .382, 1.172 + i * .025, .46], [.172, .004, .006], s * (i - 1) * .14);
    }
    part('Head', '#4b3835', [s * .251, 1.561, .434], [.102, .013, .021], -s * .09);
    part('Head', ink, [s * .25, 1.423, .496], [.222, .215, .24], 0, 'ring');
    part('Chest', '#37333a', [s * .245, .70, .24], [.31, .103, .104], s * .38);
    part('Chest', '#aaa29b', [s * .19, .52, .375], [.014, .185, .014], s * .09);
    part('Chest', '#eeeeeb', [s * .073, .25, .438], [.029, .061, .012], -s * .45);
  }
  part('Head', ink, [0, 1.443, .505], [.05, .018, .018]);
  part('Head', '#ca8d83', [0, 1.265, .548], [.084, .055, .052]);
  part('Chest', '#f1ede5', [0, .29, .449], [.057, .115, .014], -.31);
  part('Chest', cloth, [.013, .32, .463], [.022, .022, .009]);
  // Knit wordmark directly into the chest surface. Each run shares the body material.
  const letters={T:[7,2,2,2,2],r:[0,0,6,4,4],a:[0,6,1,7,7],c:[0,0,7,4,7],
    k:[4,5,6,6,5],A:[2,5,7,5,5],s:[0,7,4,3,7],p:[0,6,5,6,4]};
  [...'TrackAsap'].forEach((letter,column)=>{
    letters[letter].forEach((bits,row)=>{
      for(let bit=0;bit<3;bit++){
        if(!(bits & (4>>bit)))continue;
        const x=(column*4+bit-15)*.0095, y=.135-row*.0105;
        const z=.44*Math.sqrt(1-(x/.7)**2-((y-.19)/.66)**2)+.001;
        part('Chest','#e8e3dc',[x,y,z],[.0097,.0107,1],0,'stitch');
      }
    });
  });
  const geometry = mergeGeometries(pieces);
  pieces.forEach(g => g.dispose());
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = shapes.map(name => {
    const values = [];
    for (const {
        face,
        x,
        y,
        sign
      }
      of deformations) {
      let dx = 0,
        dy = 0;
      if (face === 'chin' || face === 'lip') {
        if (name === 'mouthOpen') dy = face === 'lip' ? y * .48 - .031 : -.07;
        if (name === 'viseme_O') {
          dx = -x * .38;
          dy = y * .42;
        }
        if (name === 'viseme_E') {
          dx = x * .25;
          dy = -y * .25;
        }
        if (name === 'viseme_M') dy = face === 'lip' ? -y * .85 + .045 : .054;
        if (name === 'mouthSmile') dy = Math.abs(x) * .26;
      }
      if (face === 'muzzle' && name === 'mouthSmile') {
        dy = .023;
        dx = sign * .016;
      }
      if ((face === 'eyeL' && name === 'eyeBlinkLeft') || (face === 'eyeR' && name === 'eyeBlinkRight')) dy = -y * .98;
      if (face === 'brow') dy = name === 'browRaise' ? .046 : name === 'browFocus' ? -.027 + x * sign * .25 : 0;
      values.push(dx, dy, 0);
    }
    const attr = new T.Float32BufferAttribute(values, 3);
    attr.name = name;
    return attr;
  });
  const mesh = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: .71
  }));
  mesh.name = 'Bunny';
  mesh.add(joints.Root);
  mesh.bind(new T.Skeleton(bones));
  return mesh;
}