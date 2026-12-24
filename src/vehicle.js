// ============================================================
//  Caminhão: visual (TruckView), física (Truck) e oponente/fantasma
// ============================================================

// Pontos de projeto (relativos ao centro do chassi, em pixels de mundo)
const TRUCK = {
  wheels: [
    { x: -40, y: 14 },
    { x: 40, y: 14 },
  ],
  head: { x: 36, y: -38 },
  wheelR: 18,
  cargoX: -20,
  bedY: -8,
};

// põe num sprite a carroceria normal (frame null) ou um quadro da animação de
// velocidade, sempre girando em torno do centro do chassi
function setTruckArt(img, key, frame = null) {
  const A = frame == null ? TRUCK_ART : TURBO_ART;
  img.setTexture(frame == null ? "truck_" + key : `turbo_${key}_${frame}`).setOrigin(A.ox / A.w, A.oy / A.h);
}

class TruckView {
  constructor(scene, colorKey, cargoKey, depth = 18, alpha = 1) {
    this.scene = scene;
    this.key = truckColor(colorKey).key;
    this.depth = depth;
    this.solid = alpha === 1; // o fantasma não solta rastro
    this.turbo = false;
    this.turboT = this.trailT = 0;
    this.turboF = null;
    this.trail = null;
    this.pet = truckColor(colorKey).pet;
    this.head = scene.add.image(0, 0, `pet_${this.pet}_n`).setOrigin(0.5, PET_ART.oy).setScale(PX).setDepth(depth);
    this.body = scene.add
      .image(0, 0, "truck_" + colorKey)
      .setOrigin(TRUCK_ART.ox / TRUCK_ART.w, TRUCK_ART.oy / TRUCK_ART.h)
      .setScale(PX)
      .setDepth(depth + 1);
    this.cargo = cargoKey ? scene.add.image(0, 0, "cargo_" + cargoKey).setScale(PX).setDepth(depth + 0.5) : null;
    this.wheels = [0, 1].map(() => scene.add.image(0, 0, "wheel_" + colorKey).setScale(PX).setDepth(depth + 2));
    this.all = [this.head, this.body, this.wheels[0], this.wheels[1]];
    if (this.cargo) this.all.push(this.cargo);
    this.all.forEach((o) => o.setAlpha(alpha));
    this.face = "n";
    this.headBob = 0;
    this.squash = 1;
  }
  setFace(f) {
    if (f !== this.face) {
      this.face = f;
      this.head.setTexture(`pet_${this.pet}_${f}`);
    }
  }
  // animação própria de cada carrinho quando ele está muito rápido.
  // Só visual: chamado a cada quadro com a velocidade em px/passo
  setSpeed(speed, dt) {
    this.turbo = speed > (this.turbo ? DRIVE.turboOff : DRIVE.turboOn);
    this.turboT = this.turbo ? this.turboT + dt : 0;
    const f = this.turbo ? Math.floor(this.turboT / 75) % TURBO_ART.frames : null;
    if (f !== this.turboF) {
      this.turboF = f;
      setTruckArt(this.body, this.key, f);
    }
    if (!this.turbo || !this.solid) return;
    this.trailT -= dt;
    if (this.trailT > 0) return;
    const T = TRAILS[this.key];
    this.trailT = T.every;
    if (!this.trail) this.trail = this.scene.add.particles(0, 0, T.tex, Object.assign({ alpha: { start: 0.95, end: 0 }, emitting: false }, T.cfg)).setDepth(this.depth - 1);
    const b = this.body,
      c = Math.cos(b.rotation),
      s = Math.sin(b.rotation);
    this.trail.emitParticleAt(b.x + T.at[0] * c - T.at[1] * s, b.y + T.at[0] * s + T.at[1] * c);
  }
  // pose a partir do centro de projeto (x,y,a)
  pose(x, y, a, wheelPos, wheelAng, cx, cy, ca) {
    const cos = Math.cos(a),
      sin = Math.sin(a);
    const L = (px, py) => [x + px * cos - py * sin, y + px * sin + py * cos];
    const sq = this.squash;
    this.body.setPosition(x, y).setRotation(a);
    this.body.scaleY = PX * sq;
    this.body.scaleX = PX * (2 - sq);
    const hp = L(TRUCK.head.x, TRUCK.head.y + this.headBob + (1 - sq) * 40);
    this.head.setPosition(hp[0], hp[1]).setRotation(a);
    for (let i = 0; i < 2; i++) {
      const wp = wheelPos ? wheelPos[i] : L(TRUCK.wheels[i].x, TRUCK.wheels[i].y);
      this.wheels[i].setPosition(wp[0], wp[1]).setRotation(wheelAng[i]);
    }
    if (this.cargo && cx != null) this.cargo.setPosition(cx, cy).setRotation(ca);
  }
  setVisible(v) {
    this.all.forEach((o) => o.setVisible(v));
  }
  destroy() {
    this.all.forEach((o) => o.destroy());
    if (this.trail) this.trail.destroy();
  }
}

