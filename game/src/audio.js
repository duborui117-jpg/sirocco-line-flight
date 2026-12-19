// SIROCCO LINE — soft cockpit sound, all synthesised.
//
// A low engine hum that follows the throttle, filtered wind that follows the
// airspeed, and small wooden chimes for gates and warnings. Nothing beeps:
// every cue is a sine or a breath of noise with a slow attack. The context
// only starts after a user gesture, and shot mode never starts it at all.

export class CockpitAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.engine = null;
    this.wind = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx || !this.enabled) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned low oscillators through a gentle low-pass, the
    // classic radial putter without the harshness.
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 58;
    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 87;
    const gainB = ctx.createGain();
    gainB.gain.value = 0.6;
    oscA.connect(engineFilter);
    oscB.connect(gainB).connect(engineFilter);
    engineFilter.connect(engineGain).connect(this.master);
    oscA.start();
    oscB.start();
    this.engine = { oscA, oscB, gain: engineGain, filter: engineFilter };

    // Wind: looping filtered noise, gain and brightness from airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.92 + white * 0.08; // brown-ish, no hiss edge
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 640;
    windFilter.Q.value = 0.55;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    src.connect(windFilter).connect(windGain).connect(this.master);
    src.start();
    this.wind = { gain: windGain, filter: windFilter };
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // Called every frame with the flight state; smooth ramps keep it musical.
  update({ throttle, speed, flying, stalled }) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 0.35 + throttle * 0.85 : 0.12;
    this.engine.oscA.frequency.setTargetAtTime(46 + rpm * 52, t, 0.12);
    this.engine.oscB.frequency.setTargetAtTime(69 + rpm * 78, t, 0.12);
    this.engine.filter.frequency.setTargetAtTime(320 + rpm * 520, t, 0.15);
    this.engine.gain.gain.setTargetAtTime(flying ? 0.045 + throttle * 0.05 : 0.012, t, 0.2);
    const windAmt = flying ? Math.min(0.16, Math.max(0, (speed - 40) / 700)) : 0;
    this.wind.gain.gain.setTargetAtTime(windAmt, t, 0.25);
    this.wind.filter.frequency.setTargetAtTime(480 + speed * 4.5 + (stalled ? -160 : 0), t, 0.25);
  }

  tone(freq, dur, gainPeak, type = 'sine', when = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Gate chime rises with the combo, like a xylophone the tower keeps.
  gate(combo) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const note = scale[Math.min(combo - 1, scale.length - 1)] || scale[0];
    this.tone(note, 0.5, 0.09, 'sine');
    this.tone(note * 2, 0.28, 0.025, 'sine', 0.02);
  }

  miss() {
    this.tone(196, 0.4, 0.05, 'triangle', 0, 164.8);
  }

  thud() {
    this.tone(72, 0.35, 0.16, 'sine', 0, 44);
    this.tone(140, 0.18, 0.05, 'triangle', 0, 90);
  }

  birdStrike() {
    this.thud();
    this.tone(1180, 0.16, 0.035, 'sine', 0.03, 740);
    this.tone(940, 0.2, 0.03, 'sine', 0.12, 620);
  }

  warning() {
    // Two soft wooden knocks, never a buzzer.
    this.tone(392, 0.22, 0.055, 'triangle');
    this.tone(392, 0.22, 0.055, 'triangle', 0.28);
  }

  choice() {
    this.tone(440, 0.4, 0.05, 'sine');
    this.tone(554.37, 0.5, 0.05, 'sine', 0.16);
  }

  touchdown(smooth) {
    this.thud();
    if (smooth) {
      this.tone(659.25, 0.6, 0.06, 'sine', 0.1);
      this.tone(987.77, 0.8, 0.05, 'sine', 0.26);
    }
  }

  fanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
      this.tone(n, 0.7, 0.055, 'triangle', i * 0.14));
  }

  loss() {
    this.tone(330, 1.1, 0.06, 'triangle', 0, 196);
    this.tone(220, 1.4, 0.05, 'sine', 0.25, 130.8);
  }

  click() {
    this.tone(740, 0.09, 0.03, 'sine');
  }

  toggleMute() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    return this.enabled;
  }
}
