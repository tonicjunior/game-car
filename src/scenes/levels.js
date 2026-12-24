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
    this.bd = new Backdrop(this, B, menuSky(GAME_H - 80));
    menuGround(this, B, GAME_H - 80);
    UI.text(this, GAME_W / 2, 70, "ESCOLHA A ENTREGA", 48, "#ffffff", { depth: 60, fit: true });

    UI.text(this, GAME_W / 2, 118, "A PISTA MUDA A CADA ENTREGA!", 16, "#ffd75e", { depth: 60, stroke: 4 });

    const unlocked = Save.get("unlocked");
    const best = Save.get("best2");
    const stars = Save.get("stars");
    const cards = [];
    BIOME_ORDER.forEach((k, i) => {
      const Bi = BIOMES[k];
      // grade: 3 + 2 deitado, 2 + 2 + 1 em pé; a última fileira centralizada
      const tall = Screen.portrait;
      const cols = tall ? 2 : 3,
        rows = Math.ceil(BIOME_ORDER.length / cols),
        row = Math.floor(i / cols),
        inRow = Math.min(cols, BIOME_ORDER.length - row * cols);
      const pw = 84,
        ph = 61;
      const areaTop = 136,
        areaH = GAME_H - (tall ? 100 : 64) - areaTop;
      const rowH = Math.min(310, areaH / rows);
      const off = (i % cols) - (inRow - 1) / 2;
      const x = GAME_W / 2 + off * (tall ? 350 : 376);
      const y = areaTop + areaH / 2 + (row - (rows - 1) / 2) * rowH;
      const locked = i >= unlocked;
      const c = this.add.container(x, y).setDepth(50);
      const panel = this.add.image(0, 0, Art.panel(this, pw, ph, COL.cream)).setScale(PX);
      const vx = 0,
        vy = -30;
      const prev = this.add.image(vx, vy, Art.worldPreview(this, Bi)).setScale(PX);
      const frame = this.add.rectangle(vx, vy, 72 * PX + 8, 40 * PX + 8).setStrokeStyle(4, COL.ink);
      const title = UI.text(this, 0, 60, i + 1 + ". " + Bi.name.toUpperCase(), 20, "#ffffff", { stroke: 6 });
      const cargo = this.add.image(112, -78, "cargo_" + Bi.cargo).setScale(PX * 0.9);
      const timeTxt = UI.text(this, 144, 92, "RECORDE " + fmtTime(best[k]), 16, "#8a809a", { ox: 1, stroke: 0, shadow: false });
      const st = [0, 1, 2].map((j) => this.add.image(-128 + j * 36, 90, j < (stars[k] || 0) ? "star_on" : "star_off").setScale(3));
      c.add([panel, prev, frame, title, cargo, timeTxt, ...st]);
      if (locked) {
        timeTxt.setVisible(false);
        st.forEach((s) => s.setVisible(false));
        const sh = this.add.rectangle(0, 0, pw * PX - 8, ph * PX - 8, COL.ink, 0.5);
        cargo.setVisible(false);
        const lock = this.add.image(vx, vy, "i_lock").setScale(PX * 1.8);
        const lt = UI.text(this, 0, 90, "ENTREGUE A FASE ANTERIOR", 16, "#ffffff", { stroke: 4 });
        c.add([sh, lock, lt]);
        this.tweens.add({ targets: lock, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
      c.setSize(pw * PX, ph * PX);
      c.setInteractive({ useHandCursor: !locked });
      c.y = y + GAME_H;
      this.tweens.add({ targets: c, y, duration: 600, delay: 100 + i * 120, ease: "Back.easeOut" });
      c.on("pointerover", () => {
        if (locked) return;
        Sfx.play("hover");
        this.tweens.add({ targets: c, scale: 1.04, angle: tall ? 0 : off * 1.2, duration: 160, ease: "Back.easeOut" });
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

    const back = UI.button(this, 104, GAME_H - 48, "VOLTAR", { w: 42, h: 12, color: COL.grey, size: 24, onClick: () => UI.go(this, "Menu") });
    // teclado: começa na fase mais avançada liberada
    UI.keyNav(this, [...cards, back], { depth: 60, defaultIndex: Math.min(unlocked, BIOME_ORDER.length) - 1, focusDelay: 900 });
    this.input.keyboard.on("keydown-ESC", () => UI.go(this, "Menu"));
    UI.transitionIn(this);
  }

  relayout() {
    this.scene.restart();
  }

  update(t, dt) {
    this.bd.update(0, 0, dt);
  }
}
