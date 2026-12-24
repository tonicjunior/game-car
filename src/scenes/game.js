// ============================================================
//  Corrida de entrega (solo e multiplayer)
// ============================================================

const STEP_MS = 1000 / 60;

class GameScene extends Phaser.Scene {
  constructor() {
    super("Game");
  }

  init(data) {
    data = data || {};
    this.mode = data.mode || "solo";
    this.biomeKey = data.biome || "campo";
    this.B = BIOMES[this.biomeKey];
    this.seed = data.seed != null ? data.seed : Track.randomSeed();
    this.track = data.track || Track.build(this.B, this.seed);
    this._leaving = false;
  }

  create() {
    const B = this.B;
    this.multi = this.mode === "multi";
    this.state = "intro"; // intro -> countdown -> race -> crashed -> finished
    this.paused = false;
    this.time.paused = false; // o relógio da cena sobrevive ao restart
    this.stopMs = 0;
    this.raceTime = 0;
    this.raceSteps = 0;
    this.acc = 0;
    this.steps = 0;
    this.crashes = 0;
    this.lives = LIVES;
    this.out = this.oppOut = false; // ficou sem vidas
    this.resultsC = null;
    this.coinsGot = 0;
    this.cpIndex = -1;
    this.coinPtr = 0;
    this.flipT = 0;
    this.offs = [];
    this.impacts = [];
    this.resultsShown = false;
    this.resultsReady = false;
    this.nav = null;
    this.myRematch = this.oppRematch = this.oppGone = false;
    this.pauseUI = null;
    this.rematchBtn = null;
    // a instância da cena é reaproveitada: zera tudo da partida anterior
    this.remote = null;
    this.ghostData = null;
    this.rec = null;
    this.youTag = null;
    this.waitTxt = null;
    this.offArrow = this.offTxt = this.oppIco = null;
    this.finishTime = undefined;
    this.oppFinished = false;
    this.oppTime = null;
    this.oppProgress = 0;
    this.ctrl = null;
    this.danger = 0;
    this.airVel = null;
    this.preVel = { x: 0, y: 0 };
    this.fx = { dust: 0, smoke: 0, sweat: 0, speed: 0, blink: 2000 };

    this.terrain = new Terrain(this, B, this.seed, { track: this.track });
    const sx = 300;
    this.spawnX = sx;
    this.truck = new Truck(this, sx, this.terrain.groundY(sx) - 40, Save.get("color"), B.cargo);

    this.setupCameras();
    this.buildBackdrop();

    this.makeParticles();

    // oponente ou fantasma
    if (this.multi) this.oppColor = truckColor(Net.opp.color).key;
    if (this.multi) {
      this.remote = new RemoteTruck(this, this.oppColor, B.cargo, Net.opp.nick, 1);
      this.remote.setState(this.truck.state());
      this.remote.onFx = (c, dt) => this.remoteFx(c, dt);
      this.oppFinished = false;
      this.oppTime = null;
      this.oppProgress = 0;
    } else {
      this.ghostData = Save.ghost(B.key);
      if (this.ghostData && this.ghostData.v === 3 && this.ghostData.seed === this.seed && this.ghostData.f && this.ghostData.f.length) {
        this.remote = new RemoteTruck(this, Save.get("color"), B.cargo, "SEU MELHOR", 0.38);
      }
      this.rec = [];
    }

    this.lateHud();
    this.setupInput();
    if (this.multi) this.setupNet();

    Sfx.playMusic(B.music);
    Sfx.startEngine();
    this.events.once("shutdown", () => this.cleanup());

    UI.transitionIn(this);
    this.intro();
  }

  // ---------------------------------------------------------
  // Três câmeras: fundo, mundo (com zoom em tela em pé) e interface. Assim o
  // zoom não mexe no tamanho dos botões nem do céu.
  setupCameras() {
    const cams = this.cameras;
    this.uiCam = cams.add(0, 0, GAME_W, GAME_H);
    this.bgCam = cams.add(0, 0, GAME_W, GAME_H);
    this.bgCam.setBackgroundColor(this.B.sky[1]);
    // o fundo é desenhado primeiro
    cams.cameras.splice(cams.cameras.indexOf(this.bgCam), 1);
    cams.cameras.unshift(this.bgCam);
    this.fitCameras();
  }
  fitCameras() {
    [this.bgCam, this.cameras.main, this.uiCam].forEach((c) => c.setSize(GAME_W, GAME_H));
    this.cameras.main.setZoom(Screen.zoom);
    const p = this.camTarget(this.truck.x, this.truck.y);
    this.cameras.main.setScroll(p.x, p.y);
    this.camBaseY = p.y;
  }
  // rolagem que põe o ponto (x, y) no lugar certo da tela
  camTarget(x, y) {
    const z = Screen.zoom;
    return { x: x + (0.2 * GAME_W) / z - GAME_W / 2, y: y - (0.06 * GAME_H) / z - GAME_H / 2 };
  }
  routeCameras() {
    const bg = this.bgCam.id,
      ui = this.uiCam.id,
      world = this.cameras.main.id;
    this.children.list.forEach((o) => {
      const mine = o.scrollFactorX !== 0 ? world : o.depth < 10 ? bg : ui;
      o.cameraFilter = (bg | ui | world) & ~mine;
    });
  }
  toScreen(x, y) {
    const c = this.cameras.main;
    return [(x - c.scrollX - GAME_W / 2) * c.zoom + GAME_W / 2, (y - c.scrollY - GAME_H / 2) * c.zoom + GAME_H / 2];
  }
  toWorld(x, y) {
    const c = this.cameras.main;
    return [(x - GAME_W / 2) / c.zoom + c.scrollX + GAME_W / 2, (y - GAME_H / 2) / c.zoom + c.scrollY + GAME_H / 2];
  }

  // cria objetos com fn e devolve a lista deles, para refazer ao girar a tela
  newObjects(fn) {
    const before = new Set(this.children.list);
    fn();
    return this.children.list.filter((o) => !before.has(o));
  }
  buildBackdrop(again) {
    const des = this.B.key === "deserto";
    const extra = GAME_H - 720;
    this.bdObjs = this.newObjects(() => {
      this.bd = new Backdrop(this, this.B, {
        camBaseY: this.camBaseY,
        sunX: GAME_W * (des ? 0.64 : 0.7),
        sunY: (des ? 260 : 200) + extra * 0.3,
        noBirds: again,
      });
    });
  }
  lateHud() {
    this.hudObjs = this.newObjects(() => this.buildHud());
  }

  // girou o celular ou mudou a janela no meio da corrida
  relayout() {
    const paused = !!this.pauseUI;
    if (paused) this.togglePause();
    const drop = (o) => {
      this.tweens.killTweensOf(o);
      o.destroy();
    };
    this.hudObjs.forEach(drop);
    this.bdObjs.forEach(drop);
    this.fitCameras();
    this.buildBackdrop(true);
    this.lateHud();
    this.hint.setVisible(this.state === "intro" || this.state === "waiting" || this.state === "countdown");
    if (this.waitTxt && this.waitTxt.active) this.waitTxt.x = GAME_W / 2;
    if (this.resultsC) {
      this.tweens.killTweensOf(this.resultsC);
      this.resultsC.setPosition(GAME_W / 2, GAME_H / 2 + 20);
    }
    this.updateCamera(16, true);
    this.ptr = {};
    if (paused && !this.pauseUI) this.togglePause();
  }