class Truck {
  constructor(scene, x, y, colorKey, cargoKey) {
    const M = Phaser.Physics.Matter.Matter;
    this.M = M;
    this.scene = scene;
    this.cargoKey = cargoKey;
    this.cg = CARGOS[cargoKey];
    const group = M.Body.nextGroup(true);
    const filt = { group, category: CAT.CAR, mask: CAT.GROUND | CAT.CARGO };
    const po = (o) => Object.assign({ density: 0.0016, friction: 0.7, frictionStatic: 0.8, restitution: 0, collisionFilter: filt }, o);
    const chassis = M.Bodies.rectangle(x, y, 128, 16, po({ label: "chassis", chamfer: { radius: [2, 2, 6, 6] } }));
    const rail = M.Bodies.rectangle(x - 60, y - 16, 8, 16, po({ label: "rail" }));
    const cab = M.Bodies.rectangle(x + 38, y - 16, 44, 16, po({ label: "cab" }));
    const board = M.Bodies.rectangle(x + 15, y - 28, 6, 40, po({ label: "board", density: 0.0008 }));
    const head = M.Bodies.circle(x + TRUCK.head.x, y + TRUCK.head.y, 15, po({ label: "head", density: 0.0004 }));
    this.body = M.Body.create({ parts: [chassis, rail, cab, board, head], collisionFilter: filt, label: "truck" });
    scene.matter.world.add(this.body);
    this.off = { x: x - this.body.position.x, y: y - this.body.position.y };

    this.wheels = TRUCK.wheels.map((w) => {
      const b = M.Bodies.circle(x + w.x, y + w.y, TRUCK.wheelR, {
        label: "wheel",
        density: 0.0012,
        friction: 1,
        frictionStatic: 0.7,
        restitution: 0.02,
        collisionFilter: { group, category: CAT.WHEEL, mask: CAT.GROUND },
      });
      scene.matter.world.add(b);
      return b;
    });
    this.axles = this.wheels.map((w, i) =>
      scene.matter.add.constraint(this.body, w, 0, 0.32, {
        pointA: { x: TRUCK.wheels[i].x + this.off.x, y: TRUCK.wheels[i].y + this.off.y },
        damping: 0.18,
      })
    );
    const cg = this.cg;
    this.cargo = M.Bodies.rectangle(x + TRUCK.cargoX, y + TRUCK.bedY - cg.h / 2 - 1, cg.w, cg.h, {
      label: "cargo",
      density: 0.0009,
      friction: 0.6,
      frictionStatic: 0.9,
      restitution: 0,
      chamfer: { radius: 2 },
      collisionFilter: { category: CAT.CARGO, mask: CAT.GROUND | CAT.CAR },
    });
    scene.matter.world.add(this.cargo);

    this.view = new TruckView(scene, colorKey, cargoKey, 18);
    this.grounded = [false, false];
    this.cargoHit = false;
    this.headHit = false;
    this.airTime = 0;
    this.spin = 0;
    this.respawns = 0;
    this.prev = null;
    this.snapshot();
  }

