// ============================================================
//  CARGA FRÁGIL — configuração, utilidades e save
// ============================================================

const GAME_W = 1280;
const GAME_H = 720;
const PX = 4; // 1 pixel de arte = 4 pixels de tela
const FONT = '"Silkscreen", "Courier New", monospace';

const COL = {
  ink: 0x3a2d3f,
  inkS: "#3a2d3f",
  white: 0xffffff,
  cream: 0xfff6e9,
  pink: 0xf78fa7,
  pinkD: 0xd8668a,
  blue: 0x6ec3f0,
  blueD: 0x3f8fc6,
  green: 0x7fdc8c,
  greenD: 0x45a95a,
  yellow: 0xffd75e,
  yellowD: 0xe0a838,
  red: 0xf0605d,
  redD: 0xc4403f,
  grey: 0xb9b4c7,
  greyD: 0x8a849c,
};

// Categorias de colisão (Matter)
const CAT = { GROUND: 0x0001, CAR: 0x0002, WHEEL: 0x0004, CARGO: 0x0008 };

// Limites verticais do terreno (mundo)
const TERRAIN = { BASE: 470, YMIN: 230, YMAX: 610, BOTTOM: 1500, STEP: 24 };

// ---------- utilidades ----------
const hex = (n) => "#" + (n >>> 0).toString(16).padStart(6, "0");
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

