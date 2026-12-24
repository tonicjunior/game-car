// ============================================================
//  CARGA FRÁGIL — configuração, utilidades e save
// ============================================================

// versão das regras/protocolo: os dois jogadores precisam ter a mesma
const GAME_VERSION = 5;

// Tamanho lógico da tela. Acompanha o formato da janela: deitado (desktop,
// celular na horizontal) ou em pé (celular na vertical).
let GAME_W = 1280;
let GAME_H = 720;
const Screen = {
  get portrait() {
    return GAME_H > GAME_W && GAME_W === 720;
  },
  // ampliação do mundo na corrida: em pé, afasta a câmera para dar para ver
  // o que vem pela frente
  get zoom() {
    return this.portrait ? 0.667 : 1;
  },
  pick() {
    const ar = window.innerWidth / Math.max(1, window.innerHeight);
    let w, h;
    if (ar < 0.75) {
      w = 720;
      h = Math.min(1600, 720 / ar);
    } else if (ar < 1.61) {
      w = 1160;
      h = 1160 / ar;
    } else {
      h = 720;
      w = Math.min(1680, 720 * ar);
    }
    return [Math.round(w), Math.round(h)];
  },
  // devolve true se o formato mudou
  apply() {
    const [w, h] = this.pick();
    if (Math.abs(w - GAME_W) < 12 && Math.abs(h - GAME_H) < 12) return false;
    GAME_W = w;
    GAME_H = h;
    return true;
  },
};
Screen.apply();

