// Tiny synthesised sounds via WebAudio: no audio files, no network. A short
// whistle for kick-off and full time, a thump for a kick, a cheer-ish swell
// for a goal. Silent until the player first interacts (browser policy).
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }
  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    kick() { tone(140, 0.09, 'sine', 0.25); tone(70, 0.12, 'triangle', 0.2); },
    whistle(long = false) {
      tone(2350, long ? 0.7 : 0.25, 'square', 0.06);
      if (long) {
        tone(2350, 0.5, 'square', 0.06, 0.8);
        tone(2350, 0.9, 'square', 0.06, 1.4);
      }
    },
    goal() {
      tone(523, 0.16, 'triangle', 0.22);
      tone(659, 0.16, 'triangle', 0.22, 0.14);
      tone(784, 0.3, 'triangle', 0.25, 0.28);
    },
  };
}
