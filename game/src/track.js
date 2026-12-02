// The track: one closed mountain-pass loop, its centreline spline, the road
// ribbon, shoulders, barrier walls, ground, mountains, trees and start gantry.
// Everything here is placed from the seeded centreline, so the same seed
// always builds the same mountain.
import * as config from './config.js';
import { createRandom, randomRange } from './random.js';
import {
  asphaltTexture, barrierTexture, bannerTexture, checkerTexture,
  dirtTexture, groundTexture, skyTexture,
} from './textures.js';

const { TRACK_POINTS, TRACK_SAMPLE_STEP, TRACK_SEGMENTS, ROAD_HALF_WIDTH } = config;

/** Left-hand lateral direction of the track at a tangent (horizontal). */
function leftOf(tangent, out) {
  out.set(-tangent.z, 0, tangent.x);
  if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
  return out.normalize();
}

export function createTrack(seed) {
  const curve = new THREE.CatmullRomCurve3(
    TRACK_POINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
    true,
    'centripetal',
  );
  const length = curve.getLength();
  const sampleCount = Math.floor(length / TRACK_SAMPLE_STEP);
  const step = length / sampleCount;

  // Precomputed centreline samples, arc-length spaced, for fast nearest-point
  // lookup and for the ribbon meshes.
  const samples = [];
  const lefts = [];
  const tangents = [];
  for (let i = 0; i < sampleCount; i += 1) {
    const u = i / sampleCount;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    samples.push(p);
    tangents.push(t);
    lefts.push(leftOf(t, new THREE.Vector3()));
  }

  const group = new THREE.Group();
  group.name = 'duskline-track';

  // --- Sky, fog and light ---
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(config.FOG_COLOR, 130, 640);
  const hemi = new THREE.HemisphereLight(0x8a6fd0, 0x4a3a28, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(config.SUN_COLOR, 2.1);
  sun.position.set(-260, 150, -180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -260;
  sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260;
  sun.shadow.camera.bottom = -260;
  sun.shadow.camera.far = 900;
  scene.add(sun);
  scene.add(group);

  // Sun disc low on the western horizon.
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(46, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe9b8, fog: false }),
  );
  sunDisc.position.set(-560, 105, -260);
  sunDisc.lookAt(0, 40, 0);
  group.add(sunDisc);
  const sunGlow = new THREE.Mesh(
    new THREE.CircleGeometry(90, 32),
    new THREE.MeshBasicMaterial({ color: 0xff9a4d, transparent: true, opacity: 0.28, fog: false }),
  );
  sunGlow.position.set(-565, 105, -265);
  sunGlow.lookAt(0, 40, 0);
  group.add(sunGlow);

  // --- Ground ---
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(720, 48),
    new THREE.MeshLambertMaterial({ map: groundTexture() }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.18;
  ground.receiveShadow = true;
  group.add(ground);

  // --- Road ribbon + dirt shoulders ---
  function ribbon(halfWidth, yLift, material, vRepeat) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= TRACK_SEGMENTS; i += 1) {
      const u = (i % TRACK_SEGMENTS) / TRACK_SEGMENTS;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const left = leftOf(t, new THREE.Vector3());
      const s = u * length;
      positions.push(p.x - left.x * halfWidth, p.y + yLift, p.z - left.z * halfWidth);
      positions.push(p.x + left.x * halfWidth, p.y + yLift, p.z + left.z * halfWidth);
      uvs.push(s / 12, 0, s / 12, vRepeat);
    }
    for (let i = 0; i < TRACK_SEGMENTS; i += 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  }
  const asphalt = asphaltTexture();
  group.add(ribbon(ROAD_HALF_WIDTH, 0.02, new THREE.MeshLambertMaterial({ map: asphalt }), 1));
  group.add(ribbon(ROAD_HALF_WIDTH + 4.5, -0.06, new THREE.MeshLambertMaterial({ map: dirtTexture() }), 1));

  // --- Barrier walls, red/white striped, both edges ---
  function wall(side) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= TRACK_SEGMENTS; i += 1) {
      const u = (i % TRACK_SEGMENTS) / TRACK_SEGMENTS;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const left = leftOf(t, new THREE.Vector3());
      const edge = side * (ROAD_HALF_WIDTH + 1.1);
      const x = p.x + left.x * edge;
      const z = p.z + left.z * edge;
      const s = u * length;
      positions.push(x, p.y + 0.02, z, x, p.y + 0.95, z);
      uvs.push(s / 8, 0, s / 8, 1);
    }
    for (let i = 0; i < TRACK_SEGMENTS; i += 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
      map: barrierTexture(), side: THREE.DoubleSide,
    }));
    mesh.castShadow = true;
    return mesh;
  }
  group.add(wall(-1));
  group.add(wall(1));

  // --- Mountains ringing the valley ---
  const rnd = createRandom(seed);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x5b4a63, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe8ddf2, flatShading: true });
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2 + randomRange(rnd, -0.14, 0.14);
    const radius = randomRange(rnd, 400, 560);
    const height = randomRange(rnd, 70, 150);
    const base = randomRange(rnd, 90, 170);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(base, height, 7), rockMat);
    mountain.position.set(x, height / 2 - 4, z);
    mountain.rotation.y = rnd() * Math.PI;
    group.add(mountain);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(base * 0.34, height * 0.3, 7), snowMat);
    cap.position.set(x, height * 0.85 - 4, z);
    cap.rotation.y = mountain.rotation.y;
    group.add(cap);
  }

  // --- Pine trees outside the barriers ---
  const treePositions = [];
  let guard = 0;
  while (treePositions.length < 230 && guard < 4000) {
    guard += 1;
    const x = randomRange(rnd, -330, 330);
    const z = randomRange(rnd, -300, 300);
    let minD2 = Infinity;
    for (let i = 0; i < sampleCount; i += 8) {
      const dx = samples[i].x - x;
      const dz = samples[i].z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) minD2 = d2;
    }
    if (minD2 < 26 * 26) continue; // keep off the road and shoulders
    treePositions.push([x, z, randomRange(rnd, 0.8, 1.6)]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 2.4, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const coneGeo = new THREE.ConeGeometry(2.6, 7.5, 7);
  const coneMat = new THREE.MeshLambertMaterial({ color: 0x2c4a26, flatShading: true });
  const coneMesh = new THREE.InstancedMesh(coneGeo, coneMat, treePositions.length);
  const dummy = new THREE.Object3D();
  treePositions.forEach(([x, z, scale], i) => {
    dummy.position.set(x, 1.2 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.rotation.y = rnd() * Math.PI * 2;
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, (2.4 + 3.4) * scale, z);
    dummy.updateMatrix();
    coneMesh.setMatrixAt(i, dummy.matrix);
  });
  trunkMesh.castShadow = true;
  coneMesh.castShadow = true;
  group.add(trunkMesh);
  group.add(coneMesh);

  // --- Start/finish gantry + checkered line ---
  const start = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0);
  const startLeft = leftOf(startTan, new THREE.Vector3());
  const gantry = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x22242a });
  [-1, 1].forEach((side) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.4, 0.7), postMat);
    post.position.set(startLeft.x * side * (ROAD_HALF_WIDTH + 1.6), 3.2, startLeft.z * side * (ROAD_HALF_WIDTH + 1.6));
    post.castShadow = true;
    gantry.add(post);
  });
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry((ROAD_HALF_WIDTH + 1.6) * 2 + 0.7, 1.5, 0.4),
    new THREE.MeshLambertMaterial({ map: bannerTexture() }),
  );
  banner.position.y = 6.1;
  gantry.add(banner);
  gantry.position.copy(start);
  gantry.lookAt(start.x + startTan.x, start.y, start.z + startTan.z);
  group.add(gantry);
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 2.4),
    new THREE.MeshLambertMaterial({ map: checkerTexture() }),
  );
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = Math.atan2(startTan.x, startTan.z);
  line.position.set(start.x, start.y + 0.06, start.z);
  line.receiveShadow = true;
  group.add(line);

  // --- Queries the cars and the AI use every step ---
  const tmpV = new THREE.Vector3();
  function wrapIndex(i) {
    return ((i % sampleCount) + sampleCount) % sampleCount;
  }
  function pointAt(s, out) {
    const u = (((s % length) + length) % length) / length;
    return curve.getPointAt(u, out);
  }
  function tangentAt(s, out) {
    const u = (((s % length) + length) % length) / length;
    return curve.getTangentAt(u, out);
  }
  /** Signed curvature (1/radius): positive = turning left. */
  function curvatureAt(s) {
    const a = tangentAt(s - 5, new THREE.Vector3());
    const b = tangentAt(s + 5, new THREE.Vector3());
    const cross = a.x * b.z - a.z * b.x;
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z));
    return (Math.sign(cross) || 1) * (Math.acos(dot) / 10);
  }
  /** Nearest centreline sample to a position, searched around a hint index. */
  function nearest(position, hintIndex) {
    let best = hintIndex;
    let bestD2 = Infinity;
    for (let k = -48; k <= 48; k += 1) {
      const i = wrapIndex(hintIndex + k);
      const p = samples[i];
      const dx = p.x - position.x;
      const dz = p.z - position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    const p = samples[best];
    const left = lefts[best];
    const d = (position.x - p.x) * left.x + (position.z - p.z) * left.z;
    return { index: best, s: best * step, d, dist: Math.sqrt(bestD2) };
  }
  /** The racing line: apex toward the inside of the next corner. */
  function racingLine(s) {
    const c = curvatureAt(s + 18);
    return -Math.max(-4.2, Math.min(4.2, c * 260));
  }

  return {
    scene, group, curve, length, sampleCount, step, samples,
    pointAt, tangentAt, curvatureAt, nearest, racingLine,
    startPoint: start, startTangent: startTan,
    // Scratch vector so callers need not allocate per frame.
    tmpV,
  };
}