  cleanup() {
    Sfx.stopEngine();
    this.offs.forEach((f) => f());
    this.offs = [];
  }

  // ---------------------------------------------------------
  makeParticles() {
    const B = this.B;
    this.dust = this.add
      .particles(0, 0, "p_dust", {
        speedX: { min: -120, max: -30 },
        speedY: { min: -90, max: -20 },
        scale: { start: 3, end: 0 },
        alpha: { start: 0.9, end: 0 },
        lifespan: 600,
        gravityY: 120,
        tint: [B.topLight, B.top, B.dirt],
        emitting: false,
      })
      .setDepth(25);
    this.smoke = this.add
      .particles(0, 0, "p_smoke", {
        speedX: { min: -60, max: -20 },
        speedY: { min: -50, max: -20 },
        scale: { start: 1.2, end: 4 },
        alpha: { start: 0.6, end: 0 },
        lifespan: 700,
        tint: 0xe8e4f0,
        emitting: false,
      })
      .setDepth(17);
    this.sparkle = this.add
      .particles(0, 0, "p_star", {
        speed: { min: 80, max: 220 },
        scale: { start: 2.5, end: 0 },
        lifespan: 450,
        tint: [0xffd75e, 0xffffff],
        emitting: false,
      })
      .setDepth(40);
    this.bits = this.add
      .particles(0, 0, "p_px", {
        speed: { min: 150, max: 420 },
        angle: { min: 200, max: 340 },
        gravityY: 900,
        scale: { min: 2, max: 5 },
        rotate: { min: 0, max: 360 },
        lifespan: 1200,
        tint: CARGOS[B.cargo].bits,
        emitting: false,
      })
      .setDepth(40);
    this.confetti = this.add
      .particles(0, 0, "p_px", {
        speed: { min: 250, max: 650 },
        angle: { min: 230, max: 310 },
        gravityY: 700,
        scale: { min: 2, max: 4.5 },
        rotate: { min: 0, max: 360 },
        lifespan: 2400,
        tint: [0xf78fa7, 0xffd75e, 0x6ec3f0, 0x7fdc8c, 0xffffff, 0xb18cf0],
        emitting: false,
      })
      .setDepth(45);
    this.poof = this.add
      .particles(0, 0, "p_smoke", {
        speed: { min: 60, max: 200 },
        scale: { start: 3, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 500,
        tint: 0xffffff,
        emitting: false,
      })
      .setDepth(41);
    this.hearts = this.add
      .particles(0, 0, "p_heart", {
        speedY: { min: -160, max: -80 },
        speedX: { min: -60, max: 60 },
        scale: { start: 3, end: 1.5 },
        alpha: { start: 1, end: 0 },
        lifespan: 1400,
        emitting: false,
      })
      .setDepth(42);
  }

  // ---------------------------------------------------------
  buildHud() {
    const D = 100;
    const fixed = (o) => o.setScrollFactor(0).setDepth(D);
    // pausa e som
    UI.cornerButton(this, 0, "i_pause", COL.yellow, () => this.togglePause(), { depth: D });
    UI.soundButton(this, 1, { depth: D });

    // deitado: vidas em cima da barra de progresso, no centro do topo.
    // em pé: botões, vidas e relógio numa linha só, a barra logo abaixo e as
    // moedas no canto inferior direito
    const tall = Screen.portrait;
    const bw = tall ? 580 : Math.min(520, GAME_W - 760),
      bx = tall ? 54 : GAME_W / 2 - bw / 2,
      by = tall ? 142 : 100;
    this.prog = { x: bx, w: bw, y: by };
    const g = fixed(this.add.graphics());
    g.fillStyle(COL.ink, 1);
    g.fillRoundedRect(bx - 8, by - 12, bw + 16, 24, 8);
    g.fillStyle(0xfff6e9, 1);
    g.fillRect(bx - 2, by - 6, bw + 4, 12);
    g.fillStyle(0xf1dcc8, 1);
    g.fillRect(bx - 2, by + 2, bw + 4, 4);
    this.terrain.checkpoints.forEach((cp) => {
      const done = this.terrain.checkpoints.indexOf(cp) <= this.cpIndex;
      const px = bx + (cp.x / this.terrain.finishX) * bw;
      g.fillStyle(COL.ink, 1);
      g.fillRect(px - 2, by - 12, 4, 24);
      cp.hud = fixed(this.add.rectangle(px, by - 18, 10, 10, done ? 0x7fdc8c : 0xf0605d).setStrokeStyle(3, COL.ink));
    });
    this.progFill = fixed(this.add.rectangle(bx - 2, by - 6, 1, 8, 0x9be37a).setOrigin(0, 0));
    fixed(this.add.image(bx + bw + 22, by - 2, "i_house").setScale(PX));
    if (this.remote) {
      this.oppIco = fixed(this.add.image(bx, by + 16, "truck_" + (this.multi ? this.oppColor : Save.get("color")) + "_ico").setScale(3));
      if (!this.multi) this.oppIco.setAlpha(0.5);
    }
    this.myIco = fixed(this.add.image(bx, by - 18, "truck_" + Save.get("color") + "_ico").setScale(PX));

    // tempo e moedas
    const [tx, ty, mx, my] = tall ? [GAME_W - 116, 54, GAME_W - 116, GAME_H - 48] : [GAME_W - 120, 44, GAME_W - 120, 104];
    fixed(this.add.image(tx, ty, Art.panel(this, 52, 12, COL.cream)).setScale(PX));
    fixed(this.add.image(tx - 80, ty - 4, "i_clock").setScale(PX));
    this.timeTxt = UI.text(this, tx + 20, ty - 6, "00:00.0", 24, "#ffffff", { fixed: true, depth: D + 1 });
    fixed(this.add.image(mx, my, Art.panel(this, 52, 12, COL.cream)).setScale(PX));
    this.coinIcon = fixed(this.add.image(mx - 80, my - 4, "coin").setScale(PX));
    this.coinTxt = UI.text(this, mx + 20, my - 6, this.coinsGot + "/" + this.terrain.totalCoins, 24, "#ffd75e", { fixed: true, depth: D + 1 });

    // vidas: cada queda ou pancada gasta uma
    const lx = tall ? 354 : GAME_W / 2,
      ly = tall ? 54 : by - 66;
    fixed(this.add.image(lx, ly, Art.panel(this, 40, 12, COL.cream)).setScale(PX));
    this.lifeIcons = [];
    for (let i = 0; i < LIVES; i++) this.lifeIcons.push(fixed(this.add.image(lx + (i - 1) * 44, ly - 4, "p_heart").setScale(PX)));
    this.drawLives(false);

    // aviso em cima da carga quando ela está quase caindo
    this.warn = this.add.image(0, 0, "p_warn").setScale(PX).setDepth(40).setVisible(false);

    this.hint = UI.text(this, GAME_W / 2, GAME_H - (tall ? 200 : 70), tall ? "SEGURE PARA ACELERAR\nSOLTE PARA FREAR\nNO AR: SEGURAR EMPINA\nSOLTAR BAIXA A FRENTE" : "SEGURE PARA ACELERAR  •  SOLTE PARA FREAR\nNO AR: SEGURAR EMPINA  •  SOLTAR BAIXA A FRENTE", tall ? 28 : 20, "#ffffff", {
      fixed: true,
      depth: D,
      fit: true,
      stroke: 5,
      lineSpacing: 8,
    });

    // indicador do oponente fora da tela
    if (this.remote) {
      this.offArrow = fixed(this.add.image(0, 0, "i_arrowR").setScale(PX).setVisible(false));
      this.offTxt = UI.text(this, 0, 0, "", 16, "#ffffff", { fixed: true, depth: D, stroke: 4 }).setVisible(false);
    }
  }

  // ---------------------------------------------------------
  setupInput() {
    this.input.addPointer(2);
    this.keys = this.input.keyboard.addKeys("SPACE,RIGHT,UP,W,D,ESC,P,R");
    this.ptr = {};
    this.input.on("pointerdown", (p, over) => {
      Sfx.unlock();
      if (over && over.length) return;
      if (this.paused) return;
      this.ptr[p.id] = true;
    });
    const up = (p) => delete this.ptr[p.id];
    this.input.on("pointerup", up);
    this.input.on("pointerupoutside", up);
    this.input.keyboard.on("keydown", () => Sfx.unlock());
    this.keys.ESC.on("down", () => this.togglePause());
    this.keys.P.on("down", () => this.togglePause());
    this.keys.R.on("down", () => {
      if (!this.multi && !this.paused && (this.state === "race" || this.state === "crashed" || this.resultsReady)) this.restart();
    });
    this.game.events.on("blur", this.onBlur, this);
    this.offs.push(() => this.game.events.off("blur", this.onBlur, this));
  }
  onBlur() {
    this.ptr = {};
    if (!this.multi && this.state === "race" && !this.paused) this.togglePause();
  }

  // um botão só: segurou acelera, soltou freia
  controls() {
    const k = this.keys;
    // toque cancelado pelo navegador não avisa: confere se o dedo ainda está lá
    for (const id in this.ptr) {
      const p = this.input.manager.pointers[id];
      if (p && !p.isDown) delete this.ptr[id];
    }
    const gas = k.SPACE.isDown || k.RIGHT.isDown || k.D.isDown || k.UP.isDown || k.W.isDown || Object.keys(this.ptr).length > 0;
    return { gas };
  }

  // ---------------------------------------------------------
  setupNet() {
    const on = (t, f) => this.offs.push(Net.on(t, f));
    on("s", (d) => {
      this.remote.setState(d);
      this.oppProgress = d.p || 0;
    });
    on("crash", () => {
      if (!this.remote.cur) return;
      this.poof.explode(12, this.remote.x, this.remote.y - 30);
      UI.float(this, this.remote.x, this.remote.y - 110, "CAIU!", "#ff9a9a", 20);
    });
    on("fin", (d) => {
      this.oppFinished = true;
      this.oppTime = d.time;
      if (this.state !== "finished") this.loseRace();
    });
    on("out", () => {
      this.oppOut = true;
      if (this.state !== "finished" && !this.out) this.rivalOut();
    });
    on("ready", (d) => {
      if (Net.isHost && d.seed === this.seed) this.tryGo();
    });
    on("go", () => {
      if (this.state === "waiting") this.countdown();
    });
    on("rematch", () => {
      this.oppRematch = true;
      if (this.rematchBtn) this.rematchInfo.setText(this.myRematch ? "" : "O RIVAL QUER REVANCHE!");
      if (Net.isHost && this.myRematch) this.newRace();
    });
    on("start", (d) => this.scene.start("Draw", { mode: "multi", biome: d.biome, seed: d.seed, track: d.track }));
    const gone = () => {
      if (this._leaving) return;
      this.oppGone = true;
      this.showMessage("O RIVAL SAIU DA CORRIDA", () => UI.go(this, "Menu"));
    };
    on("leave", gone);
    on("disconnected", gone);
    if (!Net.conn) this.time.delayedCall(400, gone); // saiu durante o carregamento
  }
  tryGo() {
    if (this.state === "waiting" && Net.readySeeds[this.seed]) {
      Net.send({ t: "go" });
      this.countdown();
    }
  }
  newRace() {
    const d = Net.drawTrack();
    Net.readySeeds = {};
    Net.send(d);
    this.scene.start("Draw", { mode: "multi", biome: d.biome, seed: d.seed, track: d.track });
  }

  // ---------------------------------------------------------
  intro() {
    if (this.multi) {
      // a pista já foi apresentada no sorteio: é só esperar o rival carregar
      this.time.delayedCall(450, () => {
        this.state = "waiting";
        this.waitTxt = UI.text(this, GAME_W / 2, 260, "ESPERANDO O RIVAL...", 32, "#ffffff", { fixed: true, depth: 300 });
        this.tweens.add({ targets: this.waitTxt, alpha: 0.4, duration: 500, yoyo: true, repeat: -1 });
        Net.send({ t: "ready", seed: this.seed });
        if (Net.isHost) this.tryGo();
      });
      return;
    }
    const B = this.B;
    const banner = this.add.container(GAME_W / 2, -260).setScrollFactor(0).setDepth(300);
    const map = Art.trackMap(this, B, this.track);
    const p = this.add.image(0, 0, Art.panel(this, 164, 74, COL.cream)).setScale(PX);
    const t1 = UI.text(this, 0, -150, B.name.toUpperCase(), 40, "#ffffff");
    const t2 = UI.text(this, 0, -96, "PISTA: " + map.style.name.toUpperCase(), 20, COL.inkS, { stroke: 0, shadow: false });
    const frame = this.add.rectangle(0, -4, map.w * PX + 8, map.h * PX + 8, COL.ink);
    const img = this.add.image(0, -4, map.key).setScale(PX);
    const ic = this.add.image(-200, 102, "cargo_" + B.cargo).setScale(PX);
    const t3 = UI.text(this, -165, 100, "ENTREGUE: " + B.cargoName.toUpperCase(), 20, COL.inkS, { ox: 0, stroke: 0, shadow: false });
    banner.add([p, t1, t2, frame, img, ic, t3]);
    this.tweens.add({ targets: ic, angle: { from: -8, to: 8 }, duration: 300, yoyo: true, repeat: -1 });
    this.tweens.add({
      targets: banner,
      y: Screen.portrait ? 410 : 320,
      duration: 500,
      ease: "Back.easeOut",
      onComplete: () =>
        this.tweens.add({
          targets: banner,
          y: -260,
          delay: 1600,
          duration: 350,
          ease: "Back.easeIn",
          onComplete: () => {
            banner.destroy();
            this.countdown();
          },
        }),
    });
  }

  countdown() {
    if (this.waitTxt) this.waitTxt.destroy();
    this.state = "countdown";
    ["3", "2", "1", "VAI!"].forEach((s, i) =>
      this.time.delayedCall(i * 650, () => {
        const t = UI.text(this, GAME_W / 2, 280, s, i === 3 ? 120 : 140, i === 3 ? "#b4f08a" : "#ffffff", { fixed: true, depth: 300 });
        t.setScale(0.2).setAngle(i % 2 ? 8 : -8);
        this.tweens.add({ targets: t, scale: 1, angle: 0, duration: 260, ease: "Back.easeOut" });
        this.tweens.add({ targets: t, alpha: 0, scale: 1.6, delay: 380, duration: 250, onComplete: () => t.destroy() });
        Sfx.play(i < 3 ? "beep" : "go");
        if (i === 3) {
          this.state = "race";
          this.tweens.add({ targets: this.hint, alpha: 0, delay: 3500, duration: 800 });
          if (this.multi) {
            const you = UI.text(this, 0, 0, "VOCÊ", 16, "#ffd75e", { depth: 40 });
            this.youTag = you;
            this.time.delayedCall(3500, () => this.tweens.add({ targets: you, alpha: 0, duration: 400, onComplete: () => (this.youTag = null) }));
          }
        }
      })
    );
  }

  // ---------------------------------------------------------
  update(time, dt) {
    dt = Math.min(dt, 100);
    if (this.stopMs > 0) {
      this.stopMs -= dt; // tempo real: termina mesmo com a física parada
      if (this.stopMs <= 0) this.stopMs = 0;
    } else if (!this.paused) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP_MS && n < 6) {
        this.fixedStep();
        this.acc -= STEP_MS;
        n++;
      }
      if (n >= 6) this.acc = 0;
    }
    const alpha = this.paused ? 1 : clamp(this.acc / STEP_MS, 0, 1);
    this.truck.sync(this.paused ? 0 : dt, alpha);
    if (this.remote && !this.multi && this.ghostData) this.playGhost(alpha);
    if (this.remote) this.remote.update(this.paused ? 0 : dt);
    this.updateCamera(dt);
    this.updateFx(dt);
    this.updateHud(dt);
    this.routeCameras();
  }

  // fantasma: interpola entre os quadros gravados (1 quadro a cada 3 passos)
  playGhost(alpha) {
    if (this.state !== "race" && this.state !== "crashed" && this.state !== "finished") return;
    const f = this.ghostData.f;
    const pos = Math.min(f.length - 1, Math.max(0, this.raceSteps - 1 + (this.state === "race" ? alpha : 0)) / 3);
    const i = Math.floor(pos),
      j = Math.min(f.length - 1, i + 1),
      u = pos - i;
    const a = f[i],
      b = f[j];
    // quadros muito distantes = o recorde renasceu ali: não interpola
    const L = Math.abs(b[0] - a[0]) > 200 ? 0 : u;
    const m = (k) => a[k] + (b[k] - a[k]) * L;
    const ma = (k) => a[k] + wrapAngle(b[k] - a[k]) * L;
    this.remote.setExact({ x: m(0), y: m(1), a: ma(2), w: ma(3), cx: m(4), cy: m(5), ca: ma(6) });
  }

  fixedStep() {
    const racing = this.state === "race";
    this.truck.snapshot();
    const c = this.controls();
    this.ctrl = c;
    if (this.state === "finished" && this.finishTime != null) {
      // piloto automático: estaciona perto do cliente
      const T = this.truck;
      const stopX = this.terrain.finishX + 90;
      this.truck.drive(T.x < stopX && T.speed < 3, T.x < stopX);
      if (T.x >= stopX - 60) {
        // freio de chegada (suave para a carga não escorregar)
        const M = Phaser.Physics.Matter.Matter;
        [T.body, ...T.wheels].forEach((b) => M.Body.setVelocity(b, { x: b.velocity.x * 0.96, y: b.velocity.y }));
      }
    } else this.truck.drive(c.gas, racing);
    const bv = this.truck.body.velocity;
    this.preVel = { x: bv.x, y: bv.y };
    this.matter.world.step(STEP_MS);
    this.truck.readContacts(this.matter.world.engine.pairs.list);
    this.steps++;

    if (racing) {
      this.raceTime += STEP_MS / 1000;
      this.raceSteps++;
      this.checkRace();
    }
    // manda desde a largada, para o rival já aparecer apoiado no chão
    if (this.multi && this.steps % 3 === 0) {
      const s = this.truck.state();
      s.t = "s";
      s.n = this.steps;
      s.gas = racing && c.gas ? 1 : 0;
      s.p = Math.round((this.truck.x / this.terrain.finishX) * 1000) / 1000;
      Net.send(s);
    }
    // grava o fantasma só com o relógio correndo: o quadro N corresponde
    // sempre ao passo 3N da corrida (antes gravava repetido durante as batidas)
    if (!this.multi && racing && (this.raceSteps - 1) % 3 === 0 && this.rec.length < 8000) {
      const s = this.truck.state();
      this.rec.push([s.x, s.y, s.a, s.w, s.cx, s.cy, s.ca].map((v) => Math.round(v * 100) / 100));
    }
  }

  checkRace() {
    const T = this.truck;
    const t = this.terrain;
    const x = T.x;
    // queda da carga / capotagem
    if (T.cargoHit) return this.crash("cargo");
    if (T.headHit) return this.crash("head");
    const rel = T.cargoRel();
    if (Math.abs(rel.x) > 130 || rel.y > 90 || rel.y < -260) return this.crash("cargo");
    if (Math.abs(wrapAngle(T.body.angle)) > 2.1) {
      this.flipT += STEP_MS;
      if (this.flipT > 900) return this.crash("head");
    } else this.flipT = 0;
    if (T.y > TERRAIN.BOTTOM - 100) return this.crash("cargo");

    // tempo no ar / aterrissagem
    if (!T.isGrounded) {
      T.airTime += STEP_MS / 1000;
      this.airVel = this.preVel;
    } else {
      if (T.airTime > 0.12) {
        // força do impacto = velocidade contra a normal do chão
        const s = t.slopeAt(x);
        const n = 1 / Math.sqrt(1 + s * s);
        const v = this.airVel || this.preVel;
        const impact = (-s * v.x + v.y) * n;
        (this.impacts = this.impacts || []).push(Math.round(impact * 10) / 10);
        if (T.airTime > 0.3 || impact > DRIVE.crackImpact) this.landed(T.airTime, impact);
        if (this.state !== "race") return;
      }
      T.airTime = 0;
    }

    // checkpoints
    const cps = t.checkpoints;
    while (this.cpIndex + 1 < cps.length && x > cps[this.cpIndex + 1].x) {
      this.cpIndex++;
      this.reachCheckpoint(cps[this.cpIndex]);
    }

    // moedas
    const coins = t.coins;
    while (this.coinPtr < coins.length && coins[this.coinPtr].x < x - 250) this.coinPtr++;
    const tp = T.local(0, -20);
    const cg = T.cargo.position;
    for (let i = this.coinPtr; i < coins.length && coins[i].x < x + 250; i++) {
      const co = coins[i];
      if (co.taken) continue;
      const d1 = (co.x - tp[0]) ** 2 + (co.y - tp[1]) ** 2;
      const d2 = (co.x - cg.x) ** 2 + (co.y - cg.y) ** 2;
      if (d1 < 72 * 72 || d2 < 44 * 44) this.collect(co);
    }

    // chegada
    if (x > t.finishX) this.finish();
  }

  // ---------------------------------------------------------
  landed(air, impact = 0) {
    const T = this.truck;
    const hard = impact > DRIVE.crackImpact;
    const big = air > 0.8 || hard;
    Sfx.play(big ? "bigland" : "land");
    T.wheels.forEach((w) => this.dust.explode(big ? 10 : 5, w.position.x, w.position.y + 16));
    this.tweens.killTweensOf(T.view);
    T.view.squash = big ? 0.8 : 0.9;
    this.tweens.add({ targets: T.view, squash: 1, duration: 260, ease: "Back.easeOut" });
    if (big) this.shake(140, hard ? 0.008 : 0.004);
    if (hard) this.hitStop(60);
    if (hard) return this.damageCargo();
    if (air > 0.8) {
      // pouso suave depois de um voo: bônus!
      const bonus = air > 1.4 ? 3 : air > 1.1 ? 2 : 1;
      this.coinsGot += bonus;
      this.coinTxt.setText(this.coinsGot + "/" + this.terrain.totalCoins);
      UI.float(this, T.x, T.y - 110, `VOO ${air.toFixed(1)}s  +${bonus}`, "#b9e8ff", 24);
      this.sparkle.explode(10, T.x, T.y - 60);
      Sfx.play("wow");
    }
  }

  // pouso forte: a carga racha e gasta uma vida, mas a corrida continua
  damageCargo() {
    const T = this.truck;
    const cp = T.cargo.position;
    Sfx.play("break");
    if (this.lives <= 1) return this.crash("broke");
    this.loseLife();
    this.bits.explode(8, cp.x, cp.y);
    T.view.cargo.setTexture(`cargo_${this.B.cargo}_c${LIVES - this.lives}`);
    T.view.setFace("s");
    UI.float(this, cp.x, cp.y - 70, "CRAAACK!", "#ff9a9a", 24);
    this.toast(this.lives === 1 ? "ÚLTIMA VIDA!" : "CUIDADO NO POUSO!", "#ffb38a", 32, 210, 700);
  }

  loseLife() {
    this.lives = Math.max(0, this.lives - 1);
    this.drawLives(true);
  }

  drawLives(anim) {
    this.lifeIcons.forEach((ic, i) => {
      const ok = i < this.lives;
      ic.setAlpha(ok ? 1 : 0.35);
      if (ok) ic.clearTint();
      else ic.setTint(0x6a6070);
      if (anim && i === this.lives) {
        ic.setScale(PX * 1.8);
        this.tweens.add({ targets: ic, scale: PX, angle: { from: -25, to: 0 }, duration: 350, ease: "Back.easeOut" });
      }
    });
  }

  collect(co) {
    co.taken = true;
    this.coinsGot++;
    Sfx.play("coin");
    this.sparkle.explode(8, co.x, co.y);
    this.tweens.killTweensOf(co.img);
    co.img.setScrollFactor(0).setDepth(150).setPosition(...this.toScreen(co.x, co.y)).setScale(PX * Screen.zoom);
    this.tweens.add({
      targets: co.img,
      x: this.coinIcon.x,
      y: this.coinIcon.y,
      scale: PX * 0.8,
      duration: 450,
      ease: "Cubic.easeIn",
      onComplete: () => {
        co.img.destroy();
        this.coinTxt.setText(this.coinsGot + "/" + this.terrain.totalCoins);
        this.tweens.killTweensOf([this.coinIcon, this.coinTxt]);
        this.coinIcon.setScale(PX * 1.35);
        this.coinTxt.setScale(1.3);
        this.tweens.add({ targets: this.coinIcon, scale: PX, duration: 160, ease: "Back.easeOut" });
        this.tweens.add({ targets: this.coinTxt, scale: 1, duration: 160, ease: "Back.easeOut" });
      },
    });
  }

  reachCheckpoint(cp) {
    Sfx.play("checkpoint");
    cp.cloth.setTexture("cloth_on");
    cp.cloth.setScale(PX * 1.5);
    this.tweens.add({ targets: cp.cloth, scaleX: PX, scaleY: PX, duration: 400, ease: "Back.easeOut" });
    this.confetti.explode(25, cp.x, cp.y - 80);
    cp.hud.setFillStyle(0x7fdc8c);
    this.tweens.add({ targets: cp.hud, scale: 1.6, duration: 120, yoyo: true });
    this.toast("CHECKPOINT!", "#b4f08a", 36, 170, 600);
  }

  crash(reason) {
    if (this.state !== "race") return;
    this.state = "crashed";
    this.crashes++;
    this.loseLife();
    const T = this.truck;
    Sfx.play("crash");
    this.shake(300, 0.012);
    this.hitStop(90);
    this.truck.view.setFace("x");
    const cp = T.cargo.position;
    if (reason === "cargo" || reason === "broke") {
      Sfx.play("break");
      this.bits.explode(36, cp.x, cp.y);
      this.poof.explode(10, cp.x, cp.y);
      T.view.cargo.setVisible(false);
      this.toast(reason === "broke" ? "A ENCOMENDA QUEBROU!" : "A ENCOMENDA CAIU!", "#ff9a9a", 44, 230, 700);
    } else {
      this.poof.explode(14, T.x, T.y - 30);
      this.add
        .image(T.x + 40, T.y - 110, "p_bang")
        .setScale(PX * 1.5)
        .setDepth(40);
      this.toast("CAPOTOU!", "#ff9a9a", 48, 230, 700);
    }
    if (this.multi) Net.send({ t: "crash" });
    if (this.lives <= 0) {
      this.out = true;
      if (this.multi) Net.send({ t: "out" });
      this.time.delayedCall(1300, () => this.gameOver());
      return;
    }
    if (this.lives === 1) this.time.delayedCall(1700, () => this.state === "race" && this.toast("ÚLTIMA VIDA!", "#ffb38a", 36, 210, 800));
    // escurece rápido, renasce e corta a câmera direto no checkpoint
    // (sem a câmera "voar" de volta pela pista)
    this.time.delayedCall(1300, () => {
      if (this.state !== "crashed") return;
      const cam = this.cameras.main;
      cam.fadeOut(170, 58, 45, 63);
      cam.once("camerafadeoutcomplete", () => {
        this.respawn();
        this.updateCamera(16, true);
        cam.fadeIn(240, 58, 45, 63);
      });
    });
  }

  respawn() {
    if (this.state !== "crashed") return;
    const t = this.terrain;
    const x = this.cpIndex >= 0 ? t.checkpoints[this.cpIndex].x : this.spawnX;
    const y = t.groundY(x) - 40;
    this.poof.explode(16, x, y - 20);
    this.truck.respawn(x, y);
    this.truck.view.setFace("n");
    this.truck.view.cargo.setTexture("cargo_" + this.B.cargo);
    this.flipT = 0;
    this.children.list
      .filter((o) => o.texture && o.texture.key === "p_bang")
      .forEach((o) => o.destroy());
    this.tweens.add({ targets: this.truck.view.all, alpha: { from: 0.2, to: 1 }, duration: 140, repeat: 3 });
    Sfx.play("pop");
    this.state = "race";
  }

  finish() {
    if (this.state !== "race") return;
    this.state = "finished";
    this.finishTime = this.raceTime;
    const t = this.terrain;
    // fita rompe
    Sfx.play("ribbon");
    t.ribbons.forEach((r, i) =>
      this.tweens.add({
        targets: r,
        angle: i ? 330 : 30,
        alpha: 0,
        x: r.x + (i ? 80 : 40),
        y: r.y + 60,
        duration: 700,
        ease: "Cubic.easeOut",
      })
    );
    this.confetti.explode(70, t.finishX, t.finishY - 60);
    this.time.delayedCall(250, () => this.confetti.explode(50, t.finishX + 300, t.finishY - 100));
    t.client.play("client_jump");
    this.time.delayedCall(300, () => this.hearts.explode(6, t.client.x, t.client.y - 70));
    this.truck.view.setFace("h");
    this.toast("ENTREGUE!", "#b4f08a", 64, 230, 900);
    if (this.multi) {
      Net.send({ t: "fin", time: this.finishTime });
      Sfx.play("win");
    } else Sfx.play("win");
    this.time.delayedCall(1700, () => (this.multi ? this.multiResults() : this.soloResults()));
  }

  // acabaram as 3 vidas
  gameOver() {
    if (this.state === "finished") return;
    this.state = "finished";
    this.finishTime = null;
    Sfx.play("lose");
    if (this.multi) this.multiResults();
    else this.soloGameOver();
  }

  // o rival perdeu as 3 vidas: vitória
  rivalOut() {
    this.state = "finished";
    this.finishTime = null;
    this.truck.view.setFace("h");
    this.toast("O RIVAL FICOU SEM VIDAS!", "#b4f08a", 36, 230, 1000);
    Sfx.play("win");
    this.time.delayedCall(1700, () => this.multiResults());
  }

  loseRace() {
    if (this.state === "finished") return;
    this.state = "finished";
    this.finishTime = null;
    this.truck.view.setFace("s");
    this.toast("O RIVAL ENTREGOU PRIMEIRO!", "#ff9a9a", 36, 230, 1000);
    Sfx.play("lose");
    this.time.delayedCall(1700, () => this.multiResults());
  }

  // ---------------------------------------------------------
  updateCamera(dt, snap = false) {
    const cam = this.cameras.main,
      T = this.truck;
    let fx = T.rx != null && !snap ? T.rx : T.x,
      fy = T.ry != null && !snap ? T.ry : T.y;
    if (this.state === "finished" && this.finishTime != null) fx = Math.max(fx, this.terrain.finishX + 120);
    const look = clamp(T.speed * 22, -80, (0.42 * GAME_W) / Screen.zoom);
    const to = this.camTarget(fx + look, fy);
    const k = snap ? 1 : 1 - Math.pow(0.0025, dt / 1000);
    cam.scrollX = lerp(cam.scrollX, to.x, k);
    // sem mostrar abaixo do chão desenhado
    const maxY = TERRAIN.BOTTOM - 20 - GAME_H / 2 - GAME_H / 2 / cam.zoom;
    cam.scrollY = clamp(lerp(cam.scrollY, to.y, k * 0.8), -1600, maxY);
    this.bd.update(cam.scrollX, cam.scrollY, dt);
  }

  // poeira, fumaça e pouso do rival, com base no que ele mandou
  remoteFx(c, dt) {
    const f = this.fx,
      R = this.remote,
      wheels = [[c.wx, c.wy], [c.vx, c.vy]];
    f.rDust = (f.rDust || 0) - dt;
    if (c.gas && f.rDust <= 0) {
      f.rDust = 90;
      if (c.g & 1) this.dust.emitParticleAt(c.wx - 14, c.wy + 14);
      this.smoke.emitParticleAt(c.x - 68 * Math.cos(c.a), c.y - 68 * Math.sin(c.a) + 6);
    }
    if (!c.g) f.rAir = (f.rAir || 0) + dt;
    else {
      if (f.rAir > 250) {
        wheels.forEach((w) => this.dust.explode(5, w[0], w[1] + 16));
        this.tweens.killTweensOf(R.view);
        R.view.squash = 0.88;
        this.tweens.add({ targets: R.view, squash: 1, duration: 260, ease: "Back.easeOut" });
      }
      f.rAir = 0;
    }
  }

  updateFx(dt) {
    const T = this.truck,
      c = this.ctrl || { gas: false },
      f = this.fx;
    const racing = this.state === "race";
    const speed = Math.abs(T.speed);
    // motor
    Sfx.setEngine(racing && c.gas ? 1 : 0, speed);
    // poeira das rodas
    f.dust -= dt;
    if (racing && T.isGrounded && c.gas && f.dust <= 0) {
      f.dust = 70;
      const w = T.wheels[0];
      if (T.grounded[0]) this.dust.emitParticleAt(w.position.x - 14, w.position.y + 14);
    }
    // escapamento
    f.smoke -= dt;
    if (racing && c.gas && f.smoke <= 0) {
      f.smoke = 140;
      const p = T.local(-68, 6);
      this.smoke.emitParticleAt(p[0], p[1]);
    }
    // linhas de velocidade
    f.speed -= dt;
    if (speed > 6.5 && f.speed <= 0 && racing) {
      f.speed = 60;
      const s = this.add
        .image(GAME_W + 40, Phaser.Math.Between(150, GAME_H - 140), "p_speed")
        .setScrollFactor(0)
        .setDepth(27)
        .setScale(PX * Phaser.Math.FloatBetween(1, 3), PX * 0.5)
        .setAlpha(0.6);
      this.tweens.add({ targets: s, x: -100, duration: 260, onComplete: () => s.destroy() });
    }
    // expressão do gato
    const rel = T.cargoRel();
    this.danger = clamp(Math.max(Math.abs(rel.a) / 0.7, Math.abs(rel.x) / 34, -rel.y / 30), 0, 1);
    f.blink -= dt;
    if (this.state === "crashed") T.view.setFace("x");
    else if (this.state === "finished") T.view.setFace(this.out ? "x" : this.finishTime != null || this.oppOut ? "h" : "s");
    else if (this.danger > 0.65 || Math.abs(wrapAngle(T.body.angle)) > 1.1) {
      T.view.setFace("s");
      f.sweat -= dt;
      if (f.sweat <= 0) {
        f.sweat = 380;
        const hp = T.local(52, -60);
        const sw = this.add.image(hp[0], hp[1], "p_sweat").setScale(PX).setDepth(40);
        this.tweens.add({ targets: sw, x: hp[0] + 24, y: hp[1] + 26, alpha: 0, duration: 520, onComplete: () => sw.destroy() });
      }
    } else if (f.blink < 0) {
      T.view.setFace("b");
      if (f.blink < -130) f.blink = 2200 + Math.random() * 2000;
    } else if (!T.isGrounded && racing) T.view.setFace("h");
    else T.view.setFace(speed > 5 ? "h" : "n");
    const warn = racing && this.danger > 0.55;
    this.warn.setVisible(warn);
    if (warn) {
      const cp = T.view.cargo;
      this.warn.setPosition(cp.x, cp.y - 52).setScale(PX * (1 + Math.sin(this.time.now / 60) * 0.15));
    }
    if (this.youTag) this.youTag.setPosition(T.x + 20, T.y - 96);
  }

  updateHud() {
    const p = this.prog,
      T = this.truck;
    const frac = clamp(T.x / this.terrain.finishX, 0, 1);
    this.myIco.x = p.x + frac * p.w;
    this.myIco.y = p.y - 18 + Math.sin(this.time.now / 90) * (this.state === "race" && Math.abs(T.speed) > 1 ? 1.5 : 0);
    this.progFill.width = Math.max(1, frac * (p.w + 4));
    if (this.remote && this.remote.cur) this.oppIco.x = p.x + clamp(this.remote.x / this.terrain.finishX, 0, 1) * p.w;
    this.timeTxt.setText(fmtTime(this.raceTime));
    // seta do oponente fora da tela
    if (this.remote && this.remote.cur && this.offArrow) {
      const [rx, y0] = this.toScreen(this.remote.x, this.remote.y);
      const ry = clamp(y0 - 40, Screen.portrait ? 210 : 180, GAME_H - 160);
      const out = rx > GAME_W + 40 || rx < -40;
      this.offArrow.setVisible(out);
      this.offTxt.setVisible(out);
      if (out) {
        const right = rx > 0;
        const m = Math.round(Math.abs(this.remote.x - T.x) / 40);
        this.offArrow.setFlipX(!right).setPosition(right ? GAME_W - 36 : 36, ry);
        this.offTxt.setText((right ? "+" : "-") + m + "m").setPosition(right ? GAME_W - 90 : 90, ry);
      }
    }
  }

  // aviso no topo, abaixo do painel (que é mais alto com a tela em pé)
  toast(str, color, size, y, hold) {
    return UI.toast(this, str, color, size, y + (Screen.portrait ? 40 : 0), hold);
  }
  // tremor respeitando a opção de acessibilidade
  shake(ms, amount) {
    if (Save.get("shake") !== false) this.cameras.main.shake(ms, amount);
  }
  // congela a física por um instante no impacto (só no solo: no multiplayer
  // os dois jogadores precisam continuar no mesmo ritmo)
  hitStop(ms) {
    if (!this.multi) this.stopMs = Math.max(this.stopMs || 0, ms);
  }

  // ---------------------------------------------------------
  togglePause() {
    if (this.state === "finished" || this._leaving || this.oppGone) return;
    if (this.pauseUI) {
      this.pauseUI.forEach((o) => o.destroy());
      this.pauseUI = null;
      this.paused = false;
      this.time.paused = false;
      return;
    }
    this.ptr = {};
    this.ctrl = null;
    if (!this.multi) {
      this.paused = true;
      this.time.paused = true; // contagem e renascimento esperam a pausa acabar
    }
    const D = 400;
    const dim = this.add.rectangle(-2000, -2000, 6000, 6000, COL.ink, 0.5).setOrigin(0).setScrollFactor(0).setDepth(D).setInteractive();
    const pn = this.add.image(GAME_W / 2, GAME_H / 2, Art.panel(this, 100, 98, COL.cream)).setScale(PX).setScrollFactor(0).setDepth(D);
    const tt = UI.text(this, GAME_W / 2, GAME_H / 2 - 158, this.multi ? "MENU" : "PAUSA", 48, "#ffffff", { fixed: true, depth: D });
    const items = [dim, pn, tt];
    const b = (y, label, col, fn) => {
      const bt = UI.button(this, GAME_W / 2, GAME_H / 2 + y, label, { w: 76, h: 13, color: col, size: 28, onClick: fn, fixed: true, depth: D + 1 });
      items.push(bt);
    };
    const shakeLbl = () => "TREMOR: " + (Save.get("shake") !== false ? "SIM" : "NÃO");
    const toggleShake = (bt) => {
      Save.set("shake", Save.get("shake") === false);
      bt.setLabel(shakeLbl());
      this.shake(120, 0.006); // amostra do efeito
    };
    if (this.multi) {
      b(-70, "CONTINUAR", COL.green, () => this.togglePause());
      b(4, shakeLbl(), COL.grey, toggleShake);
      b(78, "MENU", COL.red, () => {
        Net.leave();
        UI.go(this, "Menu");
      });
    } else {
      b(-84, "CONTINUAR", COL.green, () => this.togglePause());
      b(-14, "REINICIAR", COL.yellow, () => this.restart());
      b(56, shakeLbl(), COL.grey, toggleShake);
      b(126, "MENU", COL.red, () => UI.go(this, "Levels"));
    }
    const nav = UI.keyNav(this, items.filter((o) => o.activate), { fixed: true, depth: D + 1, keys: ["Enter"] });
    items.push({ destroy: () => nav.destroy() });
    this.pauseUI = items;
    pn.setScale(PX * 0.5);
    this.tweens.add({ targets: pn, scale: PX, duration: 220, ease: "Back.easeOut" });
  }

  // mesma pista de novo, para tentar melhorar o tempo contra o fantasma
  restart() {
    UI.go(this, "Game", { mode: "solo", biome: this.biomeKey, seed: this.seed });
  }

  showMessage(msg, cb) {
    const D = 600;
    this.add.rectangle(-2000, -2000, 6000, 6000, COL.ink, 0.55).setOrigin(0).setScrollFactor(0).setDepth(D).setInteractive();
    this.add.image(GAME_W / 2, GAME_H / 2, Art.panel(this, 130, 50, COL.cream)).setScale(PX).setScrollFactor(0).setDepth(D);
    UI.text(this, GAME_W / 2, GAME_H / 2 - 30, msg, 28, "#ffffff", { fixed: true, depth: D });
    const ok = UI.button(this, GAME_W / 2, GAME_H / 2 + 50, "OK", { w: 40, h: 13, color: COL.yellow, size: 28, onClick: cb, fixed: true, depth: D + 1 });
    if (this.nav) this.nav.destroy();
    this.nav = UI.keyNav(this, [ok], { fixed: true, depth: D + 1, keys: ["Enter", "Escape"] });
  }

  // ---------------------------------------------------------
  resultsPanel(title, titleColor, h = 120, w = 140) {
    const D = 500;
    const dim = this.add.rectangle(-2000, -2000, 6000, 6000, COL.ink, 0).setOrigin(0).setScrollFactor(0).setDepth(D).setInteractive();
    this.tweens.add({ targets: dim, fillAlpha: 0.45, duration: 300 });
    const c = this.add.container(GAME_W / 2, GAME_H / 2 + 20).setScrollFactor(0).setDepth(D + 1);
    c.add(this.add.image(0, 0, Art.panel(this, w, h, COL.cream)).setScale(PX));
    const tt = UI.text(this, 0, -(h * PX) / 2 + 6, title, 56, titleColor);
    c.add(tt);
    this.tweens.add({ targets: tt, angle: { from: -3, to: 3 }, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.resultsC = c;
    c.y = GAME_H + 400;
    this.tweens.add({ targets: c, y: GAME_H / 2 + 20, duration: 600, ease: "Back.easeOut" });
    return c;
  }

  soloResults() {
    const B = this.B,
      time = this.finishTime;
    const par = B.par || Math.round(this.terrain.finishX / 300);
    const got = [true, this.lives === LIVES, time <= par];
    const nStars = got.filter(Boolean).length;
    // salvar
    const best = Save.get("best2");
    const isRecord = best[B.key] == null || time < best[B.key];
    if (isRecord) {
      best[B.key] = Math.round(time * 100) / 100;
      Save.set("best2", best);
    }
    // o fantasma é da pista atual: guarda a melhor corrida nesta semente
    const g0 = Save.ghost(B.key);
    if (!g0 || g0.v !== 3 || g0.seed !== this.seed || time < g0.time) Save.ghost(B.key, { v: 3, seed: this.seed, time, f: this.rec });
    const stars = Save.get("stars");
    stars[B.key] = Math.max(stars[B.key] || 0, nStars);
    Save.set("stars", stars);
    Save.set("coins", Save.get("coins") + this.coinsGot);
    const idx = BIOME_ORDER.indexOf(B.key);
    const newUnlock = idx + 2 > Save.get("unlocked") && idx + 1 < BIOME_ORDER.length;
    Save.set("unlocked", Math.max(Save.get("unlocked"), idx + 2));

    const c = this.resultsPanel("ENTREGUE!", "#b4f08a", Screen.portrait ? 136 : 124, 164);
    const labels = ["ENTREGUE", "3 VIDAS", "ATÉ " + fmtTime(par).slice(1)];
    got.forEach((g, i) => {
      const x = (i - 1) * 150;
      const s = this.add.image(x, -110, "star_off").setScale(PX * 1.4);
      const l = UI.text(this, x, -52, labels[i], 16, g ? "#3a2d3f" : "#b9b4c7", { stroke: 0, shadow: false });
      c.add([s, l]);
      if (g)
        this.time.delayedCall(700 + i * 350, () => {
          s.setTexture("star_on").setScale(PX * 3);
          this.tweens.add({ targets: s, scale: PX * 1.4, angle: 360, duration: 380, ease: "Back.easeOut" });
          Sfx.play("star");
          this.sparkle.explode(10, ...this.toWorld(GAME_W / 2 + x, GAME_H / 2 + 20 - 110));
        });
    });
    const line = (y, a, b, col = COL.inkS) => {
      c.add(UI.text(this, -200, y, a, 24, "#8a809a", { ox: 0, stroke: 0, shadow: false }));
      c.add(UI.text(this, 200, y, b, 24, col, { ox: 1, stroke: 0, shadow: false }));
    };
    line(0, "TEMPO", fmtTime(time));
    line(40, "RECORDE", fmtTime(best[B.key]), isRecord ? "#e0607d" : COL.inkS);
    line(80, "MOEDAS", `+${this.coinsGot}  (de ${this.terrain.totalCoins})`, "#e0a838");
    line(120, "VIDAS", this.lives + " de " + LIVES);
    if (isRecord) {
      const nr = UI.text(this, 210, -175, "NOVO RECORDE!", 20, "#ffd75e");
      nr.setAngle(12);
      c.add(nr);
      this.tweens.add({ targets: nr, scale: 1.15, duration: 350, yoyo: true, repeat: -1 });
    }
    if (newUnlock) this.time.delayedCall(1900, () => this.toast("NOVA FASE LIBERADA!", "#ffd75e", 32, Screen.portrait ? 170 : GAME_H - 44, 1400));
    const next = BIOME_ORDER[idx + 1];
    const defs = [
      ["MENU", COL.red, () => UI.go(this, "Levels"), 34],
      ["JOGAR NOVAMENTE", COL.yellow, () => this.restart(), 66],
    ];
    // na última fase não há próxima
    if (next) defs.push(["PRÓXIMA", COL.green, () => UI.go(this, "Game", { mode: "solo", biome: next }), 46]);
    this.resultButtons(c, defs);
  }

  // botões do resultado, em linha: [texto, cor, ação, largura]
  resultButtons(c, defs) {
    const tall = Screen.portrait,
      gap = 16;
    let x = -(defs.reduce((s, d) => s + d[3] * PX, 0) + gap * (defs.length - 1)) / 2;
    const btns = defs.map(([label, color, onClick, w]) => {
      const bx = x + (w * PX) / 2;
      x += w * PX + gap;
      // fixed: sem isso o clique é testado na posição do mundo e nunca acerta
      return UI.button(this, bx, tall ? 208 : 198, label, { w, h: tall ? 19 : 14, color, size: 20, onClick, fixed: true });
    });
    c.add(btns);
    // Enter = último botão, R = repetir (só Enter: Espaço é o acelerador)
    this.nav = UI.keyNav(this, btns, { fixed: true, depth: 520, keys: ["Enter"], defaultIndex: defs.length - 1, arrow: "top", autoFocus: !tall });
    this.resultsReady = true;
  }

  soloGameOver() {
    Save.set("coins", Save.get("coins") + this.coinsGot);
    const c = this.resultsPanel("FIM DE JOGO!", "#ff9a9a", Screen.portrait ? 136 : 124, 164);
    c.add(this.add.image(0, -110, `pet_${this.truck.view.pet}_s`).setScale(PX * 2));
    const pct = Math.round(clamp(this.truck.x / this.terrain.finishX, 0, 1) * 100);
    const line = (y, a, b, col = COL.inkS) => {
      c.add(UI.text(this, -200, y, a, 24, "#8a809a", { ox: 0, stroke: 0, shadow: false }));
      c.add(UI.text(this, 200, y, b, 24, col, { ox: 1, stroke: 0, shadow: false }));
    };
    c.add(UI.text(this, 0, -30, "VOCÊ PERDEU AS 3 VIDAS", 20, COL.inkS, { stroke: 0, shadow: false }));
    line(20, "CAMINHO", pct + "%");
    line(60, "TEMPO", fmtTime(this.raceTime));
    line(100, "MOEDAS", "+" + this.coinsGot, "#e0a838");
    this.resultButtons(c, [
      ["MENU", COL.red, () => UI.go(this, "Levels"), 44],
      ["JOGAR NOVAMENTE", COL.green, () => this.restart(), 76],
    ]);
  }

  multiResults() {
    if (this.resultsShown) return;
    this.resultsShown = true;
    // quem entrega vence; sem vidas perde; os dois sem vidas, vale a distância
    const mineP = this.truck.x / this.terrain.finishX;
    const win =
      this.finishTime != null
        ? !this.oppFinished || this.finishTime <= this.oppTime
        : this.oppOut && !this.oppFinished && (!this.out || mineP > this.oppProgress);
    if (!win && this.finishTime != null) Sfx.play("lose");
    Save.set("coins", Save.get("coins") + this.coinsGot);
    const c = this.resultsPanel(win ? "VOCÊ VENCEU!" : "VOCÊ PERDEU!", win ? "#b4f08a" : "#ff9a9a", 118);
    if (win) {
      this.time.delayedCall(300, () => {
        this.confetti.explode(80, ...this.toWorld(GAME_W / 2, 120));
      });
    }
    const cup = this.add.image(0, -110, win ? "star_on" : `pet_${this.truck.view.pet}_s`).setScale(PX * 1.6);
    c.add(cup);
    this.tweens.add({ targets: cup, y: -120, duration: 500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    const line = (y, a, b, col = COL.inkS) => {
      c.add(UI.text(this, -200, y, a, 24, "#8a809a", { ox: 0, stroke: 0, shadow: false }));
      c.add(UI.text(this, 200, y, b, 24, col, { ox: 1, stroke: 0, shadow: false }));
    };
    const mine = this.finishTime != null ? fmtTime(this.finishTime) : this.out ? "sem vidas" : Math.round(clamp(this.truck.x / this.terrain.finishX, 0, 1) * 100) + "% do caminho";
    const theirs = this.oppFinished ? fmtTime(this.oppTime) : this.oppOut ? "sem vidas" : Math.round(clamp(this.oppProgress, 0, 1) * 100) + "% do caminho";
    line(-30, "VOCÊ", mine, win ? "#45a95a" : COL.inkS);
    line(10, Net.opp.nick.toUpperCase(), theirs, win ? COL.inkS : "#45a95a");
    line(50, "MOEDAS", "+" + this.coinsGot, "#e0a838");
    line(90, "VIDAS", this.lives + " de " + LIVES);
    this.rematchInfo = UI.text(this, 0, 122, this.oppRematch ? "O RIVAL QUER REVANCHE!" : "", 16, "#e0607d", { stroke: 0, shadow: false });
    c.add(this.rematchInfo);
    this.rematchBtn = UI.button(this, -110, 196, "REVANCHE", { w: 56, h: 12, color: COL.green, size: 20, onClick: (b) => this.askRematch(b), fixed: true });
    c.add(this.rematchBtn);
    const exitBtn = UI.button(this, 110, 196, "MENU", {
      fixed: true,
      w: 44,
      h: 12,
      color: COL.red,
      size: 20,
      onClick: () => {
        Net.leave();
        UI.go(this, "Menu");
      },
    });
    c.add(exitBtn);
    this.nav = UI.keyNav(this, [this.rematchBtn, exitBtn], { fixed: true, depth: 520, keys: ["Enter"], arrow: "top" });
  }

  askRematch(btn) {
    if (this.myRematch) return;
    this.myRematch = true;
    btn.setLabel("ESPERANDO").setEnabled(false);
    this.rematchInfo.setText(this.oppRematch ? "" : "AGUARDANDO O RIVAL...");
    Net.send({ t: "rematch" });
    if (Net.isHost && this.oppRematch) this.newRace();
    if (this.nav) this.nav.focus(1);
  }
}
