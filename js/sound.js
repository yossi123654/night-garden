// The garden's sound: a slow pad, wind that follows the breeze you stir, and a soft bell
// for every bloom. Silent until the sound button is pressed.
class Sound {
  constructor() { this.on = false; }
  start() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    const ac = this.ac = new Ctx(), out = this.out = ac.createGain(), squash = ac.createDynamicsCompressor();
    out.gain.value = 0;
    out.connect(squash).connect(ac.destination);

    // A made-up valley to echo in: noise that fades over four seconds
    const len = ac.sampleRate * 4 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * lerp(.5, .08, i / len); d[i] = low * (1 - i / len) ** 2.6; }
    }
    const room = ac.createConvolver(), wet = ac.createGain();
    room.buffer = ir; wet.gain.value = .85;
    room.connect(wet).connect(out);
    this.bus = ac.createGain();
    this.bus.connect(out); this.bus.connect(room);

    // Wind
    const nb = ac.createBuffer(1, ac.sampleRate * 5 | 0, ac.sampleRate), n = nb.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n.length; i++) { b = (b + .03 * (Math.random() * 2 - 1)) / 1.03; n[i] = b * 4; }
    for (let i = 0, k = ac.sampleRate / 2 | 0; i < k; i++) n[n.length - k + i] = lerp(n[n.length - k + i], n[i], i / k);
    const wind = ac.createBufferSource();
    wind.buffer = nb; wind.loop = true; wind.loopStart = .5;
    this.windTone = ac.createBiquadFilter(); this.windTone.type = 'bandpass'; this.windTone.frequency.value = 380; this.windTone.Q.value = .6;
    this.windGain = ac.createGain(); this.windGain.gain.value = .1;
    wind.connect(this.windTone).connect(this.windGain).connect(out);
    wind.start();

    // Pad: three voices that drift between chords
    const soft = ac.createBiquadFilter(), pg = ac.createGain();
    soft.type = 'lowpass'; soft.frequency.value = 620; pg.gain.value = .05;
    soft.connect(pg); pg.connect(out); pg.connect(room);
    this.pad = [0, 1, 2].map(i => [-4, 5].map(cents => {
      const o = ac.createOscillator();
      o.type = 'triangle'; o.detune.value = cents + i; o.connect(soft); o.start();
      return o;
    }));
    this.chord = -1;
    this.drift();
    return true;
  }
  drift() {
    const chords = [[50, 57, 66], [47, 57, 62], [43, 55, 62], [45, 57, 64]];
    this.chord = (this.chord + 1) % chords.length;
    this.pad.forEach((v, i) => v.forEach(o => o.frequency.setTargetAtTime(440 * 2 ** ((chords[this.chord][i] - 69) / 12), this.ac.currentTime, this.chord ? 1.6 : .01)));
    this.nextChord = this.ac.currentTime + 13;
  }
  toggle() {
    if (!this.ac && !this.start()) return false;
    this.on = !this.on;
    this.ac.resume?.()?.catch?.(() => {});
    this.out.gain.setTargetAtTime(this.on ? .85 : 0, this.ac.currentTime, this.on ? .7 : .15);
    clearTimeout(this.rest);
    if (!this.on) this.rest = setTimeout(() => this.ac.suspend(), 1200);
    return this.on;
  }
  // Rest while the page is hidden; come back after that, or after a phone call.
  rouse(awake) {
    if (!this.on) return;
    if (!awake) this.ac.suspend();
    else if (this.ac.state !== 'running') this.ac.resume()?.catch?.(() => {});
  }
  // x runs 0..1 across the garden and picks the note; every note suits every other.
  bell(x, vel = .5, wet = false) {
    if (!this.on) return;
    const ac = this.ac, t = ac.currentTime + .01, scale = [0, 2, 4, 7, 9], n = Math.round(clamp(x) * 13);
    const f = 440 * 2 ** ((62 + 12 * (n / 5 | 0) + scale[n % 5] - 69) / 12) * (wet ? .5 : 1);
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    if (pan.pan) pan.pan.value = clamp(x * 1.4 - .7, -.7, .7);
    pan.connect(this.bus);
    for (const [ratio, amp, dur] of wet ? [[1, .5, 1.6], [2.01, .12, .6]] : [[1, .34, 2.8], [2, .1, 1.7], [3.01, .045, 1], [5.4, .02, .35]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(f * ratio * (wet ? 1.5 : 1), t);
      if (wet) o.frequency.exponentialRampToValueAtTime(f * ratio, t + .09);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp * vel, t + .012);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(pan);
      o.start(t); o.stop(t + dur + .05);
      if (ratio === 1) o.onended = () => pan.disconnect();
    }
  }
  breathe(strength) {
    if (!this.on) return;
    const t = this.ac.currentTime;
    this.windGain.gain.setTargetAtTime(.07 + clamp(strength) * .4, t, .25);
    this.windTone.frequency.setTargetAtTime(330 + clamp(strength) * 620, t, .3);
    if (t > this.nextChord) this.drift();
  }
}