function shade(col, f) {
  // f>0 clareia, f<0 escurece
  let r = (col >> 16) & 255,
    g = (col >> 8) & 255,
    b = col & 255;
  if (f >= 0) {
    r += (255 - r) * f;
    g += (255 - g) * f;
    b += (255 - b) * f;
  } else {
    r *= 1 + f;
    g *= 1 + f;
    b *= 1 + f;
  }
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

function mixColor(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (
    (Math.round(lerp(ar, br, t)) << 16) |
    (Math.round(lerp(ag, bg, t)) << 8) |
    Math.round(lerp(ab, bb, t))
  );
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtTime(s) {
  if (s == null || !isFinite(s)) return "--:--.-";
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return String(m).padStart(2, "0") + ":" + r.toFixed(1).padStart(4, "0");
}

// ---------- mundos ----------
const BIOMES = {
  campo: {
    key: "campo",
    name: "Campo Florido",
    seed: 7,
    length: 9000,
    amp: [40, 135],
    friction: 1,
    slopeK: 2.6,
    ramp: 0.6,
    par: 27,
    sky: [0x5ec6f2, 0xb5ecfc],
    sun: 0xffe27a,
    sunGlow: 0xfff3b8,
    cloud: 0xffffff,
    cloudShade: 0xcdeffc,
    far: 0x9fdcc4,
    near: 0x6fc27d,
    top: 0x7ad65a,
    topLight: 0xb4f08a,
    topDark: 0x3f9b46,
    dirt: 0xf4c873,
    dirtDark: 0xe2a95e,
    dirtDot: 0xfde2a3,
    drip: 1,
    deco: ["tree", "tree", "bush", "flower", "flower2", "flower", "bush"],
    tufts: "tuft",
    ambient: "leaf",
    ambientColors: [0x8fd36a, 0xf7a8c0, 0xffffff, 0xffe27a],
    cargo: "cake",
    cargoName: "Bolo de Morango",
    sil: "round",
    music: { root: 60, bpm: 128 },
  },
  neve: {
    key: "neve",
    name: "Pico Nevado",
    seed: 21,
    length: 10500,
    amp: [55, 165],
    friction: 0.6,
    slopeK: 3.4,
    ramp: 0.85,
    par: 39,
    sky: [0x78c3ea, 0xd6f3fd],
    sun: 0xfff6d0,
    sunGlow: 0xffffff,
    cloud: 0xffffff,
    cloudShade: 0xd0eaf7,
    far: 0xbfe3f3,
    near: 0x93c9de,
    top: 0xeefcff,
    topLight: 0xffffff,
    topDark: 0x86ddd6,
    dirt: 0x3b4458,
    dirtDark: 0x30384a,
    dirtDot: 0x4b5670,
    drip: 2,
    deco: ["pine", "pine", "snowman", "crystal", "pine", "crystal"],
    tufts: "crystal",
    ambient: "snow",
    ambientColors: [0xffffff, 0xe6f7ff],
    cargo: "gift",
    cargoName: "Presente de Natal",
    sil: "pine",
    music: { root: 57, bpm: 120 },
  },
  deserto: {
    key: "deserto",
    name: "Dunas do Sol",
    seed: 33,
    length: 12000,
    amp: [65, 195],
    friction: 0.85,
    slopeK: 2.9,
    ramp: 1,
    par: 38,
    sky: [0xf48d6c, 0xffd69c],
    sun: 0xfff0a0,
    sunGlow: 0xffd2a0,
    cloud: 0xffe6d6,
    cloudShade: 0xf9b9a0,
    far: 0xeaa27c,
    near: 0xd8845f,
    top: 0xf8d68e,
    topLight: 0xffeebd,
    topDark: 0xdfa35c,
    dirt: 0xe8955a,
    dirtDark: 0xc9743f,
    dirtDot: 0xf4b07a,
    drip: 1,
    deco: ["cactus", "rock", "cactus2", "rock", "cactus"],
    tufts: "tuftdry",
    ambient: "sand",
    ambientColors: [0xffe6b0, 0xf4c27a],
    cargo: "eggs",
    cargoName: "Ovos Caipiras",
    sil: "mesa",
    music: { root: 62, bpm: 136 },
  },
};
const BIOME_ORDER = ["campo", "neve", "deserto"];

// Cargas: tamanho físico (em pixels de mundo) e cores de pedacinhos ao quebrar
const CARGOS = {
  cake: { w: 40, h: 36, bits: [0xff9fbf, 0xfff1dc, 0xf6c46e, 0xe8364f] },
  gift: { w: 40, h: 40, bits: [0xe8475a, 0xffd75e, 0xff8a8a] },
  eggs: { w: 48, h: 32, bits: [0xfff3e0, 0xffd75e, 0xc98a4b] },
};

const TRUCK_COLORS = [
  { key: "rosa", name: "Rosa Chiclete", body: 0xf78fa7, dark: 0xd8668a, light: 0xffc4d2, price: 0 },
  { key: "azul", name: "Azul Picolé", body: 0x6ec3f0, dark: 0x3f8fc6, light: 0xb9e8ff, price: 30 },
  { key: "verde", name: "Verde Menta", body: 0x7fdc8c, dark: 0x45a95a, light: 0xc6f5cb, price: 60 },
  { key: "amarelo", name: "Amarelo Pudim", body: 0xffd75e, dark: 0xe0a838, light: 0xfff0b0, price: 100 },
  { key: "roxo", name: "Roxo Uva", body: 0xb18cf0, dark: 0x7d5cc4, light: 0xdccbff, price: 150 },
  { key: "laranja", name: "Laranja Sorvete", body: 0xffa463, dark: 0xe07a3a, light: 0xffd2ad, price: 220 },
];
const truckColor = (key) => TRUCK_COLORS.find((c) => c.key === key) || TRUCK_COLORS[0];

// ---------- física do caminhão ----------
const DRIVE = {
  accel: 0.045, // ganho de rotação por passo (na prática, o torque do motor)
  maxSpin: 0.56, // rotação máxima (rad/passo)
  slip: 0.14, // patinagem máxima da roda sobre o chão (controle de tração)
  reverseSpin: 0.18,
  airTorque: 0.0026, // controle de inclinação no ar
  airMax: 0.085,
  wheelieTorque: 0.0007, // empinada leve ao acelerar no chão
  brake: 0.86,
  crackImpact: 5.8, // impacto (px/passo) a partir do qual a carga racha
};

// ---------- save (localStorage) ----------
const Save = {
  key: "cargafragil_v1",
  data: null,
  defaults() {
    return {
      coins: 0,
      best: {},
      stars: {},
      unlocked: 1,
      color: "rosa",
      owned: ["rosa"],
      muted: false,
      shake: true, // tremor da câmera (acessibilidade)
      nick: "",
    };
  },
  load() {
    try {
      this.data = Object.assign(this.defaults(), JSON.parse(localStorage.getItem(this.key) || "{}"));
    } catch (e) {
      this.data = this.defaults();
    }
    return this.data;
  },
  save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.data));
    } catch (e) {}
  },
  get(k) {
    if (!this.data) this.load();
    return this.data[k];
  },
  set(k, v) {
    if (!this.data) this.load();
    this.data[k] = v;
    this.save();
  },
  ghost(biome, value) {
    const k = this.key + "_ghost_" + biome;
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(k) || "null");
      localStorage.setItem(k, JSON.stringify(value));
    } catch (e) {
      return null;
    }
  },
};
Save.load();
