'use strict';
// Soundboard: beépített WebAudio effektek (fájl nélkül).
(() => {
let soundAudioCtx = null;

function getSoundAudioContext() {
  if (!soundAudioCtx) soundAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (soundAudioCtx.state === 'suspended') soundAudioCtx.resume();
  return soundAudioCtx;
}

function soundboardGain() {
  const vol = document.getElementById('soundboardVolume');
  const raw = vol ? Number(vol.value) : 45;
  return Math.max(0, Math.min(1, (Number.isFinite(raw) ? raw : 45) / 100));
}

function makeNoiseBuffer(audioCtx, duration = 0.3) {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playOsc(audioCtx, { type = 'sine', start = 440, end = 440, duration = 0.25, gain = 0.2, delay = 0 }) {
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(start, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), now + duration);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * soundboardGain()), now + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playNoise(audioCtx, { duration = 0.35, gain = 0.18, filter = 'bandpass', frequency = 1000, delay = 0 }) {
  const now = audioCtx.currentTime + delay;
  const src = audioCtx.createBufferSource();
  const filt = audioCtx.createBiquadFilter();
  const amp = audioCtx.createGain();
  src.buffer = makeNoiseBuffer(audioCtx, duration);
  filt.type = filter;
  filt.frequency.setValueAtTime(frequency, now);
  amp.gain.setValueAtTime(Math.max(0.0002, gain * soundboardGain()), now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filt).connect(amp).connect(audioCtx.destination);
  src.start(now);
  src.stop(now + duration + 0.02);
}

function pulseSoundButton(kind) {
  const btn = document.querySelector(`.sound-cue[data-sound="${kind}"]`);
  if (!btn) return;
  btn.classList.add('playing');
  window.setTimeout(() => btn.classList.remove('playing'), 260);
}

function playSoundCue(kind) {
  let audioCtx;
  try { audioCtx = getSoundAudioContext(); }
  catch (err) { if (window.FeliVTT?.api) window.FeliVTT.api.setStatus('A böngésző nem engedte a hang lejátszását.'); return; }
  pulseSoundButton(kind);
  if (kind === 'door') {
    playNoise(audioCtx, { duration: 0.18, gain: 0.25, filter: 'lowpass', frequency: 520 });
    playOsc(audioCtx, { type: 'triangle', start: 130, end: 68, duration: 0.28, gain: 0.18, delay: 0.05 });
    playNoise(audioCtx, { duration: 0.12, gain: 0.16, filter: 'bandpass', frequency: 1200, delay: 0.22 });
  } else if (kind === 'sword') {
    playNoise(audioCtx, { duration: 0.12, gain: 0.20, filter: 'highpass', frequency: 2600 });
    playOsc(audioCtx, { type: 'sawtooth', start: 980, end: 320, duration: 0.16, gain: 0.12 });
  } else if (kind === 'roar') {
    playOsc(audioCtx, { type: 'sawtooth', start: 92, end: 46, duration: 0.9, gain: 0.24 });
    playNoise(audioCtx, { duration: 0.75, gain: 0.16, filter: 'lowpass', frequency: 360, delay: 0.04 });
  } else if (kind === 'explosion') {
    playNoise(audioCtx, { duration: 0.9, gain: 0.34, filter: 'lowpass', frequency: 780 });
    playOsc(audioCtx, { type: 'sine', start: 82, end: 28, duration: 0.75, gain: 0.28 });
  } else if (kind === 'static') {
    playNoise(audioCtx, { duration: 0.55, gain: 0.22, filter: 'bandpass', frequency: 2400 });
    playNoise(audioCtx, { duration: 0.28, gain: 0.12, filter: 'highpass', frequency: 4200, delay: 0.22 });
  } else if (kind === 'stinger') {
    playOsc(audioCtx, { type: 'sine', start: 440, end: 466, duration: 0.55, gain: 0.18 });
    playOsc(audioCtx, { type: 'triangle', start: 205, end: 92, duration: 0.8, gain: 0.22 });
    playNoise(audioCtx, { duration: 0.28, gain: 0.14, filter: 'bandpass', frequency: 1800, delay: 0.12 });
  } else if (kind === 'rain') {
    playNoise(audioCtx, { duration: 1.25, gain: 0.16, filter: 'bandpass', frequency: 1600 });
    playNoise(audioCtx, { duration: 1.25, gain: 0.08, filter: 'lowpass', frequency: 700, delay: 0.02 });
  } else if (kind === 'ping') {
  playOsc(audioCtx, { type: 'sine', start: 880, end: 1240, duration: 0.28, gain: 0.10 });
  playOsc(audioCtx, { type: 'sine', start: 1320, end: 1320, duration: 0.45, gain: 0.05, delay: 0.08 });
} else if (kind === 'thunder') {
  playNoise(audioCtx, { duration: 0.35, gain: 0.30, filter: 'lowpass', frequency: 900 });
  playNoise(audioCtx, { duration: 2.4, gain: 0.34, filter: 'lowpass', frequency: 220, delay: 0.12 });
  playOsc(audioCtx, { type: 'sawtooth', start: 62, end: 34, duration: 2.0, gain: 0.16, delay: 0.1 });
  playNoise(audioCtx, { duration: 1.2, gain: 0.16, filter: 'lowpass', frequency: 160, delay: 1.1 });
} else if (kind === 'eruption') {
  // a főmenü logójának „kitörése”: halk, mély puffanás + lángsuhogás + pattogó szikrák (a robbanásnál jóval szelídebb)
  playOsc(audioCtx, { type: 'sine', start: 120, end: 40, duration: 0.5, gain: 0.16 });
  playNoise(audioCtx, { duration: 0.35, gain: 0.12, filter: 'lowpass', frequency: 600 });
  playNoise(audioCtx, { duration: 1.1, gain: 0.07, filter: 'bandpass', frequency: 900, delay: 0.08 });
  for (let i = 0; i < 9; i++) playNoise(audioCtx, { duration: 0.03, gain: 0.05 + Math.random() * 0.04, filter: 'highpass', frequency: 3000 + Math.random() * 2500, delay: 0.25 + Math.random() * 1.1 });
} else if (kind === 'meow') {
  // kis cicás „miau” (a főmenüben a „feli” szó beírására)
  playOsc(audioCtx, { type: 'triangle', start: 620, end: 980, duration: 0.18, gain: 0.10 });
  playOsc(audioCtx, { type: 'triangle', start: 980, end: 520, duration: 0.32, gain: 0.10, delay: 0.17 });
  playOsc(audioCtx, { type: 'sine', start: 1240, end: 1040, duration: 0.3, gain: 0.03, delay: 0.17 });
} else if (kind === 'sad') {
  // szomorú „buhh-buhh-buhhh” (természetes 1-es)
  [[311, 294, 0], [294, 277, 0.32], [277, 196, 0.64]].forEach(([a, b, d], i) => playOsc(audioCtx, { type: 'sawtooth', start: a, end: b, duration: i === 2 ? 0.9 : 0.28, gain: 0.07, delay: d }));
} else if (kind === 'chime') {
  // csilingelő arpeggio (természetes 20-as, szülinap, könyvfogás)
  [784, 988, 1175, 1568].forEach((f, i) => playOsc(audioCtx, { type: 'sine', start: f, end: f, duration: 0.6, gain: 0.07, delay: i * 0.09 }));
} else if (kind === 'gulp') {
  // fekete lyuk: mély szippantás
  playOsc(audioCtx, { type: 'sine', start: 260, end: 38, duration: 1.1, gain: 0.2 });
  playNoise(audioCtx, { duration: 1.0, gain: 0.08, filter: 'lowpass', frequency: 400 });
} else if (kind === 'purr') {
  // dorombolás: mély, ritmusos zümmögés (kb. 22 lüktetés másodpercenként)
  for (let i = 0; i < 34; i++) playNoise(audioCtx, { duration: 0.035, gain: 0.07 + (i % 2) * 0.02, filter: 'lowpass', frequency: 160, delay: i * 0.045 });
  playOsc(audioCtx, { type: 'sine', start: 48, end: 44, duration: 1.5, gain: 0.05 });
} else if (kind === 'glitch') {
  // az „scp” képzavar (kb. 5 mp): rándulás, csend, egyre sűrűbb szakadozás, kék halál, a képcső kikapcsol
  playNoise(audioCtx, { duration: 0.3, gain: 0.2, filter: 'bandpass', frequency: 2200 });
  playOsc(audioCtx, { type: 'sawtooth', start: 50, end: 47, duration: 2.7, gain: 0.16, delay: 0.9 });
  for (let i = 0; i < 46; i++) {
    const d = 0.9 + 2.65 * Math.sqrt(i / 46), f = 90 + Math.random() * 2600;
    if (i % 3) playOsc(audioCtx, { type: 'square', start: f, end: f * (Math.random() < 0.5 ? 0.3 : 2.2), duration: 0.03 + Math.random() * 0.07, gain: 0.05 + i * 0.0014, delay: d });
    else playNoise(audioCtx, { duration: 0.05 + Math.random() * 0.09, gain: 0.12 + i * 0.003, filter: 'bandpass', frequency: 600 + Math.random() * 4500, delay: d });
  }
  playOsc(audioCtx, { type: 'square', start: 220, end: 218, duration: 0.68, gain: 0.1, delay: 3.6 });
  playOsc(audioCtx, { type: 'sine', start: 9000, end: 60, duration: 0.5, gain: 0.07, delay: 4.3 });
  playNoise(audioCtx, { duration: 0.2, gain: 0.2, filter: 'lowpass', frequency: 300, delay: 4.3 });
} else if (kind === 'pop') {
  playOsc(audioCtx, { type: 'sine', start: 520, end: 1300, duration: 0.09, gain: 0.12 });
  playOsc(audioCtx, { type: 'sine', start: 1300, end: 1500, duration: 0.25, gain: 0.05, delay: 0.08 });
} else if (kind === 'bell') {
    playOsc(audioCtx, { type: 'sine', start: 660, end: 652, duration: 1.2, gain: 0.16 });
    playOsc(audioCtx, { type: 'sine', start: 990, end: 980, duration: 0.9, gain: 0.08 });
    playOsc(audioCtx, { type: 'triangle', start: 330, end: 326, duration: 1.35, gain: 0.08 });
  }
}

window.FeliSound = { play: playSoundCue };
})();
