import * as THREE from '../../vendor/three/three.module.min.js';
import { FLOOR } from './track.js';
import { COLORS } from './colors.js';

const STEPS = 8; // rings of the tubes for each day
const PIECE = 44; // days in one piece of track
const REACH = 190; // days of track worth building in front of the train
const UP = new THREE.Vector3(0, 1, 0);

/** The way a train sits at a point: ahead, up and to the right, after the year is squeezed. */
export function seat(place, scale, out = {}) {
  const ahead = (out.ahead ??= new THREE.Vector3()).set(place.dx * scale.x, place.dy * scale.y, place.dz * scale.z).normalize();
  const right = (out.right ??= new THREE.Vector3()).crossVectors(ahead, UP).normalize();
  const up = (out.up ??= new THREE.Vector3()).crossVectors(right, ahead);
  const lean = -place.lean * Math.min(1, scale.z);
  const c = Math.cos(lean);
  const s = Math.sin(lean);
  const [rx, ry, rz] = [right.x, right.y, right.z];
  right.set(rx * c + up.x * s, ry * c + up.y * s, rz * c + up.z * s);
  up.set(up.x * c - rx * s, up.y * c - ry * s, up.z * c - rz * s);
  (out.at ??= new THREE.Vector3()).set(place.x * scale.x, place.y * scale.y, place.z * scale.z);
  return out;
}

const whole = { x: 1, y: 1, z: 1 };

function tubes(track, parts, from, to) {
  const rings = (to - from) * STEPS + 1;
  const sides = 6;
  const count = parts.length * rings * sides;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const index = [];
  const s = {};
  let v = 0;
  for (const { right, up, radius } of parts) {
    for (let ring = 0; ring < rings; ring++) {
      seat(track.at(from + ring / STEPS), whole, s);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const [c, n] = [Math.cos(a), Math.sin(a)];
        for (let axis = 0; axis < 3; axis++) {
          const key = 'xyz'[axis];
          const out = s.right[key] * c + s.up[key] * n;
          normal[v * 3 + axis] = out;
          position[v * 3 + axis] = s.at[key] + s.right[key] * right + s.up[key] * up + out * radius;
        }
        if (ring) {
          const next = k === sides - 1 ? v - sides + 1 : v + 1;
          index.push(v - sides, next - sides, v, next - sides, next, v);
        }
        v++;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

const matrix = new THREE.Matrix4();
const middle = new THREE.Vector3();
const size = new THREE.Vector3();
const turn = new THREE.Quaternion();
const reach = new THREE.Vector3();

/** Stretch a one-unit cylinder between two points. */
function beam(mesh, i, from, to, thick) {
  reach.subVectors(to, from);
  const length = reach.length();
  turn.setFromUnitVectors(UP, reach.normalize());
  mesh.setMatrixAt(i, matrix.compose(middle.addVectors(from, to).multiplyScalar(0.5), turn, size.set(thick, length, thick)));
}

/** One track: two rails, a spine, ties and the legs that hold it up. It is laid in pieces, so only the ones in sight are drawn. */
export function buildRails(track) {
  const group = new THREE.Group();
  const color = COLORS[track.kind];
  const paint = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2, transparent: true });
  const steel = new THREE.MeshStandardMaterial({ color: '#8d95a5', roughness: 0.5, metalness: 0.5, transparent: true });
  const legs = new THREE.MeshStandardMaterial({ color: '#5a6270', roughness: 0.7, metalness: 0.3, transparent: true });
  const rod = new THREE.CylinderGeometry(1, 1, 1, 6);
  const outside = track.kind === 'market' ? 1 : -1; // legs lean away from the other track, never through it

  const s = {};
  const [a, b, c, d] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const each = 6; // ties for each day
  const every = 2; // days between legs
  const braces = [0.12, 0.3, 0.55];
  const pieces = [];
  for (let from = 0; from < track.last; from += PIECE) {
    const to = Math.min(track.last, from + PIECE);
    const piece = new THREE.Group();
    piece.add(
      new THREE.Mesh(tubes(track, [{ right: -1.05, up: 0, radius: 0.13 }, { right: 1.05, up: 0, radius: 0.13 }], from, to), paint),
      new THREE.Mesh(tubes(track, [{ right: 0, up: -1.15, radius: 0.3 }], from, to), steel),
    );
    const ties = new THREE.InstancedMesh(rod, steel, (to - from) * each * 3);
    let n = 0;
    for (let i = 0; i < (to - from) * each; i++) {
      seat(track.at(from + i / each), whole, s);
      a.copy(s.at).addScaledVector(s.right, -1.05);
      b.copy(s.at).addScaledVector(s.right, 1.05);
      c.copy(s.at).addScaledVector(s.up, -1.15);
      beam(ties, n++, a, b, 0.08);
      beam(ties, n++, a, c, 0.07);
      beam(ties, n++, b, c, 0.07);
    }
    const stands = Math.ceil((to - from) / every);
    const posts = new THREE.InstancedMesh(rod, legs, stands * (2 + braces.length));
    n = 0;
    for (let i = 0; i < stands; i++) {
      seat(track.at(from + i * every), whole, s);
      c.copy(s.at).addScaledVector(s.up, -1.3);
      const height = c.y - FLOOR;
      a.set(c.x, FLOOR, c.z - outside * 1.6);
      b.set(c.x, FLOOR, c.z + outside * (1.6 + height * 0.06));
      beam(posts, n++, a, c, 0.24);
      beam(posts, n++, b, c, 0.24);
      for (const down of braces) beam(posts, n++, d.lerpVectors(c, a, down).clone(), new THREE.Vector3().lerpVectors(c, b, down), 0.13);
    }
    piece.add(ties, posts);
    pieces.push({ from, to, piece });
    group.add(piece);
  }
  return {
    group,
    /** Fade the metal in as you get close. From far away the track is a drawn line instead. */
    show(amount, day) {
      group.visible = amount > 0.01;
      for (const p of pieces) p.piece.visible = p.to > day - REACH && p.from < day + REACH;
      for (const m of [paint, steel, legs]) {
        m.opacity = amount;
        m.depthWrite = amount > 0.9;
      }
    },
  };
}
