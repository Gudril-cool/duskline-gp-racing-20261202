// Procedural canvas textures: every pixel of the game is drawn in code, so the
// game ships no image files and loads nothing over the network.
import { createRandom } from './random.js';

/** Draw on a fresh canvas and return it. */
function makeCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

/** Asphalt: dark stone noise, pale edge lines, dashed centre line. */
export function asphaltTexture() {
  const canvas = makeCanvas(256, 256, (ctx, w, h) => {
    const rnd = createRandom(11);
    ctx.fillStyle = '#33363d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i += 1) {
      const g = 38 + Math.floor(rnd() * 42);
      ctx.fillStyle = `rgb(${g},${g + 2},${g + 6})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    // Wear bands where tyres run.
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(w * 0.18, 0, w * 0.14, h);
    ctx.fillRect(w * 0.68, 0, w * 0.14, h);
    // Edge lines.
    ctx.fillStyle = '#e8e6df';
    ctx.fillRect(2, 0, 5, h);
    ctx.fillRect(w - 7, 0, 5, h);
    // Dashed centre line.
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(w / 2 - 3, 24, 6, 72);
    ctx.fillRect(w / 2 - 3, 152, 6, 72);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Dirt shoulder: dry mountain earth with stones. */
export function dirtTexture() {
  const canvas = makeCanvas(256, 256, (ctx, w, h) => {
    const rnd = createRandom(23);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) {
      const g = 90 + Math.floor(rnd() * 60);
      ctx.fillStyle = `rgba(${g},${Math.floor(g * 0.72)},${Math.floor(g * 0.45)},0.8)`;
      ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 3);
    }
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Mountain ground: dry grass fading to rock, with scrub speckles. */
export function groundTexture() {
  const canvas = makeCanvas(512, 512, (ctx, w, h) => {
    const rnd = createRandom(37);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#7a6a3f');
    grad.addColorStop(0.55, '#5d5a33');
    grad.addColorStop(1, '#4a4430');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i += 1) {
      const g = 70 + Math.floor(rnd() * 70);
      ctx.fillStyle = `rgba(${g},${Math.floor(g * 0.95)},${Math.floor(g * 0.5)},0.55)`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    for (let i = 0; i < 260; i += 1) {
      ctx.fillStyle = 'rgba(40,52,26,0.7)';
      ctx.beginPath();
      ctx.arc(rnd() * w, rnd() * h, 2 + rnd() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(24, 24);
  return tex;
}

/** Red/white striped barrier wall. */
export function barrierTexture() {
  const canvas = makeCanvas(256, 64, (ctx, w, h) => {
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#d23b2e' : '#f2ede2';
      ctx.fillRect(i * 32, 0, 32, h);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, h - 8, w, 8);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Checkered start line / finish flag. */
export function checkerTexture(squares = 8) {
  const canvas = makeCanvas(256, 256, (ctx, w, h) => {
    const s = w / squares;
    for (let y = 0; y < squares; y += 1) {
      for (let x = 0; x < squares; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#111111' : '#f5f5f5';
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Start gantry banner: DUSKLINE GP on a sunset band. */
export function bannerTexture() {
  const canvas = makeCanvas(1024, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ff6a00');
    grad.addColorStop(0.5, '#ff3d68');
    grad.addColorStop(1, '#7c3aed');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, 14, h);
    ctx.fillRect(w - 14, 0, 14, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 74px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DUSKLINE GP', w / 2, h / 2 + 2);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft round puff for drift smoke. */
export function smokeTexture() {
  const canvas = makeCanvas(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(235,230,220,0.85)');
    grad.addColorStop(0.6, 'rgba(220,214,205,0.35)');
    grad.addColorStop(1, 'rgba(220,214,205,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  return new THREE.CanvasTexture(canvas);
}

/** Dusk sky: purple overhead melting into sunset orange at the horizon. */
export function skyTexture() {
  const canvas = makeCanvas(16, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#241640');
    grad.addColorStop(0.45, '#5b2a63');
    grad.addColorStop(0.72, '#c14b4b');
    grad.addColorStop(0.88, '#ff7a3c');
    grad.addColorStop(1, '#ffb35c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
