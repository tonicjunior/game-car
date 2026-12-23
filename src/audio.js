// ============================================================
//  Áudio sintetizado (WebAudio) — efeitos, motor e música chiptune
// ============================================================

const Sfx = {
  ctx: null,
  master: null,
  sfxBus: null,
  musicBus: null,
  muted: Save.get("muted"),
  engine: null,
  music: null,

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended" && !document.hidden) this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    // limitador: vários efeitos juntos (batida + quebra + moeda) não estouram
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -10;
    lim.knee.value = 6;
    lim.ratio.value = 12;
    lim.attack.value = 0.003;
    lim.release.value = 0.25;
    this.master.connect(lim);
    lim.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.55;
    this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.22;
    this.musicBus.connect(this.master);
    this._noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (this._pendingMusic) this.playMusic(this._pendingMusic);
  },

  setMuted(m) {
    this.muted = m;
    Save.set("muted", m);
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.05);
  },

  tone(freq, dur = 0.1, type = "square", vol = 0.3, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  noise(dur = 0.2, vol = 0.3, freq = 1200, delay = 0, type = "lowpass") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this._noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  },

  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case "click":
        this.tone(880, 0.05, "square", 0.15);
        this.tone(1320, 0.05, "square", 0.1, null, 0.04);
        break;
      case "hover":
        this.tone(660, 0.03, "square", 0.06);
        break;
      case "coin":
        this.tone(988, 0.06, "square", 0.16);
        this.tone(1319, 0.14, "square", 0.16, null, 0.06);
        break;
      case "beep":
        this.tone(523, 0.16, "square", 0.22);
        break;
      case "go":
        this.tone(1046, 0.4, "square", 0.22);
        this.tone(523, 0.4, "triangle", 0.25);
        break;
      case "land":
        this.noise(0.14, 0.35, 380);
        this.tone(110, 0.1, "triangle", 0.3, 60);
        break;
      case "bigland":
        this.noise(0.25, 0.5, 300);
        this.tone(90, 0.18, "triangle", 0.4, 40);
        break;
      case "crash":
        this.noise(0.5, 0.6, 900);
        this.tone(320, 0.45, "sawtooth", 0.18, 50);
        this.tone(200, 0.3, "square", 0.12, 40, 0.08);
        break;
      case "break":
        for (let i = 0; i < 4; i++) this.tone(1800 + Math.random() * 1200, 0.05, "square", 0.08, 600, i * 0.035);
        this.noise(0.2, 0.3, 3000, 0, "highpass");
        break;
      case "checkpoint":
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, "square", 0.15, null, i * 0.07));
        break;
      case "jump":
        this.tone(300, 0.15, "square", 0.12, 600);
        break;
      case "wow":
        this.tone(660, 0.08, "square", 0.12);
        this.tone(880, 0.08, "square", 0.12, null, 0.08);
        this.tone(1320, 0.14, "square", 0.12, null, 0.16);
        break;
      case "star":
        this.tone(784, 0.08, "square", 0.16);
        this.tone(1175, 0.2, "square", 0.16, null, 0.07);
        break;
      case "win": {
        const n = [523, 659, 784, 1046, 784, 1046, 1318];
        n.forEach((f, i) => this.tone(f, i === n.length - 1 ? 0.5 : 0.12, "square", 0.17, null, i * 0.1));
        n.forEach((f, i) => this.tone(f / 2, 0.12, "triangle", 0.2, null, i * 0.1));
        break;
      }
      case "lose": {
        const n = [523, 494, 466, 440];
        n.forEach((f, i) => this.tone(f, i === 3 ? 0.6 : 0.2, "square", 0.15, i === 3 ? 330 : null, i * 0.2));
        break;
      }
      case "pop":
        this.tone(400, 0.08, "square", 0.12, 900);
        break;
      case "ribbon":
        this.noise(0.15, 0.3, 2500, 0, "highpass");
        this.tone(700, 0.2, "triangle", 0.2, 1400);
        break;
      case "error":
        this.tone(200, 0.15, "square", 0.15);
        this.tone(150, 0.2, "square", 0.15, null, 0.12);
        break;
    }
  },

  // ---------- motor ----------
  startEngine() {
    if (!this.ctx || this.engine) return;
    const o = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = "sawtooth";
    o2.type = "square";
    o.frequency.value = 55;
    o2.frequency.value = 27.5;
    f.type = "lowpass";
    f.frequency.value = 400;
    g.gain.value = 0.0001;
    o.connect(f);
    o2.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    o.start();
    o2.start();
    this.engine = { o, o2, f, g };
  },
  setEngine(throttle, speed) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const base = 50 + speed * 9 + throttle * 25;
    this.engine.o.frequency.setTargetAtTime(base, t, 0.08);
    this.engine.o2.frequency.setTargetAtTime(base / 2, t, 0.08);
    this.engine.f.frequency.setTargetAtTime(300 + throttle * 500 + speed * 40, t, 0.1);
    this.engine.g.gain.setTargetAtTime(0.05 + throttle * 0.09, t, 0.1);
  },
  stopEngine() {
    if (!this.engine) return;
    const e = this.engine;
    this.engine = null;
    const t = this.ctx.currentTime;
    e.g.gain.setTargetAtTime(0.0001, t, 0.05);
    e.o.stop(t + 0.3);
    e.o2.stop(t + 0.3);
  },

  // ---------- música ----------
  // progressão I - vi - IV - V com arpejos alegres
  playMusic(opts) {
    if (!this.ctx) {
      this._pendingMusic = opts;
      return;
    }
    const id = opts.root + ":" + opts.bpm + ":" + (opts.calm ? 1 : 0);
    if (this.music && this.music.id === id) return;
    this.stopMusic();
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const root = opts.root;
    const chords = [
      [0, 4, 7],
      [-3, 0, 4],
      [-7, -3, 0],
      [-5, -1, 2],
    ];
    const leadPat = [0, 1, 2, 1, 3, 2, 1, 2, 0, 2, 1, 3, 2, 1, 2, 1];
    const leadHit = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0];
    const melody = [12, null, 14, 16, null, 19, 16, null, 14, null, 12, 11, 12, null, null, null];
    const step = 60 / opts.bpm / 4;
    const state = { id, next: this.ctx.currentTime + 0.1, i: 0, timer: null };
    const note = (m, t, dur, type, vol) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = mtof(m);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    const hat = (t) => {
      const s = this.ctx.createBufferSource();
      s.buffer = this._noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 7000;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      s.connect(f);
      f.connect(g);
      g.connect(this.musicBus);
      s.start(t, Math.random() * 0.5);
      s.stop(t + 0.05);
    };
    const tick = () => {
      while (state.next < this.ctx.currentTime + 0.15) {
        const s = state.i % 16;
        const bar = Math.floor(state.i / 16) % 4;
        const phrase = Math.floor(state.i / 64) % 2;
        const ch = chords[bar];
        const t = state.next;
        // baixo
        if (s % 4 === 0) note(root - 24 + ch[0] + (s === 8 ? 7 : 0), t, step * 3, "triangle", 0.5);
        // arpejo
        if (leadHit[s] && !opts.calm) {
          const idx = leadPat[s];
          const m = idx === 3 ? ch[0] + 12 : ch[idx];
          note(root + m, t, step * 0.9, "square", 0.12);
        }
        if (opts.calm && s % 2 === 0) note(root + ch[(s / 2) % 3], t, step * 1.8, "triangle", 0.25);
        // melodia na segunda frase
        if (phrase === 1 && !opts.calm) {
          const mm = melody[s];
          if (mm != null) note(root + mm + ch[0] - (bar === 1 ? 0 : 0), t, step * 1.6, "square", 0.09);
        }
        if (s % 4 === 2) hat(t);
        state.next += step;
        state.i++;
      }
    };
    state.timer = setInterval(tick, 40);
    tick();
    this.music = state;
  },
  stopMusic() {
    if (this.music) {
      clearInterval(this.music.timer);
      this.music = null;
    }
    this._pendingMusic = null;
  },
};

// aba oculta: silencia tudo (motor e música não ficam tocando no fundo)
document.addEventListener("visibilitychange", () => {
  if (!Sfx.ctx) return;
  if (document.hidden) Sfx.ctx.suspend();
  else Sfx.ctx.resume();
});
