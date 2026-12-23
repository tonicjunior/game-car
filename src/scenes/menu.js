// ============================================================
//  Menu principal: logo animado, caminhão desfilando, botões
// ============================================================

// chão decorativo reaproveitado pelos menus
function menuGround(scene, B, baseY) {
  const hf = (x) => baseY + Math.sin(x / 150) * 9 + Math.sin(x / 53) * 3;
  for (let i = 0; i * 512 < GAME_W; i++) TerrainPaint.chunk(scene, `mg_${scene.scene.key}_${i}`, i * 512, 128, hf, B, GAME_H + 40);
  return hf;
}

// montanhas do fundo acompanhando a altura do chão do menu
const menuSky = (baseY) => ({ farY: baseY - 362, nearY: baseY - 242 });

// caminhão "de enfeite" que anda sobre uma função de altura
class ParadeTruck {
  constructor(scene, hf, colorKey, cargoKey, speed = 170) {
    this.scene = scene;
    this.hf = hf;
    this.view = new TruckView(scene, colorKey, cargoKey, 18);
    this.x = -160;
    this.speed = speed;
    this.cg = CARGOS[cargoKey];
    this.hop = 0;
    this.dustT = 0;
    this.dust = scene.add
      .particles(0, 0, "p_dust", {
        speedX: { min: -80, max: -30 },
        speedY: { min: -40, max: -10 },
        scale: { start: 3, end: 0 },
        lifespan: 500,
        tint: 0xffffff,
        alpha: { start: 0.8, end: 0 },
        emitting: false,
      })
      .setDepth(17);
  }
  update(dt) {
    const s = this.scene;
    this.x += (this.speed * dt) / 1000;
    if (this.x > GAME_W + 200) {
      this.x = -200;
    }
    const x = this.x;
    const y1 = this.hf(x - 40) - TRUCK.wheelR - 14,
      y2 = this.hf(x + 40) - TRUCK.wheelR - 14;
    const a = Math.atan2(y2 - y1, 80);
    const t = s.time.now / 1000;
    const bounce = Math.abs(Math.sin(t * 9)) * 2;
    const y = (y1 + y2) / 2 - bounce + 2;
    const c = Math.cos(a),
      si = Math.sin(a);
    const L = (px, py) => [x + px * c - py * si, y + px * si + py * c];
    if (Math.random() < 0.004 && this.hop <= 0) this.hop = 1;
    if (this.hop > 0) this.hop -= dt / 500;
    const hop = this.hop > 0 ? Math.sin(this.hop * Math.PI) * 26 : 0;
    const cp = L(TRUCK.cargoX + Math.sin(t * 3) * 1.5, TRUCK.bedY - this.cg.h / 2 - hop);
    const wp = TRUCK.wheels.map((w) => [x + w.x * c, this.hf(x + w.x * c) - TRUCK.wheelR]);
    this.view.headBob = Math.sin(t * 10);
    this.view.setFace(hop > 8 ? "s" : Math.sin(t * 0.7) > 0.96 ? "b" : "h");
    this.view.pose(x, y, a, wp, [x / TRUCK.wheelR, x / TRUCK.wheelR + 1], cp[0], cp[1], a + Math.sin(t * 3) * 0.05 + (hop ? Math.sin(t * 20) * 0.15 : 0));
    this.dustT -= dt;
    if (this.dustT <= 0) {
      this.dustT = 90;
      this.dust.emitParticleAt(wp[0][0] - 10, wp[0][1] + 16);
    }
  }
}