  // guarda a pose antes do passo de física, para interpolar o desenho
  // entre dois passos (monitores de 120/144 Hz não ficam "engasgando")
  snapshot() {
    const P = (b) => ({ x: b.position.x, y: b.position.y, a: b.angle });
    this.prev = { body: P(this.body), w: this.wheels.map(P), cargo: P(this.cargo) };
  }

  // ponto de projeto -> mundo
  local(px, py) {
    const a = this.body.angle,
      c = Math.cos(a),
      s = Math.sin(a);
    const qx = px + this.off.x,
      qy = py + this.off.y;
    return [this.body.position.x + qx * c - qy * s, this.body.position.y + qx * s + qy * c];
  }
  get x() {
    return this.local(0, 0)[0];
  }
  get y() {
    return this.local(0, 0)[1];
  }
  get speed() {
    return this.body.velocity.x;
  }
  get isGrounded() {
    return this.grounded[0] || this.grounded[1];
  }

  // estado da carga relativo à caçamba
  cargoRel() {
    const o = this.local(0, 0),
      a = this.body.angle;
    const dx = this.cargo.position.x - o[0],
      dy = this.cargo.position.y - o[1];
    const c = Math.cos(-a),
      s = Math.sin(-a);
    return {
      x: dx * c - dy * s - TRUCK.cargoX,
      y: dx * s + dy * c - (TRUCK.bedY - this.cg.h / 2 - 1),
      a: wrapAngle(this.cargo.angle - a),
    };
  }

  // chamado antes de cada passo de física
  drive(gas, enabled) {
    const M = this.M,
      D = DRIVE;
    const air = !this.isGrounded;
    const fast = clamp((this.speed - D.dragFrom) / (D.dragTo - D.dragFrom), 0, 1);
    const drag = gas && enabled ? D.drag * (1 - fast) : D.drag;
    [this.body, ...this.wheels, this.cargo].forEach((b) => (b.frictionAir = drag));
    if (!enabled) {
      this.wheels.forEach((w) => M.Body.setAngularVelocity(w, w.angularVelocity * 0.9));
      return;
    }
    if (gas) {
      // controle de tração: a roda gira só um pouco mais rápido que o chão
      const a = this.body.angle;
      const vt = (this.body.velocity.x * Math.cos(a) + this.body.velocity.y * Math.sin(a)) / TRUCK.wheelR;
      const target = Math.max(0, vt) + D.slip;
      this.wheels.forEach((w) => M.Body.setAngularVelocity(w, Math.min(Math.max(target, w.angularVelocity * 0.98), Math.max(w.angularVelocity, 0) + D.accel)));
      const av = this.body.angularVelocity;
      if (air) M.Body.setAngularVelocity(this.body, Math.max(-D.airMax, av - D.airTorque));
      else M.Body.setAngularVelocity(this.body, av - D.wheelieTorque);
    } else {
      // soltou: freia no chão e baixa a frente no ar
      // (brakeMin trava de vez a roda lenta, senão ela desce ladeira sozinha)
      this.wheels.forEach((w) => {
        const v = w.angularVelocity;
        M.Body.setAngularVelocity(w, Math.sign(v) * Math.max(0, Math.abs(v) * D.brake - D.brakeMin));
      });
      if (air) M.Body.setAngularVelocity(this.body, Math.min(D.airMax, this.body.angularVelocity + D.airTorque));
    }
  }

