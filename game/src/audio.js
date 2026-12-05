export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.ambientNodes = [];
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;
    this.master.connect(this.context.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.context.currentTime, 0.03);
    }
    return this.muted;
  }

  startAmbient() {
    if (!this.context || !this.master) return;
    const gain = this.context.createGain();
    gain.gain.value = 0.025;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    [55, 82.5, 110].forEach((frequency, index) => {
      const osc = this.context.createOscillator();
      osc.type = index === 2 ? 'triangle' : 'sine';
      osc.frequency.value = frequency;
      osc.detune.value = index * 3 - 3;
      osc.connect(filter);
      osc.start();
      this.ambientNodes.push(osc);
    });
    filter.connect(gain);
    gain.connect(this.master);
    this.ambientNodes.push(gain, filter);
  }

  tone(frequency, duration = 0.16, type = 'sine', volume = 0.12, delay = 0, slideTo = null) {
    if (!this.context || !this.master || this.muted) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  click() {
    this.tone(620, 0.07, 'triangle', 0.05);
  }

  course() {
    this.tone(440, 0.12, 'sine', 0.07, 0, 660);
  }

  scan() {
    this.tone(740, 0.22, 'sine', 0.055, 0, 1180);
    this.tone(1180, 0.18, 'triangle', 0.035, 0.12, 1560);
  }

  discovery() {
    [523.25, 659.25, 783.99, 1046.5].forEach((note, index) => {
      this.tone(note, 0.34, 'triangle', 0.085, index * 0.09);
    });
  }

  pickup() {
    this.tone(880, 0.12, 'triangle', 0.07, 0, 1320);
  }

  dock() {
    this.tone(196, 0.28, 'sine', 0.1, 0, 147);
    this.tone(392, 0.22, 'triangle', 0.06, 0.1);
  }

  alarm() {
    this.tone(220, 0.18, 'sawtooth', 0.045, 0, 174);
  }

  victory() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((note, index) => {
      this.tone(note, 0.52, 'triangle', 0.09, index * 0.13);
    });
  }
}