class MenuScene extends Phaser.Scene {
  constructor() {
    super("Menu");
  }
  init(data) {
    this.joinCode = data && data.join;
    this._leaving = false;
  }
  create() {
    const B = BIOMES.campo;
    Sfx.playMusic({ root: 60, bpm: 112 });
    Sfx.stopEngine();
    this.bd = new Backdrop(this, B, menuSky(GAME_H - 108));
    const hf = menuGround(this, B, GAME_H - 108);
    // decoração
    [
      [70, "tree", 1.1],
      [210, "bush", 1],
      [300, "flower", 1],
      [330, "flower2", 1],
      [GAME_W - 380, "flower", 1],
      [GAME_W - 320, "tree", 0.9],
    ].forEach(([x, k, s]) => {
      const img = this.add
        .image(x, hf(x) + 8, k)
        .setOrigin(0.5, 1)
        .setScale(PX * s)
        .setDepth(5);
      if (k !== "bush") this.tweens.add({ targets: img, angle: { from: -2, to: 2 }, duration: 1500 + x, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    });
    const hx = GAME_W - 140;
    this.add
      .image(hx, hf(hx) + 8, "house")
      .setOrigin(0.5, 1)
      .setScale(PX)
      .setDepth(6);
    this.add
      .sprite(hx - 125, hf(hx - 125) + 6, "client0")
      .setOrigin(0.5, 1)
      .setScale(PX)
      .setDepth(7)
      .play("client_wave");
    this.add
      .particles(hx + 11 * PX, hf(hx) + 8 - 32 * PX, "p_smoke", {
        speedY: { min: -40, max: -25 },
        speedX: { min: 5, max: 20 },
        scale: { start: 2, end: 6 },
        alpha: { start: 0.7, end: 0 },
        lifespan: 3000,
        frequency: 500,
      })
      .setDepth(5);
    for (let x = 40; x < GAME_W; x += 140 + (x % 3) * 40)
      this.add
        .image(x, hf(x) + 3, "tuft")
        .setOrigin(0.5, 1)
        .setScale(PX)
        .setDepth(30);

    this.parade = new ParadeTruck(this, hf, Save.get("color"), "cake");
    this.parade.x = 120;

    // sobra de altura em telas altas: centraliza logo e botões
    this.top = Math.max(0, (GAME_H - 720) * 0.35);
    this.buildLogo();

    // botões
    const by = this.top + 338 + (Screen.portrait ? 60 : 0);
    const gap = Screen.portrait ? 100 : 76;
    const bh = Screen.portrait ? 18 : 14;
    this.btns = [
      UI.button(this, GAME_W / 2, by, "JOGAR", { w: 80, h: bh, color: COL.yellow, size: 32, onClick: () => UI.go(this, "Levels") }),
      UI.button(this, GAME_W / 2, by + gap, "MULTIPLAYER", { w: 80, h: bh, color: COL.pink, size: 32, onClick: () => this.openLobby() }),
      UI.button(this, GAME_W / 2, by + gap * 2, "GARAGEM", { w: 80, h: bh, color: COL.blue, size: 32, onClick: () => UI.go(this, "Garage") }),
    ];
    this.nav = UI.keyNav(this, this.btns, { depth: 80, focusDelay: 1000 });
    this.btns.forEach((b, i) => {
      b.setScale(0);
      this.tweens.add({ targets: b, scale: 1, duration: 420, delay: 500 + i * 110, ease: "Back.easeOut" });
    });

    // som e moedas
    this.sndBtn = UI.iconButton(this, 48, 44, Sfx.muted ? "i_mute" : "i_sound", (img) => {
      Sfx.setMuted(!Sfx.muted);
      img.setTexture(Sfx.muted ? "i_mute" : "i_sound");
    });
    this.add.image(GAME_W - 150, 44, Art.panel(this, 38, 12, COL.cream)).setScale(PX).setDepth(60);
    this.add.image(GAME_W - 202, 40, "coin").setScale(PX).setDepth(61);
    UI.text(this, GAME_W - 130, 38, String(Save.get("coins")), 24, "#ffd75e", { depth: 61 });

    UI.text(this, GAME_W / 2, GAME_H - 22, Screen.portrait ? "SEGURE PARA ACELERAR  •  SOLTE PARA FREAR" : "SEGURE PARA ACELERAR  •  SOLTE PARA FREAR  •  ENTREGUE INTEIRO!", 16, "#ffffff", {
      depth: 60,
      stroke: 4,
      fit: true,
    });

    UI.transitionIn(this);
    this.input.once("pointerdown", () => Sfx.unlock());
    this.input.keyboard.once("keydown", () => Sfx.unlock());

    this.events.once("shutdown", () => Lobby.isOpen && Lobby.close());

    if (this.joinCode) this.time.delayedCall(450, () => this.openLobby(this.joinCode));
  }

  buildLogo() {
    const logo = this.registry.get("logo");
    const S = 5;
    const gap = 7.5;
    this.letters = [];
    logo.forEach((word, wi) => {
      const total = word.reduce((s, l) => s + (l.w - gap) * S, 0) + gap * S;
      let x = GAME_W / 2 - total / 2 + (wi ? 36 : -36);
      const y = this.top + (wi ? 196 : 92);
      word.forEach((l, i) => {
        const img = this.add
          .image(x + (l.w * S) / 2, y, l.key)
          .setScale(S)
          .setDepth(70 - i * 0.01);
        x += (l.w - gap) * S;
        const ty = img.y;
        img.y = -120;
        this.tweens.add({
          targets: img,
          y: ty,
          duration: 700,
          delay: 80 + (wi * 6 + i) * 70,
          ease: "Bounce.easeOut",
          onComplete: () =>
            this.tweens.add({
              targets: img,
              y: ty - 8,
              duration: 600,
              yoyo: true,
              repeat: -1,
              ease: "Sine.easeInOut",
              delay: i * 90,
            }),
        });
        this.letters.push(img);
      });
    });
    // cargas pulando ao lado do logo
    const dx = Math.min(330, GAME_W / 2 - 60);
    const up = Screen.portrait ? -110 : 0;
    const deco = [
      ["cargo_cake", GAME_W / 2 - dx, this.top + 140 + up, -8],
      ["cargo_gift", GAME_W / 2 + dx, this.top + 230 + up * 0.4, 8],
      ["cargo_eggs", GAME_W / 2 - dx, this.top + 260 + (Screen.portrait ? 30 : 0), -4],
    ];
    deco.forEach(([k, x, y, ang], i) => {
      const img = this.add.image(x, y, k).setScale(PX * 1.3).setDepth(69).setAngle(ang).setAlpha(0);
      this.tweens.add({ targets: img, alpha: 1, duration: 300, delay: 1200 + i * 150 });
      this.tweens.add({ targets: img, y: y - 14, angle: -ang, duration: 900 + i * 120, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    });
    // brilhinhos
    this.time.addEvent({
      delay: 400,
      loop: true,
      callback: () => {
        const l = Phaser.Utils.Array.GetRandom(this.letters);
        const s = this.add
          .image(l.x + Phaser.Math.Between(-20, 20), l.y + Phaser.Math.Between(-30, 10), "p_star")
          .setScale(0)
          .setDepth(71);
        this.tweens.add({ targets: s, scale: 3, angle: 90, duration: 250, yoyo: true, onComplete: () => s.destroy() });
      },
    });
  }

  relayout() {
    this.scene.restart();
  }

  openLobby(code) {
    Sfx.unlock();
    if (this._leaving) return;
    Lobby.open((data) => UI.go(this, "Draw", data), code);
  }

  update(t, dt) {
    this.bd.update(0, 0, dt);
    this.parade.update(dt);
  }
}
