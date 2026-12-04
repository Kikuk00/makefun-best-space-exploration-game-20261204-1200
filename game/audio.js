// audio.js — tiny synthesised sound effects with WebAudio, no audio files.
// Beeps for scans, a chime for discoveries, a thud for impacts.
// One clear job: make the game answer back. Silent until first input.

export function createAudio() {
  const audio = { ctx: null, enabled: true, thrustOsc: null, thrustGain: null };

  audio.unlock = function unlock() {
    if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
    } catch (e) { /* no audio on this browser; the game plays on silently */ }
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || !audio.enabled) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(audio.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  audio.scanTick = function scanTick() { tone(880, 0.07, 'sine', 0.03); };
  audio.scanDone = function scanDone() {
    tone(523, 0.12, 'sine', 0.09);
    setTimeout(() => tone(784, 0.18, 'sine', 0.09), 110);
    setTimeout(() => tone(1046, 0.28, 'sine', 0.09), 230);
  };
  audio.discovery = function discovery() {
    tone(392, 0.15, 'triangle', 0.10);
    setTimeout(() => tone(587, 0.15, 'triangle', 0.10), 130);
    setTimeout(() => tone(880, 0.4, 'triangle', 0.10), 260);
  };
  audio.thud = function thud() { tone(90, 0.18, 'sawtooth', 0.12, 45); };
  audio.dock = function dock() { tone(660, 0.1, 'sine', 0.06); setTimeout(() => tone(990, 0.2, 'sine', 0.06), 100); };
  audio.flare = function flare() { tone(220, 0.5, 'sawtooth', 0.05, 110); };

  // Looping engine hum while thrusting.
  audio.setThrust = function setThrust(on) {
    if (!audio.ctx || !audio.enabled) return;
    if (on && !audio.thrustOsc) {
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 55;
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.035, audio.ctx.currentTime + 0.15);
      osc.connect(gain); gain.connect(audio.ctx.destination);
      osc.start();
      audio.thrustOsc = osc; audio.thrustGain = gain;
    } else if (!on && audio.thrustOsc) {
      const osc = audio.thrustOsc, gain = audio.thrustGain;
      gain.gain.linearRampToValueAtTime(0.0, audio.ctx.currentTime + 0.12);
      setTimeout(() => { try { osc.stop(); } catch (e) {} }, 200);
      audio.thrustOsc = null; audio.thrustGain = null;
    }
  };

  return audio;
}