  // lê contatos ativos depois do passo de física
  readContacts(pairs) {
    this.grounded[0] = this.grounded[1] = false;
    this.cargoHit = false;
    this.headHit = false;
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      if (!p.isActive) continue;
      let o = null;
      if (p.bodyA.label === "ground") o = p.bodyB;
      else if (p.bodyB.label === "ground") o = p.bodyA;
      if (!o) continue;
      if (o === this.wheels[0]) this.grounded[0] = true;
      else if (o === this.wheels[1]) this.grounded[1] = true;
      else if (o === this.cargo) this.cargoHit = true;
      else if (o.label === "head") this.headHit = true;
    }
  }

  // alpha: fração (0..1) entre o passo anterior e o atual
  sync(dt, alpha = 1) {
    const pv = this.prev;
    const I = (p, b) => ({
      x: p.x + (b.position.x - p.x) * alpha,
      y: p.y + (b.position.y - p.y) * alpha,
      a: p.a + (b.angle - p.a) * alpha,
    });
    const B = I(pv.body, this.body);
    const c = Math.cos(B.a),
      s = Math.sin(B.a);
    const ox = B.x + this.off.x * c - this.off.y * s,
      oy = B.y + this.off.x * s + this.off.y * c;
    this.rx = ox;
    this.ry = oy;
    const W = this.wheels.map((w, i) => I(pv.w[i], w));
    const C = I(pv.cargo, this.cargo);
    // animações extras
    this.view.headBob = Math.sin(this.scene.time.now / 120) * (Math.abs(this.speed) > 1 && this.isGrounded ? 1.5 : 0.4);
    this.view.pose(ox, oy, B.a, W.map((w) => [w.x, w.y]), W.map((w) => w.a), C.x, C.y, C.a);
    this.view.setSpeed(Math.abs(this.speed), dt);
  }

  state() {
    const o = this.local(0, 0);
    const r = (v) => Math.round(v * 10) / 10;
    const ra = (v) => Math.round(v * 1000) / 1000;
    return {
      x: r(o[0]),
      y: r(o[1]),
      a: ra(this.body.angle),
      w: ra(this.wheels[0].angle),
      w2: ra(this.wheels[1].angle),
      wx: r(this.wheels[0].position.x),
      wy: r(this.wheels[0].position.y),
      vx: r(this.wheels[1].position.x),
      vy: r(this.wheels[1].position.y),
      f: this.view.face,
      g: (this.grounded[0] ? 1 : 0) + (this.grounded[1] ? 2 : 0),
      k: this.view.cargo.visible ? 1 : 0,
      kt: this.view.cargo.texture.key,
      cx: r(this.cargo.position.x),
      cy: r(this.cargo.position.y),
      ca: ra(this.cargo.angle),
      r: this.respawns,
    };
  }

  respawn(x, y) {
    const M = this.M;
    const zero = { x: 0, y: 0 };
    M.Body.setAngle(this.body, 0);
    M.Body.setPosition(this.body, { x: x - this.off.x, y: y - this.off.y });
    M.Body.setVelocity(this.body, zero);
    M.Body.setAngularVelocity(this.body, 0);
    this.wheels.forEach((w, i) => {
      M.Body.setPosition(w, { x: x + TRUCK.wheels[i].x, y: y + TRUCK.wheels[i].y });
      M.Body.setVelocity(w, zero);
      M.Body.setAngularVelocity(w, 0);
    });
    M.Body.setAngle(this.cargo, 0);
    M.Body.setPosition(this.cargo, { x: x + TRUCK.cargoX, y: y + TRUCK.bedY - this.cg.h / 2 - 1 });
    M.Body.setVelocity(this.cargo, zero);
    M.Body.setAngularVelocity(this.cargo, 0);
    this.view.cargo.setVisible(true);
    this.airTime = 0;
    this.respawns++;
    this.snapshot(); // sem interpolar do ponto da batida até o checkpoint
  }
}

