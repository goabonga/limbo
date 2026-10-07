// Procedural sound: everything is synthesized with WebAudio, no sample files.
export class Audio {
  start() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);
    this.white = this.noise((data) => {
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    });
    this.brown = this.noise((data) => {
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3.5;
      }
    });
    this.ambience();
  }

  noise(fill) {
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    fill(buffer.getChannelData(0));
    return buffer;
  }

  // Wind in the trees and a low, uneasy drone.
  ambience() {
    const { ctx } = this;
    const wind = ctx.createBufferSource();
    wind.buffer = this.brown;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    const gain = ctx.createGain();
    gain.gain.value = 0.22;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.12;
    lfo.connect(lfoGain).connect(gain.gain);
    wind.connect(filter).connect(gain).connect(this.master);
    wind.start();
    lfo.start();

    const drone = ctx.createGain();
    drone.gain.value = 0.025;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 220;
    drone.connect(droneFilter).connect(this.master);
    for (const freq of [55, 55.4, 82.4]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.connect(drone);
      osc.start();
    }
  }

  burst({ duration, type = 'lowpass', freq, freqEnd = freq, q = 1, gain, attack = 0.003, delay = 0 }) {
    if (!this.ctx) return;
    const { ctx } = this;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.white;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + duration + 0.05);
  }

  tone({ duration, type = 'sine', freq, freqEnd = freq, gain, delay = 0 }) {
    if (!this.ctx) return;
    const { ctx } = this;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  step() {
    this.burst({ duration: 0.07, freq: 700 + Math.random() * 300, freqEnd: 300, gain: 0.12 });
  }

  jump() {
    this.burst({ duration: 0.12, type: 'bandpass', freq: 900, freqEnd: 1600, q: 0.7, gain: 0.05 });
  }

  land(strength) {
    this.burst({ duration: 0.12, freq: 500, freqEnd: 120, gain: 0.15 + 0.25 * strength });
    this.tone({ duration: 0.15, freq: 90, freqEnd: 40, gain: 0.2 * strength });
  }

  snap() {
    this.burst({ duration: 0.09, type: 'highpass', freq: 2500, gain: 0.4 });
    this.tone({ duration: 0.12, type: 'square', freq: 1800, freqEnd: 600, gain: 0.06 });
    this.burst({ duration: 0.25, type: 'bandpass', freq: 3200, q: 12, gain: 0.15, delay: 0.02 });
  }

  death() {
    this.burst({ duration: 0.3, type: 'bandpass', freq: 1400, freqEnd: 300, q: 1.5, gain: 0.5 });
    this.tone({ duration: 0.25, freq: 120, freqEnd: 35, gain: 0.35 });
  }

  splash() {
    this.burst({ duration: 0.7, freq: 2400, freqEnd: 200, gain: 0.35, attack: 0.01 });
    this.burst({ duration: 0.9, type: 'bandpass', freq: 600, freqEnd: 150, q: 2, gain: 0.15, delay: 0.1 });
  }

  creak() {
    this.tone({ duration: 0.6, type: 'sawtooth', freq: 70, freqEnd: 45, gain: 0.05 });
  }

  stab() {
    this.burst({ duration: 0.12, type: 'bandpass', freq: 300, freqEnd: 2000, q: 1, gain: 0.25 });
    this.tone({ duration: 0.3, freq: 70, freqEnd: 30, gain: 0.5, delay: 0.08 });
    this.burst({ duration: 0.3, freq: 400, freqEnd: 80, gain: 0.3, delay: 0.08 });
  }
}
