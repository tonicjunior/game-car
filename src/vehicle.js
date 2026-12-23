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

class TruckView {
  constructor(scene, colorKey, cargoKey, depth = 18, alpha = 1) {
    this.scene = scene;
    this.head = scene.add.image(0, 0, "cat_n").setScale(PX).setDepth(depth);
    this.body = scene.add
      .image(0, 0, "truck_" + colorKey)
      .setOrigin(17 / 34, 14 / 17)
      .setScale(PX)
      .setDepth(depth + 1);
    this.cargo = cargoKey ? scene.add.image(0, 0, "cargo_" + cargoKey).setScale(PX).setDepth(depth + 0.5) : null;
    this.wheels = [0, 1].map(() => scene.add.image(0, 0, "wheel").setScale(PX).setDepth(depth + 2));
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
      this.head.setTexture("cat_" + f);
    }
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
  drive(gas, brake, enabled) {
    const M = this.M,
      D = DRIVE;
    const air = !this.isGrounded;
    if (!enabled) {
      this.wheels.forEach((w) => M.Body.setAngularVelocity(w, w.angularVelocity * 0.9));
      return;
    }
    if (gas) {
      // controle de tração: a roda gira só um pouco mais rápido que o chão
      const a = this.body.angle;
      const vt = (this.body.velocity.x * Math.cos(a) + this.body.velocity.y * Math.sin(a)) / TRUCK.wheelR;
      const target = air ? D.maxSpin : Math.min(D.maxSpin, Math.max(0, vt) + D.slip);
      this.wheels.forEach((w) => M.Body.setAngularVelocity(w, Math.min(target, Math.max(w.angularVelocity, 0) + D.accel)));
      const av = this.body.angularVelocity;
      if (air) M.Body.setAngularVelocity(this.body, Math.max(-D.airMax, av - D.airTorque));
      else M.Body.setAngularVelocity(this.body, av - D.wheelieTorque);
    } else if (brake) {
      this.wheels.forEach((w) => {
        let v = w.angularVelocity;
        v = v > 0.03 ? v * D.brake : Math.max(-D.reverseSpin, v - D.accel * 0.6);
        M.Body.setAngularVelocity(w, v);
      });
      const av = this.body.angularVelocity;
      if (air) M.Body.setAngularVelocity(this.body, Math.min(D.airMax, av + D.airTorque));
    } else {
      this.wheels.forEach((w) => M.Body.setAngularVelocity(w, w.angularVelocity * 0.992));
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

// Oponente (multiplayer) ou fantasma do recorde: só visual, interpolado
class RemoteTruck {
  constructor(scene, colorKey, cargoKey, name, alpha = 1) {
    this.scene = scene;
    this.view = new TruckView(scene, colorKey, cargoKey, 12, alpha);
    this.target = null;
    this.cur = null;
    this.wheelAng = 0;
    this.tag = name
      ? UI.text(scene, 0, 0, name, 16, alpha < 1 ? "#e9e4f5" : "#b9e8ff", { depth: 40 }).setAlpha(alpha < 1 ? 0.8 : 1)
      : null;
    this.crashed = false;
  }
  setState(s) {
    if (this.cur && s.r != null && s.r !== this.target.r) this.cur = Object.assign({}, s);
    this.target = s;
    if (!this.cur) this.cur = Object.assign({}, s);
  }
  // fantasma: pose exata (já vem interpolada entre quadros gravados)
  setExact(s) {
    this.target = s;
    this.cur = Object.assign({}, s);
    this.exact = true;
  }
  update(dt) {
    if (!this.target) {
      this.view.setVisible(false);
      if (this.tag) this.tag.setVisible(false);
      return;
    }
    this.view.setVisible(true);
    const t = this.target,
      c = this.cur;
    const k = this.exact ? 1 : 1 - Math.pow(0.001, dt / 1000);
    const jump = Math.abs(t.x - c.x) > 400;
    ["x", "y", "cx", "cy"].forEach((p) => (c[p] = jump ? t[p] : lerp(c[p], t[p], k)));
    c.a = jump ? t.a : c.a + wrapAngle(t.a - c.a) * k;
    c.ca = jump ? t.ca : c.ca + wrapAngle(t.ca - c.ca) * k;
    c.w = c.w + wrapAngle(t.w - c.w) * k;
    this.view.pose(c.x, c.y, c.a, null, [c.w, c.w + 0.7], c.cx, c.cy, c.ca);
    if (this.tag) {
      this.tag.setVisible(true);
      this.tag.setPosition(c.x + 20, c.y - 92);
    }
  }
  get x() {
    return this.cur ? this.cur.x : 0;
  }
  get y() {
    return this.cur ? this.cur.y : 0;
  }
}
