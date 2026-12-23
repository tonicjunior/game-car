// ============================================================
//  Seleção de fases (modo solo)
// ============================================================

class LevelsScene extends Phaser.Scene {
  constructor() {
    super("Levels");
  }
  create() {
    this._leaving = false;
    const B = BIOMES.campo;
    Sfx.playMusic({ root: 60, bpm: 112 });
    this.bd = new Backdrop(this, B, { farY: 250, nearY: 370, noBirds: false });
    menuGround(this, B, 640);
    UI.text(this, GAME_W / 2, 70, "ESCOLHA A ENTREGA", 48, "#ffffff", { depth: 60 });

    const unlocked = Save.get("unlocked");
    const best = Save.get("best");
    const stars = Save.get("stars");
    const cards = [];
    BIOME_ORDER.forEach((k, i) => {
      const Bi = BIOMES[k];
      const x = GAME_W / 2 + (i - 1) * 380;
      const y = 365;
      const locked = i >= unlocked;
      const c = this.add.container(x, y).setDepth(50);
      const panel = this.add.image(0, 0, Art.panel(this, 84, 106, COL.cream)).setScale(PX);
      const prev = this.add.image(0, -96, this.preview(Bi)).setScale(PX);
      const frame = this.add.rectangle(0, -96, 72 * PX + 8, 40 * PX + 8).setStrokeStyle(4, COL.ink);
      const title = UI.text(this, 0, 22, Bi.name.toUpperCase(), 24, "#ffffff", { stroke: 6 });
      const cargo = this.add.image(-92, 76, "cargo_" + Bi.cargo).setScale(PX * 0.9);
      const cargoTxt = UI.text(this, -60, 76, Bi.cargoName, 16, COL.inkS, { ox: 0, stroke: 0, shadow: false });
      const timeTxt = UI.text(this, 0, 120, "RECORDE  " + fmtTime(best[k]), 16, "#8a809a", { stroke: 0, shadow: false });
      const st = [0, 1, 2].map((j) =>
        this.add.image((j - 1) * 56, 166, j < (stars[k] || 0) ? "star_on" : "star_off").setScale(PX)
      );
      c.add([panel, prev, frame, title, cargo, cargoTxt, timeTxt, ...st]);
      if (locked) {
        timeTxt.setVisible(false);
        st.forEach((s) => s.setVisible(false));
        const sh = this.add.rectangle(0, 0, 84 * PX - 8, 106 * PX - 8, COL.ink, 0.5);
        const lock = this.add.image(0, -96, "i_lock").setScale(PX * 1.8);
        const lt = UI.text(this, 0, 140, "ENTREGUE A FASE\nANTERIOR PARA LIBERAR", 16, "#ffffff", { stroke: 4, lineSpacing: 6 });
        c.add([sh, lock, lt]);
        this.tweens.add({ targets: lock, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
      c.setSize(84 * PX, 106 * PX);
      c.setInteractive({ useHandCursor: !locked });
      c.y = y + 600;
      this.tweens.add({ targets: c, y, duration: 600, delay: 100 + i * 120, ease: "Back.easeOut" });
      c.on("pointerover", () => {
        if (locked) return;
        Sfx.play("hover");
        this.tweens.add({ targets: c, scale: 1.05, angle: i === 1 ? 0 : i === 0 ? -1.5 : 1.5, duration: 160, ease: "Back.easeOut" });
        this.tweens.add({ targets: cargo, angle: { from: -10, to: 10 }, duration: 160, yoyo: true, repeat: 2 });
      });
      c.on("pointerout", () => this.tweens.add({ targets: c, scale: 1, angle: 0, duration: 160 }));
      c.on("pointerup", () => {
        Sfx.unlock();
        if (locked) {
          Sfx.play("error");
          this.tweens.add({ targets: c, x: x + 10, duration: 50, yoyo: true, repeat: 3 });
          return;
        }
        Sfx.play("click");
        UI.go(this, "Game", { mode: "solo", biome: k });
      });
      cards.push({ obj: c, focus: () => c.emit("pointerover"), blur: () => c.emit("pointerout"), activate: () => c.emit("pointerup") });
    });

    const back = UI.button(this, 120, GAME_H - 60, "VOLTAR", { w: 50, h: 12, color: COL.grey, size: 24, onClick: () => UI.go(this, "Menu") });
    // teclado: começa na fase mais avançada liberada
    UI.keyNav(this, [...cards, back], { depth: 60, defaultIndex: Math.min(unlocked, BIOME_ORDER.length) - 1, focusDelay: 900 });
    this.input.keyboard.on("keydown-ESC", () => UI.go(this, "Menu"));
    UI.transitionIn(this);
  }

  // miniatura do mundo
  preview(B) {
    const key = "prev_" + B.key;
    if (this.textures.exists(key)) return key;
    const [c, g] = Art.mk(72, 40);
    for (let y = 0; y < 40; y++) Art.R(g, 0, y, 72, 1, mixColor(B.sky[0], B.sky[1], y / 40));
    Art.C(g, 56, 9, 5, B.sun);
    const far = this.textures.get("far_" + B.key).getSourceImage();
    const near = this.textures.get("near_" + B.key).getSourceImage();
    g.drawImage(far, 0, 0, 160, 80, 0, 6, 72, 36);
    g.drawImage(near, 40, 0, 160, 70, 0, 14, 72, 32);
    for (let x = 0; x < 72; x++) {
      const t = Math.round(30 + Math.sin(x / 7) * 2.5);
      Art.R(g, x, t, 1, 40 - t, B.dirt);
      Art.R(g, x, t, 1, 2, B.top);
      Art.R(g, x, t, 1, 1, B.topLight);
      Art.R(g, x, t + 2, 1, (x >> 1) % 2 ? 1 : 0, B.topDark);
      Art.R(g, x, t + 7, 1, 1, B.dirtDark);
    }
    const trk = this.textures.get("truck_" + Save.get("color")).getSourceImage();
    g.drawImage(trk, 0, 0, 34, 17, 18, 18, 17, 9);
    Art.C(g, 21.5, 27.5, 2, COL.ink);
    Art.C(g, 31.5, 27.5, 2, COL.ink);
    Art.add(this, key, c);
    return key;
  }

  update(t, dt) {
    this.bd.update(0, 0, dt);
  }
}
