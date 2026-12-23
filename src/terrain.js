// ============================================================
//  Terreno: geração por semente, física, desenho pixelado,
//  decoração, moedas, checkpoints e casa do cliente
// ============================================================

const TerrainPaint = {
  hash(x, y) {
    let h = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  },
  // pinta um pedaço de chão e devolve a imagem
  chunk(scene, key, x0, cols, hf, B, bottom = TERRAIN.BOTTOM, depth = 10) {
    const tops = new Array(cols);
    let minY = Infinity;
    for (let c = 0; c < cols; c++) {
      const y = hf(x0 + c * PX + PX / 2);
      tops[c] = y;
      if (y < minY) minY = y;
    }
    const yTop = Math.floor((minY - 8) / PX) * PX;
    const rows = Math.max(4, Math.ceil((bottom - yTop) / PX));
    const [cv, g] = Art.mk(cols, rows);
    const img = g.createImageData(cols, rows);
    const d = img.data;
    const colOf = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    const P = {
      tl: colOf(B.topLight),
      t: colOf(B.top),
      td: colOf(B.topDark),
      dt: colOf(B.dirt),
      dd: colOf(B.dirtDark),
      dot: colOf(B.dirtDot),
    };
    const baseCol = Math.round(x0 / PX);
    for (let c = 0; c < cols; c++) {
      const wc = baseCol + c;
      const t = Math.round((tops[c] - yTop) / PX);
      const k = (wc >> 1) & 3;
      const drip = k === 0 ? 1 + B.drip : k === 2 ? B.drip : k === 1 ? 1 : 0;
      for (let r = Math.max(0, t); r < rows; r++) {
        const depthPx = r - t;
        let col;
        if (depthPx === 0) col = P.tl;
        else if (depthPx <= 3) col = P.t;
        else if (depthPx <= 3 + drip) col = P.td;
        else {
          const s = (depthPx + 5) % 22;
          if (s === 0 || s === 1) col = P.dd;
          else if (this.hash(wc, r) % 37 === 0) col = P.dot;
          else if (s === 2 && (wc & 3) === 0) col = P.dd;
          else col = P.dt;
        }
        const i = (r * cols + c) * 4;
        d[i] = col[0];
        d[i + 1] = col[1];
        d[i + 2] = col[2];
        d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    Art.add(scene, key, cv);
    return scene.add.image(x0, yTop, key).setOrigin(0, 0).setScale(PX).setDepth(depth);
  },
};

class Terrain {
  constructor(scene, B, seed, opts = {}) {
    this.scene = scene;
    this.B = B;
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.finishX = B.length;
    this.endX = this.finishX + 2400;
    this.x0 = -900;
    this.genControl();
    this.sample();
    if (!opts.noPhysics) this.physics();
    this.render();
    this.decorate();
    this.placeCoins();
    this.placeCheckpoints();
    this.placeFinish();
  }

  // ---------- geração ----------
  genControl() {
    const rng = this.rng,
      B = this.B,
      L = this.finishX;
    const T = TERRAIN;
    const pts = [
      { x: this.x0, y: T.BASE, m: "lin" },
      { x: 650, y: T.BASE, m: "lin" },
    ];
    let x = 650,
      y = T.BASE;
    const push = (dx, dy, m) => {
      x += dx;
      y = clamp(y + dy, T.YMIN, T.YMAX);
      pts.push({ x, y, m });
    };
    const cpTargets = [0.25, 0.5, 0.75].map((f) => f * L);
    this.checkpointXs = [];
    let lastRamp = 0;
    while (x < L - 900) {
      if (cpTargets.length && x >= cpTargets[0]) {
        cpTargets.shift();
        push(320, 0, "lin");
        this.checkpointXs.push(x - 170);
        continue;
      }
      const d = x / L;
      const amp = lerp(B.amp[0], B.amp[1], d);
      const K = B.slopeK || 2.6; // comprimento mínimo por altura (limita a inclinação)
      const r = rng();
      if (r < 0.5) {
        // colina suave
        const dy = (rng() * 2 - 1) * amp;
        const len = Math.max(200 + rng() * 220, Math.abs(dy) * K);
        push(len, dy, "cos");
      } else if (r < 0.7 && d > 0.05 && x - lastRamp > 700) {
        // rampa de salto
        const R = B.ramp || 1;
        const h = (40 + rng() * 30 + 40 * d) * R;
        push(Math.max(120 + rng() * 40, h * 1.6), -h, "lin");
        const drop = h + (40 + rng() * 60) * R;
        push(Math.max(170 + rng() * 60, drop * (1.7 + (1 - R) * 1.8)), drop, "cos");
        push(180 + rng() * 80, (rng() - 0.5) * 30, "cos");
        lastRamp = x;
      } else if (r < 0.84) {
        // calombos
        const n = 3 + Math.floor(rng() * 3);
        const bh = 12 + rng() * 8 + 18 * d;
        for (let i = 0; i < n; i++) push(Math.max(90 + rng() * 30, bh * K * 1.1), (i % 2 ? 1 : -1) * bh, "cos");
      } else if (r < 0.92) {
        // vale
        const dv = 50 + rng() * amp;
        push(Math.max(180, dv * K), dv, "cos");
        push(Math.max(180, dv * K), -dv, "cos");
      } else {
        push(220 + rng() * 120, 0, "lin");
      }
    }
    // reta final até a casa
    push(Math.max(250, L - 260 - x), 0, "cos");
    push(this.endX - x + 200, 0, "lin");
    this.pts = pts;
  }

  rawHeight(x) {
    const p = this.pts;
    if (x <= p[0].x) return p[0].y;
    let lo = 0,
      hi = p.length - 1;
    if (x >= p[hi].x) return p[hi].y;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (p[mid].x <= x) lo = mid;
      else hi = mid;
    }
    const a = p[lo],
      b = p[hi];
    const t = (x - a.x) / (b.x - a.x);
    if (b.m === "lin") return lerp(a.y, b.y, t);
    const k = (1 - Math.cos(t * Math.PI)) * 0.5;
    return lerp(a.y, b.y, k);
  }

  sample() {
    const st = TERRAIN.STEP;
    const n = Math.ceil((this.endX - this.x0) / st) + 2;
    this.ys = new Float32Array(n);
    for (let i = 0; i < n; i++) this.ys[i] = this.rawHeight(this.x0 + i * st);
  }

  groundY(x) {
    const st = TERRAIN.STEP;
    const f = (x - this.x0) / st;
    let i = Math.floor(f);
    if (i < 0) return this.ys[0];
    if (i >= this.ys.length - 1) return this.ys[this.ys.length - 1];
    return lerp(this.ys[i], this.ys[i + 1], f - i);
  }

  slopeAt(x) {
    return (this.groundY(x + 10) - this.groundY(x - 10)) / 20;
  }

  // ---------- física: retângulos estáticos ao longo da linha ----------
  physics() {
    const s = this.scene,
      st = TERRAIN.STEP,
      ys = this.ys,
      n = ys.length;
    const Tk = 70;
    const B = this.B;
    const opts = {
      isStatic: true,
      label: "ground",
      friction: B.friction,
      frictionStatic: B.friction < 0.6 ? 0.25 : 1,
      restitution: 0,
      collisionFilter: { category: CAT.GROUND, mask: 0xffff },
    };
    let a = 0;
    this.bodyCount = 0;
    while (a < n - 1) {
      const ang0 = Math.atan2(ys[a + 1] - ys[a], st);
      let b = a + 1;
      while (b < n - 1 && b - a < 14 && Math.abs(Math.atan2(ys[b + 1] - ys[b], st) - ang0) < 0.006) b++;
      const x1 = this.x0 + a * st,
        y1 = ys[a],
        x2 = this.x0 + b * st,
        y2 = ys[b];
      const dx = x2 - x1,
        dy = y2 - y1,
        len = Math.hypot(dx, dy);
      const nx = -dy / len,
        ny = dx / len;
      const cx = (x1 + x2) / 2 + (nx * Tk) / 2,
        cy = (y1 + y2) / 2 + (ny * Tk) / 2;
      s.matter.add.rectangle(cx, cy, len + 3, Tk, Object.assign({ angle: Math.atan2(dy, dx) }, opts));
      this.bodyCount++;
      a = b;
    }
    // paredes invisíveis
    s.matter.add.rectangle(this.x0 + 20, 0, 40, 3000, Object.assign({}, opts));
    s.matter.add.rectangle(this.endX - 40, 0, 40, 3000, Object.assign({}, opts));
  }

  // ---------- desenho ----------
  render() {
    const cols = 128;
    const span = cols * PX;
    this.chunks = [];
    let i = 0;
    for (let x = this.x0; x < this.endX; x += span, i++) {
      this.chunks.push(TerrainPaint.chunk(this.scene, "chunk_" + i, x, cols, (xx) => this.groundY(xx), this.B));
    }
  }

  nearSpecial(x, pad) {
    if (this.checkpointXs.some((c) => Math.abs(c - x) < pad)) return true;
    if (x > this.finishX - 160 && x < this.finishX + 620) return true;
    return x < 420;
  }

  decorate() {
    const s = this.scene,
      B = this.B,
      rng = mulberry32(this.seed * 7 + 1);
    this.decos = [];
    let x = 120;
    while (x < this.endX - 200) {
      x += 70 + rng() * 210;
      if (this.nearSpecial(x, 110)) continue;
      if (Math.abs(this.slopeAt(x)) > 0.45) continue;
      const type = B.deco[Math.floor(rng() * B.deco.length)];
      const sink = type === "tree" || type === "pine" ? 10 : type === "snowman" ? 8 : 6;
      const img = s.add
        .image(x, this.groundY(x) + sink, type)
        .setOrigin(0.5, 1)
        .setScale(PX * (type === "tree" || type === "pine" ? 0.85 + rng() * 0.35 : 1))
        .setDepth(5)
        .setFlipX(rng() < 0.5);
      if (type === "tree" || type === "pine" || type === "flower" || type === "flower2" || type === "cactus2")
        s.tweens.add({
          targets: img,
          angle: { from: -1.6, to: 1.6 },
          duration: 1400 + rng() * 900,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
          delay: rng() * 1000,
        });
      if (type === "crystal")
        s.tweens.add({ targets: img, alpha: 0.6, duration: 600 + rng() * 600, yoyo: true, repeat: -1, delay: rng() * 800 });
      this.decos.push(img);
    }
    // tufos na frente do caminhão
    x = 200;
    while (x < this.endX - 200) {
      x += 90 + rng() * 260;
      if (x > this.finishX - 100 && x < this.finishX + 560) continue;
      s.add
        .image(x, this.groundY(x) + 3, B.tufts)
        .setOrigin(0.5, 1)
        .setScale(PX)
        .setDepth(30)
        .setFlipX(rng() < 0.5);
    }
  }

  placeCoins() {
    const s = this.scene,
      rng = mulberry32(this.seed * 13 + 5);
    this.coins = [];
    let x = 760;
    while (x < this.finishX - 400) {
      x += 380 + rng() * 460;
      const n = 3 + Math.floor(rng() * 3);
      const arc = Math.abs(this.slopeAt(x)) < 0.15 && rng() < 0.35;
      for (let k = 0; k < n; k++) {
        const cx = x + k * 46;
        const lift = arc ? Math.sin((k / (n - 1)) * Math.PI) * 60 : 0;
        const cy = this.groundY(cx) - 58 - lift;
        const img = s.add.image(cx, cy, "coin").setScale(PX).setDepth(15);
        s.tweens.add({ targets: img, scaleX: PX * 0.15, duration: 420, yoyo: true, repeat: -1, delay: k * 90, ease: "Sine.easeInOut" });
        s.tweens.add({ targets: img, y: cy - 6, duration: 800, yoyo: true, repeat: -1, delay: k * 90, ease: "Sine.easeInOut" });
        this.coins.push({ x: cx, y: cy, img, taken: false });
      }
      x += n * 46;
    }
    this.totalCoins = this.coins.length;
  }

  placeCheckpoints() {
    const s = this.scene;
    this.checkpoints = this.checkpointXs.map((x) => {
      const gy = this.groundY(x);
      const pole = s.add.image(x, gy + 6, "pole").setOrigin(0.5, 1).setScale(PX).setDepth(6);
      const topY = gy + 6 - 24 * PX;
      const cloth = s.add.image(x + 2, topY + 4 * PX, "cloth_off").setOrigin(0, 0).setScale(PX).setDepth(6);
      s.tweens.add({ targets: cloth, scaleY: PX * 0.8, scaleX: PX * 0.92, duration: 500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      return { x, y: gy, pole, cloth, reached: false };
    });
  }

  placeFinish() {
    const s = this.scene,
      F = this.finishX;
    const gy = this.groundY(F);
    this.finishY = gy;
    // linha de chegada xadrez no chão
    const g = s.add.graphics().setDepth(11);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        g.fillStyle((r + c) % 2 ? 0xffffff : COL.ink, 1);
        g.fillRect(F - 8 + c * 4, gy + r * 4, 4, 4);
      }
    // postes e fita (pseudo 3D: um atrás, outro na frente)
    this.postBack = s.add.image(F - 6, gy + 4, "post").setOrigin(0.5, 1).setScale(PX).setDepth(6);
    this.postFront = s.add.image(F + 6, gy + 18, "post").setOrigin(0.5, 1).setScale(PX).setDepth(31);
    this.ribbons = [0, 1].map((i) =>
      s.add
        .image(F + (i ? 6 : -6), gy - 54 + (i ? 14 : 0), "ribbon")
        .setOrigin(i ? 1 : 0, 0.5)
        .setScale(PX * 0.5, PX)
        .setDepth(i ? 31 : 6)
        .setAngle(i ? 250 : 70)
    );
    // casa, caixa de correio e cliente
    const hx = F + 420;
    this.house = s.add.image(hx, this.groundY(hx) + 8, "house").setOrigin(0.5, 1).setScale(PX).setDepth(6);
    s.add
      .image(F + 230, this.groundY(F + 230) + 6, "mailbox")
      .setOrigin(0.5, 1)
      .setScale(PX)
      .setDepth(6);
    this.client = s.add
      .sprite(F + 290, this.groundY(F + 290) + 6, "client0")
      .setOrigin(0.5, 1)
      .setScale(PX)
      .setDepth(7)
      .play("client_wave");
    this.clientHeart = s.add
      .image(this.client.x, this.client.y - 64, "p_heart")
      .setScale(PX * 0.8)
      .setDepth(8)
      .setAlpha(0);
    // fumaça da chaminé
    const cx = hx + 11 * PX,
      cy = this.house.y - 32 * PX;
    s.add
      .particles(cx, cy, "p_smoke", {
        speedY: { min: -40, max: -25 },
        speedX: { min: 5, max: 20 },
        scale: { start: 2, end: 6 },
        alpha: { start: 0.7, end: 0 },
        lifespan: 3000,
        frequency: 500,
        tint: 0xffffff,
      })
      .setDepth(5);
  }
}
