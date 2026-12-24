// ============================================================
//  Sorteio da pista (multiplayer): roleta de mundos e mapa do traçado.
//  O resultado já vem decidido pelo anfitrião (biome + seed), então a
//  animação é a mesma e termina igual na tela dos dois jogadores.
// ============================================================

class DrawScene extends Phaser.Scene {
  constructor() {
    super("Draw");
  }

  init(data) {
    this.data0 = { mode: "multi", biome: data.biome, seed: data.seed, track: data.track };
    this._leaving = false;
    this.lastCard = -1;
    this.reel = null;
    this.gone = false;
  }

  create() {
    const B = BIOMES[this.data0.biome];
    Sfx.stopEngine();
    const tall = Screen.portrait;
    this.y0 = (GAME_H - (tall ? 860 : 720)) / 2; // bloco centralizado
    this.yPlayers = this.y0 + (tall ? 730 : 590);
    this.bd = new Backdrop(this, BIOMES.campo, { noBirds: true });
    this.add.rectangle(0, 0, GAME_W, GAME_H, COL.ink, 0.55).setOrigin(0).setDepth(30);
    this.title = UI.text(this, GAME_W / 2, this.y0 + 64, "SORTEANDO A PISTA...", 44, "#ffffff", { depth: 60 });
    this.players();
    this.buildReel(B);

    const offs = ["leave", "disconnected"].map((t) => Net.on(t, () => this.rivalLeft()));
    this.events.once("shutdown", () => offs.forEach((f) => f()));
    if (!Net.conn) this.time.delayedCall(500, () => this.rivalLeft());
    UI.transitionIn(this);
  }

  // quem está correndo: eu à esquerda, rival à direita
  players() {
    const me = Save.get("color");
    const side = (x, key, name, color, flip) => {
      const img = this.add.image(x, this.yPlayers, "ride_" + key).setScale(PX).setDepth(60).setFlipX(flip);
      UI.text(this, x, this.yPlayers + 84, name, 24, color, { depth: 60 });
      this.tweens.add({ targets: img, y: this.yPlayers - 6, duration: 260, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    };
    side(160, me, "VOCÊ", "#ffd75e", false);
    side(GAME_W - 160, truckColor(Net.opp.color).key, Net.opp.nick.toUpperCase(), "#b9e8ff", true);
  }

  buildReel(B) {
    const step = 330,
      y = this.y0 + 270,
      n = BIOME_ORDER.length,
      stop = 4 * n + BIOME_ORDER.indexOf(B.key); // para sempre no mundo sorteado
    this.step = step;
    this.reel = this.add.container(GAME_W / 2, y).setDepth(50);
    this.cards = [];
    for (let i = 0; i <= stop + 3; i++) {
      const Bi = BIOMES[BIOME_ORDER[i % n]];
      const c = this.add.container(i * step, 0);
      c.add([
        this.add.image(0, 0, Art.panel(this, 78, 60, COL.cream)).setScale(PX),
        this.add.rectangle(0, -24, 72 * PX + 8, 40 * PX + 8, COL.ink),
        this.add.image(0, -24, Art.worldPreview(this, Bi)).setScale(PX),
        UI.text(this, 0, 82, Bi.name.toUpperCase(), 24, "#ffffff"),
      ]);
      this.reel.add(c);
      this.cards.push(c);
    }
    this.pointer = this.add.image(GAME_W / 2, y - 152, "i_arrowR").setAngle(90).setScale(PX * 1.4).setDepth(62);
    this.tweens.add({
      targets: this.reel,
      x: GAME_W / 2 - stop * step,
      delay: 350,
      duration: 3000,
      ease: "Cubic.easeOut",
      onComplete: () => this.reveal(B, stop),
    });
  }

  reveal(B, stop) {
    if (this.gone) return;
    const card = this.cards[stop];
    Sfx.play("win");
    this.cameras.main.flash(200, 255, 246, 233);
    this.title.setText("PISTA SORTEADA!").setColor("#ffd75e").setScale(1.3);
    this.tweens.add({ targets: this.title, scale: 1, duration: 300, ease: "Back.easeOut" });
    this.pointer.setVisible(false);
    this.cards.forEach((c) => c !== card && this.tweens.add({ targets: c, alpha: 0, duration: 200 }));
    this.tweens.add({ targets: card, scale: { from: 1.2, to: 1 }, duration: 380, ease: "Back.easeOut" });
    this.add
      .particles(GAME_W / 2, this.y0 + 250, "p_px", {
        speed: { min: 250, max: 650 },
        angle: { min: 0, max: 360 },
        gravityY: 600,
        scale: { min: 2, max: 4.5 },
        rotate: { min: 0, max: 360 },
        lifespan: 1600,
        tint: [0xf78fa7, 0xffd75e, 0x6ec3f0, 0x7fdc8c, 0xffffff],
        emitting: false,
      })
      .setDepth(70)
      .explode(60);

    // mapa: o traçado vai aparecendo com o carrinho percorrendo
    const map = Art.trackMap(this, B, this.data0.track);
    const w = map.w * PX,
      h = map.h * PX,
      x0 = GAME_W / 2 - w / 2,
      y0 = this.y0 + 478;
    this.time.delayedCall(450, () => {
      UI.text(this, GAME_W / 2, y0 - 28, map.style.name.toUpperCase(), 28, "#b4f08a", { depth: 60 });
      this.add.rectangle(GAME_W / 2, y0 + h / 2, w + 12, h + 12, COL.ink).setDepth(58);
      const img = this.add.image(x0, y0, map.key).setOrigin(0).setScale(PX).setDepth(59).setCrop(0, 0, 1, map.h);
      const ico = this.add.image(x0, y0, `truck_${Save.get("color")}_ico`).setScale(3).setDepth(61);
      const p = { t: 0 };
      this.tweens.add({
        targets: p,
        t: 1,
        duration: 1500,
        ease: "Sine.easeInOut",
        onUpdate: () => {
          const i = Math.min(map.w - 1, Math.floor(p.t * (map.w - 1)));
          img.setCrop(0, 0, i + 1, map.h);
          ico.setPosition(x0 + i * PX, y0 + map.top[i] * PX - 10);
        },
        onComplete: () => this.time.delayedCall(900, () => !this.gone && UI.go(this, "Game", this.data0)),
      });
    });
  }

  rivalLeft() {
    if (this.gone || this._leaving) return;
    this.gone = true;
    this.tweens.killTweensOf(this.reel);
    this.title.setFontSize(36).setText("O RIVAL SAIU DA CORRIDA").setColor("#ff9a9a");
    this.time.delayedCall(1600, () => UI.go(this, "Menu"));
  }

  update(t, dt) {
    this.bd.update(0, 0, dt);
    // tique da roleta a cada cartão que passa pela seta
    const i = Math.round((GAME_W / 2 - this.reel.x) / this.step);
    if (i !== this.lastCard) {
      this.lastCard = i;
      if (i > 0) {
        Sfx.play("hover");
        this.pointer.setAngle(70);
        this.tweens.add({ targets: this.pointer, angle: 90, duration: 90 });
      }
    }
  }
}
