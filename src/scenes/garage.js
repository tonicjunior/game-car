// ============================================================
//  Garagem: troque o carrinho e o motorista usando moedas (só visual)
// ============================================================

class GarageScene extends Phaser.Scene {
  constructor() {
    super("Garage");
  }
  create() {
    this._leaving = false;
    const B = BIOMES.campo;
    this.bd = new Backdrop(this, B, menuSky(GAME_H - 120));
    const hf = menuGround(this, B, GAME_H - 120);
    const top = Screen.portrait ? 70 : 0; // em pé, o título fica abaixo das moedas
    UI.text(this, GAME_W / 2, top + 70, "GARAGEM", 56, "#ffffff", { depth: 60 });

    this.idx = Math.max(0, TRUCK_COLORS.findIndex((c) => c.key === Save.get("color")));
    // vitrine: caminhão grande
    const S = 8;
    this.S = S;
    const cx = GAME_W / 2,
      cy = Math.round(GAME_H * 0.458);
    this.spot = this.add.ellipse(cx, cy + 72, 380, 36, COL.ink, 0.18).setDepth(9);
    this.show = this.add.container(cx, cy).setDepth(20);
    this.head = this.add.image(36 * (S / PX), -38 * (S / PX), "pet_gato_h").setOrigin(0.5, PET_ART.oy).setScale(S);
    this.body = this.add.image(0, 0, "truck_rosa").setOrigin(TRUCK_ART.ox / TRUCK_ART.w, TRUCK_ART.oy / TRUCK_ART.h).setScale(S);
    this.cargo = this.add.image(-20 * (S / PX), (-8 - 21) * (S / PX), "cargo_gift").setScale(S);
    this.wheels = TRUCK.wheels.map((w) => this.add.image(w.x * (S / PX), w.y * (S / PX), "wheel_rosa").setScale(S));
    this.show.add([this.head, this.body, this.cargo, ...this.wheels]);
    this.tweens.add({ targets: this.show, y: cy - 8, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.tweens.add({ targets: this.cargo, angle: { from: -4, to: 4 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    this.nameTxt = UI.text(this, cx, cy + 170, "", 36, "#ffffff", { depth: 60 });
    this.driverTxt = UI.text(this, cx, cy + 212, "", 20, "#ffffff", { depth: 60 });
    this.infoTxt = UI.text(this, cx, cy + 270, "", 20, "#ffd75e", { depth: 60 });
    UI.text(this, cx, top + 124, "SÓ MUDA O VISUAL: TODOS CORREM IGUAL!", 16, "#ffffff", { depth: 60, stroke: 4 });

    const ax = Math.min(380, GAME_W / 2 - 60);
    UI.button(this, cx - ax, cy, null, { w: 16, h: 16, color: COL.yellow, icon: "i_arrowR", onClick: () => this.move(-1) }).icon.setFlipX(true);
    UI.button(this, cx + ax, cy, null, { w: 16, h: 16, color: COL.yellow, icon: "i_arrowR", onClick: () => this.move(1) });
    this.action = UI.button(this, cx, GAME_H - (Screen.portrait ? 150 : 52), "USAR", { w: 70, h: Screen.portrait ? 17 : 13, color: COL.green, size: 28, onClick: () => this.act() });
    UI.button(this, 120, GAME_H - 52, "VOLTAR", { w: 50, h: 12, color: COL.grey, size: 24, onClick: () => UI.go(this, "Menu") });

    // moedas
    this.add.image(GAME_W - 150, 44, Art.panel(this, 38, 12, COL.cream)).setScale(PX).setDepth(60);
    this.add.image(GAME_W - 202, 40, "coin").setScale(PX).setDepth(61);
    this.coinTxt = UI.text(this, GAME_W - 130, 38, String(Save.get("coins")), 24, "#ffd75e", { depth: 61 });

    this.confetti = this.add
      .particles(0, 0, "p_px", {
        speed: { min: 200, max: 500 },
        angle: { min: 200, max: 340 },
        gravityY: 600,
        scale: { min: 2, max: 4 },
        rotate: { min: 0, max: 360 },
        lifespan: 1800,
        tint: [0xf78fa7, 0xffd75e, 0x6ec3f0, 0x7fdc8c, 0xffffff],
        emitting: false,
      })
      .setDepth(80);

    this.keys = this.input.keyboard.addKeys("LEFT,RIGHT,ENTER,ESC");
    this.keys.LEFT.on("down", () => this.move(-1));
    this.keys.RIGHT.on("down", () => this.move(1));
    this.keys.ENTER.on("down", () => this.act());
    this.keys.ESC.on("down", () => UI.go(this, "Menu"));
    this.refresh(false);
    UI.transitionIn(this);
  }

  relayout() {
    this.scene.restart();
  }

  move(d) {
    Sfx.unlock();
    Sfx.play("pop");
    this.idx = (this.idx + d + TRUCK_COLORS.length) % TRUCK_COLORS.length;
    this.tweens.add({ targets: this.show, x: GAME_W / 2 - d * 60, duration: 80, yoyo: true, ease: "Quad.easeOut" });
    this.refresh(true);
  }

  refresh(anim) {
    const tc = TRUCK_COLORS[this.idx];
    const owned = Save.get("owned").includes(tc.key);
    const using = Save.get("color") === tc.key;
    this.pet = tc.pet;
    this.turboF = null;
    setTruckArt(this.body, tc.key);
    this.wheels.forEach((w) => w.setTexture("wheel_" + tc.key));
    this.driverTxt.setText("MOTORISTA: " + tc.driver.toUpperCase());
    this.nameTxt.setText(tc.name.toUpperCase());
    if (using) {
      this.infoTxt.setText("EM USO").setColor("#b4f08a");
      this.action.setLabel("EM USO").setEnabled(false);
    } else if (owned) {
      this.infoTxt.setText("SEU").setColor("#b9e8ff");
      this.action.setLabel("USAR").setEnabled(true);
    } else {
      const can = Save.get("coins") >= tc.price;
      this.infoTxt.setText(`CUSTA ${tc.price} MOEDAS`).setColor(can ? "#ffd75e" : "#ff9a9a");
      this.action.setLabel("COMPRAR").setEnabled(can);
    }
    this.setFace(owned ? "h" : "n");
    if (anim) {
      this.body.setScale(this.S * 1.1, this.S * 0.9);
      this.tweens.add({ targets: this.body, scaleX: this.S, scaleY: this.S, duration: 250, ease: "Back.easeOut" });
    }
  }

  setFace(f) {
    this.face = f;
    this.head.setTexture(`pet_${this.pet}_${f}`);
  }

  act() {
    const tc = TRUCK_COLORS[this.idx];
    const owned = Save.get("owned").includes(tc.key);
    if (Save.get("color") === tc.key) return;
    if (!owned) {
      if (Save.get("coins") < tc.price) {
        Sfx.play("error");
        return;
      }
      Save.set("coins", Save.get("coins") - tc.price);
      Save.set("owned", Save.get("owned").concat([tc.key]));
      this.coinTxt.setText(String(Save.get("coins")));
      Sfx.play("win");
      this.confetti.explode(60, GAME_W / 2, GAME_H * 0.42);
    } else Sfx.play("checkpoint");
    Save.set("color", tc.key);
    this.setFace("h");
    this.tweens.add({ targets: this.show, y: this.show.y - 40, duration: 180, yoyo: true, ease: "Quad.easeOut" });
    this.refresh(true);
  }

  update(t, dt) {
    this.bd.update(0, 0, dt);
    // de tempos em tempos o carrinho "acelera", para mostrar a animação dele
    this.demo = (this.demo || 0) + dt;
    const fast = this.demo % 4000 > 1800;
    const f = fast ? Math.floor(this.demo / 75) % TURBO_ART.frames : null;
    if (f !== this.turboF) {
      this.turboF = f;
      setTruckArt(this.body, TRUCK_COLORS[this.idx].key, f);
    }
    this.wheels.forEach((w) => (w.rotation += dt * (fast ? 0.014 : 0.004)));
    // pisca de vez em quando
    const blink = Math.sin(t / 700) > 0.985;
    this.head.setTexture(`pet_${this.pet}_${blink ? "b" : this.face}`);
  }
}
