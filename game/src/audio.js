// audio.js — tiny WebAudio synth: every sound is generated, no audio files.
export function makeSfx() {
  let ctx = null;
  let enabled = true;
  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  const voices = {
    bumper(v = 0.5) { tone(220 + v * 300, 0.09, 'square', 0.10, 320); },
    sling() { tone(180, 0.06, 'triangle', 0.10, 120); },
    spinner() { tone(880, 0.05, 'sine', 0.08, 220); },
    multiball() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'square', 0.10), i * 60)); },
    rollover() { tone(660, 0.12, 'sine', 0.12, 440); },
    target() { tone(520, 0.08, 'square', 0.10, 260); },
    bank() { tone(523, 0.1, 'square', 0.12); setTimeout(() => tone(659, 0.1, 'square', 0.12), 90); setTimeout(() => tone(784, 0.16, 'square', 0.12), 180); },
    ramp() { tone(440, 0.35, 'sawtooth', 0.07, 880); },
    flipper() { tone(140, 0.05, 'square', 0.07, 60); },
    launch() { tone(300, 0.25, 'sawtooth', 0.08, 700); },
    drain() { tone(320, 0.5, 'sine', 0.12, -240); },
    'jackpot-lit'() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.12), i * 80)); },
    jackpot() { [784, 1046, 1318, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'square', 0.11), i * 70)); },
    over() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.11), i * 160)); },
  };
  return {
    play(name, v) { voices[name]?.(v); },
    unlock() { ensure(); },
    setEnabled(on) { enabled = on; },
  };
}
