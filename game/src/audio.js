// Synthesised sound: no audio files, everything is an oscillator or filtered
// noise built at run time. The engine follows speed, the tyres scream in a
// drift, and the countdown, laps and finish get their own little phrases.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let skidFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Engine: a sawtooth plus a sub octave, pitched by speed.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 28;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looped noise through a bandpass.
      const noiseLen = ctx.sampleRate;
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = noiseBuf;
      skidSrc.loop = true;
      skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidFilter.Q.value = 1.2;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture: browsers only allow audio after one. */
  function unlock() {
    ensure();
  }

  /** Engine note + skid level follow the player car every frame. */
  function update(speedRatio, drifting, boosting, racing) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const rpm = 0.25 + speedRatio * 0.75;
    const freq = 52 + rpm * 165 + (boosting ? 26 : 0);
    engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    engineOsc2.frequency.setTargetAtTime(freq / 2, t, 0.06);
    engineGain.gain.setTargetAtTime(racing ? 0.05 + rpm * 0.075 : 0, t, 0.1);
    skidGain.gain.setTargetAtTime(drifting && racing ? 0.16 : 0, t, 0.08);
  }

  function beep(freq, when, dur, vol) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  function countdownBeep(final) {
    beep(final ? 880 : 440, 0, final ? 0.5 : 0.16, 0.3);
  }

  function lapChime() {
    beep(660, 0, 0.14, 0.25);
    beep(880, 0.12, 0.2, 0.25);
  }

  function finishFanfare() {
    [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, 0.32, 0.28));
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { unlock, update, countdownBeep, lapChime, finishFanfare, toggleMute };
}
