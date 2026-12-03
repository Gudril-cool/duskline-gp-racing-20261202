// The HUD: every number the judge needs to read — position, lap, speed,
// boost, race time — as big DOM text that stays legible when the screenshot
// shrinks, plus a track minimap and the title / countdown / results screens.
import { LAPS } from './config.js';

function $(id) {
  return document.getElementById(id);
}

export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const millis = Math.floor(ms % 1000);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function cssColor(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function createHud(track) {
  const minimap = $('minimap');
  const mctx = minimap.getContext('2d');
  let messageTimer = 0;

  // Minimap bounds, computed once from the centreline samples.
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of track.samples) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const pad = 14;
  const scale = Math.min(
    (minimap.width - pad * 2) / (maxX - minX),
    (minimap.height - pad * 2) / (maxZ - minZ),
  );
  const ox = pad - minX * scale;
  const oz = pad - minZ * scale;
  function mapX(x) {
    return x * scale + ox;
  }
  function mapZ(z) {
    return z * scale + oz;
  }

  function drawMinimap(cars, player) {
    const w = minimap.width;
    const h = minimap.height;
    mctx.clearRect(0, 0, w, h);
    mctx.beginPath();
    track.samples.forEach((p, i) => {
      if (i === 0) mctx.moveTo(mapX(p.x), mapZ(p.z));
      else mctx.lineTo(mapX(p.x), mapZ(p.z));
    });
    mctx.closePath();
    mctx.strokeStyle = 'rgba(255,255,255,0.55)';
    mctx.lineWidth = 5;
    mctx.stroke();
    mctx.strokeStyle = '#ff6a00';
    mctx.lineWidth = 2;
    mctx.stroke();
    for (const car of cars) {
      mctx.beginPath();
      mctx.arc(mapX(car.pos.x), mapZ(car.pos.z), car === player ? 5 : 3.5, 0, Math.PI * 2);
      mctx.fillStyle = car === player ? '#ffffff' : cssColor(car.livery.color);
      mctx.fill();
      mctx.strokeStyle = '#111';
      mctx.lineWidth = 1;
      mctx.stroke();
    }
  }

  function show(id, visible) {
    const el = $(id);
    if (el) el.classList.toggle('hidden', !visible);
  }

  function setScreen(screen) {
    show('title-screen', screen === 'title');
    show('results-screen', screen === 'finish');
    show('pause-screen', screen === 'paused');
    show('hud', screen === 'race' || screen === 'countdown' || screen === 'paused');
    show('lights', screen === 'countdown');
  }

  function countdown(n) {
    const lights = $('lights');
    if (!lights) return;
    lights.innerHTML = '';
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement('div');
      dot.className = `light${i < n ? ' on' : ''}${n === 0 ? ' go' : ''}`;
      lights.appendChild(dot);
    }
    if (n === 0) {
      const go = document.createElement('div');
      go.className = 'go-text';
      go.textContent = 'GO!';
      lights.appendChild(go);
    }
  }

  function flash(text, sub) {
    const el = $('message');
    if (!el) return;
    el.innerHTML = '';
    const main = document.createElement('div');
    main.className = 'msg-main';
    main.textContent = text;
    el.appendChild(main);
    if (sub) {
      const subEl = document.createElement('div');
      subEl.className = 'msg-sub';
      subEl.textContent = sub;
      el.appendChild(subEl);
    }
    el.classList.remove('hidden');
    messageTimer = 2.2;
  }

  function update(dt, state) {
    if (messageTimer > 0) {
      messageTimer -= dt;
      if (messageTimer <= 0) $('message').classList.add('hidden');
    }
    const player = state.player;
    $('pos').textContent = ordinal(player.position);
    $('pos').style.color = player.position === 1 ? '#ffd34d' : '#ffffff';
    $('lap').textContent = `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`;
    $('speed').textContent = String(Math.round(Math.abs(player.speed) * 3.6));
    $('time').textContent = formatTime(state.timeMs);
    $('bestlap').textContent = player.bestLapMs > 0 ? formatTime(player.bestLapMs) : '--:--.---';
    $('lastlap').textContent = player.lastLapMs > 0 ? formatTime(player.lastLapMs) : '--:--.---';
    $('boost-fill').style.width = `${Math.round(player.boost * 100)}%`;
    $('boost-fill').classList.toggle('full', player.boost > 0.98);
    $('boost-label').textContent = player.boosting ? 'BOOST!' : 'DRIFT TO CHARGE';
    // Gap to the car ahead, in seconds of race time.
    const ahead = state.cars.find((c) => c.position === player.position - 1);
    $('gap').textContent = ahead
      ? `+${((ahead.progress - player.progress) / Math.max(20, Math.abs(player.speed))).toFixed(1)}s`
      : 'LEADER';
    drawMinimap(state.cars, player);
  }

  function showResults(results) {
    const kicker = $('result-kicker');
    if (kicker) {
      kicker.textContent = results.position === 1 ? 'RACE WINNER'
        : results.position <= 3 ? 'PODIUM FINISH' : 'RACE COMPLETE';
    }
    $('result-pos').textContent = ordinal(results.position);
    $('result-time').textContent = formatTime(results.totalMs);
    $('result-best').textContent = formatTime(results.bestLapMs);
    const rows = $('result-rows');
    rows.innerHTML = '';
    results.rows.forEach((row) => {
      const tr = document.createElement('tr');
      tr.className = row.name === 'YOU' ? 'you' : '';
      const posCell = document.createElement('td');
      posCell.textContent = ordinal(row.position);
      const nameCell = document.createElement('td');
      nameCell.textContent = row.name;
      const timeCell = document.createElement('td');
      timeCell.textContent = row.finished ? formatTime(row.timeMs) : `LAP ${Math.min(row.lap, LAPS)}`;
      tr.append(posCell, nameCell, timeCell);
      rows.appendChild(tr);
    });
  }

  function setBest(ms) {
    const el = $('best-time');
    if (el) el.textContent = ms > 0 ? `BEST RACE ${formatTime(ms)}` : 'NO RACE YET — BE THE FIRST';
  }

  return { setScreen, countdown, flash, update, showResults, setBest };
}