const LIVES = 3;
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
// amp: altura das colinas (começo, fim) | maxSlope: inclinação máxima
// ramp: tamanho dos saltos | bump: calombos extras perto do fim
const BIOMES = {
  campo: {
    key: "campo",
    name: "Campo Florido",
    length: 9000,
    amp: [60, 138],
    friction: 1,
    maxSlope: 0.54,
    ramp: 0.8,
    bump: 12,
    par: 31,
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
    length: 10500,
    amp: [75, 180],
    friction: 0.6,
    maxSlope: 0.485,
    ramp: 1,
    bump: 17,
    par: 36,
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
    length: 12000,
    amp: [92, 222],
    friction: 0.92,
    maxSlope: 0.7,
    ramp: 1.2,
    bump: 23,
    par: 44,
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
  vulcao: {
    key: "vulcao",
    name: "Vale do Vulcão",
    length: 13000,
    amp: [95, 234],
    friction: 0.92,
    maxSlope: 0.74,
    ramp: 1.27,
    bump: 25,
    par: 48,
    sky: [0x5b2a55, 0xf58a5a],
    sun: 0xffc27a,
    sunGlow: 0xff8a5a,
    cloud: 0x9a5a70,
    cloudShade: 0x74405f,
    far: 0x8a4560,
    near: 0x5f3350,
    top: 0xff8f3f,
    topLight: 0xffd45e,
    topDark: 0xd1452f,
    dirt: 0x5a4256,
    dirtDark: 0x473246,
    dirtDot: 0xff8a4a,
    drip: 2,
    deco: ["deadtree", "lavarock", "vent", "lavarock", "deadtree", "vent"],
    tufts: "tuftlava",
    ambient: "ember",
    ambientColors: [0xffd75e, 0xff9a3d, 0xf0605d],
    cargo: "pizza",
    cargoName: "Pizzas Quentinhas",
    sil: "volcano",
    music: { root: 57, bpm: 142 },
  },
  cidade: {
    key: "cidade",
    name: "Cidade da Noite",
    length: 14000,
    amp: [100, 245],
    friction: 0.95,
    maxSlope: 0.77,
    ramp: 1.33,
    bump: 27,
    par: 53,
    sky: [0x1d1f4a, 0x6a5aa8],
    sun: 0xfff3c4,
    sunGlow: 0xc9c4ff,
    moon: true, // lua e estrelas no lugar do sol
    cloud: 0x5a5596,
    cloudShade: 0x474380,
    far: 0x3f3f7a,
    near: 0x2b2c5c,
    top: 0x8f93bd,
    topLight: 0xd3d6f2,
    topDark: 0x5d608c,
    dirt: 0x474a78,
    dirtDark: 0x383a63,
    dirtDot: 0x6d70a6,
    drip: 1,
    deco: ["lamp", "hydrant", "nightbush", "lamp", "trash", "nightbush"],
    tufts: "tuftnight",
    ambient: "firefly",
    ambientColors: [0xfff07a, 0xb9e8ff, 0xffffff],
    birds: "bat",
    cargo: "fish",
    cargoName: "Aquário do Peixinho",
    sil: "city",
    music: { root: 59, bpm: 148 },
  },
};
const BIOME_ORDER = ["campo", "neve", "deserto", "vulcao", "cidade"];

// Cargas: tamanho físico (em pixels de mundo) e cores de pedacinhos ao quebrar
const CARGOS = {
  cake: { w: 40, h: 36, bits: [0xff9fbf, 0xfff1dc, 0xf6c46e, 0xe8364f] },
  gift: { w: 40, h: 40, bits: [0xe8475a, 0xffd75e, 0xff8a8a] },
  eggs: { w: 48, h: 32, bits: [0xfff3e0, 0xffd75e, 0xc98a4b] },
  pizza: { w: 48, h: 36, bits: [0xffd75e, 0xe8475a, 0xf6e2c0, 0x7fbf5a] },
  fish: { w: 48, h: 32, bits: [0x8fdcff, 0xd9f7ff, 0xff9a4d, 0xffffff] },
};

// Garagem: cada item troca o carrinho E o motorista. É só aparência: a física
// (peso, tamanho, motor) é a mesma para todos e fica em TRUCK e DRIVE.
// As chaves são as cores antigas, para quem já comprou não perder nada.
// A ordem da lista é a ordem da loja, do mais barato ao mais caro.
const TRUCK_COLORS = [
  { key: "rosa", name: "Fofomóvel", model: "classico", pet: "gato", driver: "Mingau, o gato", body: 0xf78fa7, dark: 0xd8668a, light: 0xffc4d2, hub: [0xe6e8f2, 0xa9adc4], price: 0 },
  { key: "laranja", name: "Buggy das Dunas", model: "buggy", pet: "raposa", driver: "Faísca, a raposa", body: 0xff9a4d, dark: 0xd96a2b, light: 0xffcf9f, hub: [0xffb066, 0xd96a2b], price: 30 },
  { key: "amarelo", name: "Táxi Caramelo", model: "taxi", pet: "cachorro", driver: "Caramelo, o vira-lata", body: 0xffd75e, dark: 0xe0a838, light: 0xfff0b0, hub: [0xffffff, 0x8a849c], price: 60 },
  { key: "verde", name: "Jipe do Brejo", model: "jipe", pet: "sapo", driver: "Brejeiro, o sapo", body: 0x7fbf5a, dark: 0x4c8a3c, light: 0xb9e58e, hub: [0x8a849c, 0x5d5670], price: 100 },
  { key: "roxo", name: "Bólido Uva", model: "corrida", pet: "coelho", driver: "Pipoca, a coelha", body: 0xa27bec, dark: 0x7450bd, light: 0xd6c2ff, hub: [0xffe27a, 0xe0a838], price: 150 },
  { key: "azul", name: "Sorveteria Polar", model: "sorvete", pet: "pinguim", driver: "Picolé, o pinguim", body: 0x6ec3f0, dark: 0x3f8fc6, light: 0xb9e8ff, hub: [0xffffff, 0xff9fbf], price: 220 },
  { key: "preto", name: "Morcegomóvel", model: "morcego", pet: "morcego", driver: "Noturno, o morcego", body: 0x55537d, dark: 0x35345a, light: 0x8d89c4, hub: [0xffd75e, 0xe0a838], price: 350 },
];
// tela de arte do caminhão e ponto dela que corresponde ao centro do chassi
const TRUCK_ART = { w: 40, h: 24, ox: 20, oy: 20 };
// quadros da animação de velocidade: mesma arte, com folga para rabo, asas, fogo...
const TURBO_ART = { w: 76, h: 48, ox: 38, oy: 34, frames: 4 };
// cabeça do motorista: 4 linhas para orelhas/chapéu + 9 de rosto
const PET_ART = { w: 12, h: 13, oy: 8.5 / 13 };
// Rastro que cada carrinho solta quando está muito rápido. at = ponto de
// saída (relativo ao centro do chassi), every = intervalo em ms.
const TRAILS = {
  rosa: { at: [-70, -10], every: 90, tex: "p_heart", cfg: { scale: { start: 2.6, end: 0.8 }, speedX: { min: -60, max: 0 }, speedY: { min: -70, max: -10 }, lifespan: 700 } },
  laranja: { at: [-52, 26], every: 26, tex: "p_dust", cfg: { scale: { start: 4.5, end: 0 }, speedX: { min: -200, max: -60 }, speedY: { min: -330, max: -120 }, gravityY: 620, lifespan: 650, tint: [0xffe0a0, 0xf4c27a, 0xe0a060] } },
  amarelo: { at: [-66, -4], every: 60, tex: "p_star", cfg: { scale: { start: 3, end: 0 }, rotate: { min: 0, max: 360 }, speedX: { min: -90, max: 0 }, speedY: { min: -70, max: 50 }, lifespan: 520, tint: [0xffd75e, 0xffffff, 0xff9a4d] } },
  verde: { at: [-52, 26], every: 32, tex: "p_px", cfg: { scale: { min: 2, max: 5 }, speedX: { min: -230, max: -40 }, speedY: { min: -360, max: -140 }, gravityY: 900, lifespan: 700, tint: [0x7a5236, 0x9a6b45, 0x5e8f3f] } },
  roxo: { at: [-122, 0], every: 34, tex: "p_smoke", cfg: { scale: { start: 2, end: 0 }, speedX: { min: -60, max: 0 }, speedY: { min: -30, max: 20 }, lifespan: 380, tint: [0xffe27a, 0xff9a3d, 0xf0605d] } },
  azul: { at: [-62, -30], every: 55, tex: "p_flake", cfg: { scale: { start: 2.6, end: 1 }, rotate: { min: 0, max: 360 }, speedX: { min: -80, max: 0 }, speedY: { min: -30, max: 70 }, lifespan: 800, tint: [0xffffff, 0xd9f7ff, 0xffc4d2] } },
  preto: { at: [-76, -20], every: 120, tex: "p_bat", cfg: { scale: { start: 2.6, end: 1.6 }, speedX: { min: -80, max: 20 }, speedY: { min: -160, max: -40 }, lifespan: 800 } },
};
const truckColor = (key) => TRUCK_COLORS.find((c) => c.key === key) || TRUCK_COLORS[0];

// ---------- física do caminhão ----------
const DRIVE = {
  accel: 0.045, // ganho de rotação por passo (na prática, o torque do motor)
  // a roda gira só isto a mais que o chão. É aderência, não limite: a
  // velocidade cresce enquanto o jogador segurar
  slip: 0.14,
  // resistência do ar: normal até dragFrom e some até dragTo (px/passo), para
  // a velocidade não ter teto enquanto o clique estiver segurado
  drag: 0.01,
  dragFrom: 6,
  dragTo: 12,
  airTorque: 0.0026, // controle de inclinação no ar
  airMax: 0.085,
  wheelieTorque: 0.0007, // empinada leve ao acelerar no chão
  brake: 0.93, // soltou o clique: a roda freia aos poucos
  brakeMin: 0.009,
  turboOn: 6.5, // velocidade em que começa a animação de cada carrinho...
  turboOff: 5.6, // ...e em que ela termina (folga para não ficar piscando)
  crackImpact: 4.4, // impacto (px/passo) a partir do qual a carga racha
};

// ---------- save (localStorage) ----------
const Save = {
  key: "cargafragil_v1",
  data: null,
  defaults() {
    return {
      coins: 0,
      best2: {}, // recordes nas pistas sorteadas ("best" era das pistas fixas)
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