// Oponente (multiplayer) ou fantasma do recorde: só visual.
// O rival é desenhado um pouquinho no passado (DELAY), sempre entre dois
// estados reais que ele mandou. Assim as rodas giram e copiam o chão, a
// suspensão mexe e a carga balança igual na tela dele.
class RemoteTruck {
  constructor(scene, colorKey, cargoKey, name, alpha = 1) {
    this.scene = scene;
    this.view = new TruckView(scene, colorKey, cargoKey, 12, alpha);
    this.cur = null;
    this.buf = [];
    this.clock = null;
    this.speed = 0;
    this.lastX = null;
    this.tag = name
      ? UI.text(scene, 0, 0, name, 16, alpha < 1 ? "#e9e4f5" : "#b9e8ff", { depth: 40 }).setAlpha(alpha < 1 ? 0.8 : 1)
      : null;
  }
  setState(s) {
    const now = performance.now();
    if (s.n == null) {
      this.cur = Object.assign({}, s);
      return;
    }
    // relógio do rival -> meu relógio, seguindo o pacote que chegou mais rápido
    const t = s.n * STEP_MS;
    const off = now - t;
    if (this.clock == null || Math.abs(off - this.clock) > 700) {
      this.clock = off;
      this.buf = [];
    } else this.clock = off < this.clock ? off : lerp(this.clock, off, 0.02);
    s.time = t;
    this.buf.push(s);
    if (this.buf.length > 40) this.buf.shift();
  }

  // estado do rival no instante t, interpolado
  sample(t) {
    const b = this.buf;
    while (b.length > 2 && b[1].time <= t) b.shift();
    if (b.length < 2) return b[0];
    const [p, q] = b;
    const near = t < p.time ? p : q;
    // renasceu entre os dois estados: corta em vez de atravessar a pista
    if (p.r !== q.r) return t >= q.time ? q : p;
    // atrasou um pacote: segue o movimento por no máximo 80 ms
    const u = clamp((t - p.time) / (q.time - p.time), 0, 1 + 80 / (q.time - p.time));
    const o = Object.assign({}, near);
    ["x", "y", "a", "w", "w2", "wx", "wy", "vx", "vy", "cx", "cy", "ca"].forEach((k) => (o[k] = p[k] + (q[k] - p[k]) * u));
    return o;
  }

  // fantasma: pose exata (já vem interpolada entre quadros gravados)
  setExact(s) {
    this.cur = s;
  }
  update(dt) {
    if (this.buf.length) this.cur = this.sample(performance.now() - this.clock - RemoteTruck.DELAY);
    const c = this.cur;
    this.view.setVisible(!!c);
    if (this.tag) this.tag.setVisible(!!c);
    if (!c) return;
    const v = this.view;
    const real = c.wx != null; // rival; o fantasma só tem a pose do chassi
    const speed = this.lastX != null ? Math.abs(c.x - this.lastX) / Math.max(dt / STEP_MS, 0.2) : 0;
    this.lastX = c.x;
    this.speed = lerp(this.speed, Math.min(speed, 60), 0.3);
    v.headBob = Math.sin(this.scene.time.now / 120) * (this.speed > 1 && (!real || c.g) ? 1.5 : 0.4);
    if (real) {
      v.setFace(c.f);
      v.cargo.setVisible(!!c.k);
      if (v.cargo.texture.key !== c.kt && this.scene.textures.exists(c.kt)) v.cargo.setTexture(c.kt);
      if (this.onFx) this.onFx(c, dt);
    }
    v.pose(c.x, c.y, c.a, real ? [[c.wx, c.wy], [c.vx, c.vy]] : null, [c.w, real ? c.w2 : c.w + 0.7], c.cx, c.cy, c.ca);
    v.setSpeed(this.speed, dt);
    if (this.tag) this.tag.setPosition(c.x + 20, c.y - 92);
  }
  get x() {
    return this.cur ? this.cur.x : 0;
  }
  get y() {
    return this.cur ? this.cur.y : 0;
  }
}
RemoteTruck.DELAY = 110; // ms
