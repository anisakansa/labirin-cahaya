// Sound with no files: every effect is an oscillator through WebAudio, built
// when the player first interacts (browsers block audio before a gesture).
// The game plays fine with sound off; M toggles it.

let context = null;
let muted = false;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    context = new AudioContextClass();
  } catch {
    context = null;
  }
  return context;
}

export function unlockAudio() {
  const audio = ensureContext();
  if (audio !== null && audio.state === 'suspended') audio.resume().catch(() => {});
}

export function isMuted() {
  return muted;
}

export function toggleMuted() {
  muted = !muted;
  return muted;
}

function tone(frequency, seconds, type, volume, when = 0) {
  if (muted) return;
  const audio = ensureContext();
  if (audio === null) return;
  const start = audio.currentTime + when;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

export function playMove() {
  tone(340, 0.05, 'triangle', 0.05);
}

export function playGem() {
  tone(880, 0.09, 'sine', 0.12);
  tone(1318, 0.14, 'sine', 0.1, 0.07);
}

export function playKey() {
  tone(523, 0.08, 'square', 0.07);
  tone(784, 0.12, 'square', 0.07, 0.07);
}

export function playDoor() {
  tone(196, 0.16, 'sawtooth', 0.08);
  tone(392, 0.2, 'sawtooth', 0.06, 0.1);
}

export function playPortal() {
  tone(1200, 0.1, 'sine', 0.09);
  tone(600, 0.18, 'sine', 0.09, 0.08);
}

export function playTrap() {
  tone(140, 0.25, 'sawtooth', 0.14);
  tone(90, 0.3, 'sawtooth', 0.12, 0.08);
}

export function playBump() {
  tone(110, 0.07, 'square', 0.07);
}

export function playBomb() {
  tone(70, 0.4, 'sawtooth', 0.18);
  tone(45, 0.5, 'sine', 0.16, 0.05);
}

export function playLevelClear() {
  [523, 659, 784, 1046].forEach((frequency, index) => tone(frequency, 0.16, 'triangle', 0.11, index * 0.09));
}

export function playVictory() {
  [523, 659, 784, 1046, 1318, 1568].forEach((frequency, index) => tone(frequency, 0.22, 'triangle', 0.12, index * 0.11));
}

export function playGameOver() {
  [392, 330, 262, 196].forEach((frequency, index) => tone(frequency, 0.24, 'sawtooth', 0.09, index * 0.13));
}
