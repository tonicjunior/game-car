// ============================================================
//  Helpers de interface: texto, botões, painéis, transições,
//  avisos e cenário de fundo com paralaxe
// ============================================================

const UI = {
  _seenKeys: new WeakSet(),
  text(scene, x, y, str, size = 32, color = "#ffffff", o = {}) {
    const t = scene.add.text(x, y, str, {
      fontFamily: FONT,
      fontSize: size + "px",
      color,
      stroke: o.strokeColor || COL.inkS,
      strokeThickness: o.stroke != null ? o.stroke : Math.max(4, Math.round(size / 4)),
      align: o.align || "center",
      lineSpacing: o.lineSpacing || 0,
      wordWrap: o.wrap ? { width: o.wrap } : undefined,
    });
    t.setOrigin(o.ox != null ? o.ox : 0.5, o.oy != null ? o.oy : 0.5);
    if (o.shadow !== false) t.setShadow(0, Math.max(2, Math.round(size / 10)), o.strokeColor || COL.inkS, 0, true, true);
    if (o.depth != null) t.setDepth(o.depth);
    if (o.fixed) t.setScrollFactor(0);
    // fit: encolhe para caber na largura da tela
    if (o.fit && t.width > GAME_W - 32) t.setFontSize(Math.floor((size * (GAME_W - 32)) / t.width));
    return t;
  },

  button(scene, x, y, label, opts = {}) {
    const w = opts.w || 64,
      h = opts.h || 14,
      col = opts.color || COL.yellow;
    const key = Art.button(scene, w, h, col);
    const c = scene.add.container(x, y);
    const img = scene.add.image(0, 0, key).setScale(PX);
    const parts = [img];
    let txt = null;
    if (label) {
      txt = UI.text(scene, opts.icon ? 16 : 0, -6, label, opts.size || 32, opts.textColor || "#ffffff", {
        stroke: opts.size ? Math.max(4, Math.round(opts.size / 4)) : 8,
      });
      parts.push(txt);
    }
    if (opts.icon) {
      const ic = scene.add.image(label ? -txt.width / 2 - 8 : 0, -6, opts.icon).setScale(opts.iconScale || PX);
      parts.push(ic);
      c.icon = ic;
    }
    c.add(parts);
    c.txt = txt;
    c.img = img;
    c.setSize(w * PX, (h + 2) * PX);
    c.setDepth(opts.depth != null ? opts.depth : 50);
    if (opts.fixed) c.setScrollFactor(0);
    c.enabled = true;
    c.baseY = y;
    c.setInteractive({ useHandCursor: true });
    let pressed = false;
    c.on("pointerover", () => {
      if (!c.enabled) return;
      Sfx.play("hover");
      scene.tweens.add({ targets: c, scale: 1.07, duration: 120, ease: "Back.easeOut" });
    });
    c.on("pointerout", () => {
      pressed = false;
      scene.tweens.add({ targets: c, scale: 1, duration: 120 });
      img.y = 0;
      if (txt) txt.y = -6;
      if (c.icon) c.icon.y = -6;
    });
    c.on("pointerdown", (p, lx, ly, ev) => {
      if (ev) ev.stopPropagation();
      if (!c.enabled) return;
      Sfx.unlock();
      pressed = true;
      img.y = 4;
      if (txt) txt.y = -2;
      if (c.icon) c.icon.y = -2;
    });
    c.on("pointerup", (p, lx, ly, ev) => {
      if (ev) ev.stopPropagation();
      img.y = 0;
      if (txt) txt.y = -6;
      if (c.icon) c.icon.y = -6;
      if (!pressed || !c.enabled) return;
      pressed = false;
      Sfx.play("click");
      scene.tweens.add({ targets: c, scaleX: 1.12, scaleY: 0.9, duration: 70, yoyo: true });
      if (opts.onClick) opts.onClick(c);
    });
    // ativação pelo teclado (mesmo efeito do clique)
    c.activate = () => {
      if (!c.enabled) return;
      Sfx.unlock();
      Sfx.play("click");
      scene.tweens.add({ targets: c, scaleX: 1.12, scaleY: 0.9, duration: 70, yoyo: true });
      if (opts.onClick) opts.onClick(c);
    };
    c.setEnabled = (v) => {
      c.enabled = v;
      c.setAlpha(v ? 1 : 0.5);
      return c;
    };
    c.setLabel = (s) => {
      if (txt) txt.setText(s);
      return c;
    };
    return c;
  },

  // navegação por teclado: setas movem o foco, Enter (e Espaço, se pedido)
  // ativa. Teclas repetidas por segurar são ignoradas, para um Espaço
  // segurado na corrida não apertar o botão da tela seguinte.
  // items: botões de UI.button ou objetos { obj, focus, blur, activate }
  keyNav(scene, items, opts = {}) {
    const keys = opts.keys || ["Enter", " "];
    const wrap = (it) =>
      it.activate && !it.obj
        ? {
            obj: it,
            focus: () => scene.tweens.add({ targets: it, scale: 1.07, duration: 120, ease: "Back.easeOut" }),
            blur: () => scene.tweens.add({ targets: it, scale: 1, duration: 120 }),
            activate: () => it.activate(),
            enabled: () => it.enabled !== false,
          }
        : Object.assign({ enabled: () => true }, it);
    const list = items.filter(Boolean).map(wrap);
    let idx = -1;
    const arrow = scene.add.image(0, 0, "i_arrowR").setScale(PX).setDepth(opts.depth != null ? opts.depth + 5 : 5000).setVisible(false);
    if (opts.fixed) arrow.setScrollFactor(0);
    const top = opts.arrow === "top"; // fileiras horizontais: seta em cima, apontando para baixo
    if (top) arrow.setAngle(90);
    const arrowTw = scene.tweens.add({ targets: arrow, scaleX: PX * 0.8, duration: 260, yoyo: true, repeat: -1 });
    const place = () => {
      const it = list[idx];
      if (!it) return arrow.setVisible(false);
      const o = it.obj;
      const m = o.getWorldTransformMatrix ? o.getWorldTransformMatrix() : null;
      const ox = m ? m.tx : o.x,
        oy = m ? m.ty : o.y;
      const w = (o.width || o.displayWidth || 200) * (m ? m.scaleX : 1);
      const h = (o.height || o.displayHeight || 60) * (m ? m.scaleY : 1);
      if (top) arrow.setPosition(ox, oy - h / 2 - 22).setVisible(true);
      else arrow.setPosition(ox - w / 2 - 26, oy - 4).setVisible(true);
    };
    const focus = (i, quiet) => {
      if (idx >= 0 && list[idx]) list[idx].blur();
      idx = (i + list.length) % list.length;
      list[idx].focus();
      if (!quiet) Sfx.play("hover");
      place();
    };
    // o mouse também move o foco (a seta acompanha)
    list.forEach((it, i) => {
      if (it.obj && it.obj.on)
        it.obj.on("pointerover", () => {
          if (nav.off || idx === i) return;
          idx = i;
          place();
        });
    });
    // a seta segue o botão mesmo enquanto o painel ainda está entrando
    const follow = () => idx >= 0 && !nav.off && place();
    scene.events.on("update", follow);
    const blocked = () =>
      nav.off ||
      (typeof Lobby !== "undefined" && Lobby.isOpen) ||
      (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) ||
      (opts.when && !opts.when());
    const onKey = (ev) => {
      // o Phaser 3.80 pode reentregar o mesmo keydown no mesmo quadro quando
      // duas teclas chegam juntas; cada evento nativo conta uma vez só
      if (UI._seenKeys.has(ev)) return;
      UI._seenKeys.add(ev);
      if (blocked() || !list.length) return;
      const k = ev.key;
      const prev = opts.vertical === false ? ["ArrowLeft"] : ["ArrowUp", "ArrowLeft"];
      const next = opts.vertical === false ? ["ArrowRight"] : ["ArrowDown", "ArrowRight"];
      if (prev.includes(k)) focus(idx < 0 ? opts.defaultIndex || 0 : idx - 1);
      else if (next.includes(k)) focus(idx < 0 ? opts.defaultIndex || 0 : idx + 1);
      else if (keys.includes(k)) {
        if (ev.repeat) return;
        const it = list[idx < 0 ? opts.defaultIndex || 0 : idx];
        if (it && it.enabled()) it.activate();
      }
    };
    scene.input.keyboard.on("keydown", onKey);
    const nav = {
      off: false,
      focus,
      destroy() {
        nav.off = true;
        scene.input.keyboard.off("keydown", onKey);
        scene.events.off("update", follow);
        arrowTw.remove();
        arrow.destroy();
      },
    };
    scene.events.once("shutdown", () => {
      nav.off = true;
      scene.events.off("update", follow);
    });
    // toda tela já abre com um controle focado
    if (opts.autoFocus !== false && list.length) {
      const first = () => !nav.off && idx < 0 && focus(opts.defaultIndex || 0, true);
      if (opts.focusDelay) scene.time.delayedCall(opts.focusDelay, first);
      else first();
    }
    return nav;
  },

  panel(scene, x, y, w, h, col = COL.cream, depth = 40) {
    return scene.add.image(x, y, Art.panel(scene, w, h, col)).setScale(PX).setDepth(depth);
  },

  // botões grandes de pausa e som, fáceis de acertar com o dedo
  CORNER: { w: 21, h: 18, x: 58, y: 54, gap: 100 },
  cornerButton(scene, slot, icon, color, onClick, opts = {}) {
    const c = this.CORNER;
    return this.button(scene, c.x + slot * c.gap, c.y, null, Object.assign({ w: c.w, h: c.h, color, icon, iconScale: 6, fixed: true, depth: 60, onClick }, opts));
  },
  soundButton(scene, slot, opts) {
    const tex = () => (Sfx.muted ? "i_mute" : "i_sound");
    return this.cornerButton(scene, slot, tex(), COL.pink, (b) => {
      Sfx.setMuted(!Sfx.muted);
      b.icon.setTexture(tex());
    }, opts);
  },

  // ---------- transições em faixas ----------
  transitionIn(scene) {
    const n = 9,
      bh = Math.ceil(GAME_H / n);
    for (let i = 0; i < n; i++) {
      const fromRight = i % 2 === 1;
      const r = scene.add
        .rectangle(fromRight ? GAME_W : 0, i * bh, GAME_W, bh + 1, COL.ink)
        .setOrigin(fromRight ? 1 : 0, 0)
        .setScrollFactor(0)
        .setDepth(5000);
      scene.tweens.add({
        targets: r,
        scaleX: 0,
        duration: 320,
        delay: 40 + i * 28,
        ease: "Cubic.easeIn",
        onComplete: () => r.destroy(),
      });
    }
  },
  go(scene, key, data) {
    if (scene._leaving) return;
    scene._leaving = true;
    const n = 9,
      bh = Math.ceil(GAME_H / n);
    let done = 0;
    for (let i = 0; i < n; i++) {
      const fromRight = i % 2 === 0;
      const r = scene.add
        .rectangle(fromRight ? GAME_W : 0, i * bh, GAME_W, bh + 1, COL.ink)
        .setOrigin(fromRight ? 1 : 0, 0)
        .setScrollFactor(0)
        .setDepth(5000)
        .setScale(0, 1);
      scene.tweens.add({
        targets: r,
        scaleX: 1,
        duration: 300,
        delay: i * 28,
        ease: "Cubic.easeOut",
        onComplete: () => {
          if (++done === n) scene.scene.start(key, data);
        },
      });
    }
  },

  // aviso grande que entra pelo topo
  toast(scene, str, color = "#ffd75e", size = 40, y = 190, hold = 900) {
    const t = UI.text(scene, GAME_W / 2, -60, str, size, color, { fixed: true, depth: 900, fit: true });
    scene.tweens.add({
      targets: t,
      y,
      duration: 380,
      ease: "Back.easeOut",
      onComplete: () =>
        scene.tweens.add({
          targets: t,
          y: -80,
          alpha: 0,
          delay: hold,
          duration: 300,
          ease: "Cubic.easeIn",
          onComplete: () => t.destroy(),
        }),
    });
    return t;
  },

  // texto flutuante no mundo (+1, VOO! etc.)
  float(scene, x, y, str, color = "#ffd75e", size = 24) {
    const t = UI.text(scene, x, y, str, size, color, { depth: 40 });
    t.setScale(0.4);
    scene.tweens.add({ targets: t, scale: 1, duration: 200, ease: "Back.easeOut" });
    scene.tweens.add({
      targets: t,
      y: y - 70,
      alpha: 0,
      duration: 900,
      delay: 250,
      ease: "Cubic.easeIn",
      onComplete: () => t.destroy(),
    });
    return t;
  },
};

// ============================================================
//  Cenário de fundo com paralaxe
// ============================================================
class Backdrop {
  constructor(scene, B, opts = {}) {
    this.scene = scene;
    this.B = B;
    this.camBaseY = opts.camBaseY || 0;
    // céu em faixas (degradê pixelado)
    const g = scene.add.graphics().setScrollFactor(0).setDepth(0);
    const bands = 18;
    for (let i = 0; i < bands; i++) {
      g.fillStyle(mixColor(B.sky[0], B.sky[1], i / (bands - 1)), 1);
      g.fillRect(0, Math.floor((i * GAME_H) / bands), GAME_W, Math.ceil(GAME_H / bands) + 1);
    }
    if (B.moon) {
      const rng = mulberry32(7);
      for (let i = 0; i < 70; i++) {
        g.fillStyle(0xffffff, 0.25 + rng() * 0.6);
        const s = rng() < 0.2 ? 8 : 4;
        g.fillRect(Math.floor((rng() * GAME_W) / 4) * 4, Math.floor((rng() * GAME_H * 0.5) / 4) * 4, s, s);
      }
    }
    // sol
    const big = B.key === "deserto";
    const extra = GAME_H - 720; // telas altas: o céu cresce, o horizonte desce
    this.extra = extra;
    const sx = opts.sunX || (big ? GAME_W * 0.68 : GAME_W * 0.8),
      sy = opts.sunY || (big ? 250 : 130) + extra * 0.3;
    this.sunGlow = scene.add
      .image(sx, sy, "sun_glow")
      .setScale(PX * (big ? 2.6 : 1.7))
      .setTint(B.sunGlow)
      .setAlpha(0.35)
      .setScrollFactor(0)
      .setDepth(1);
    this.sun = scene.add
      .image(sx, sy, B.moon ? "moon" : "sun")
      .setScale(PX * (big ? 2.2 : 1.4))
      .setTint(B.sun)
      .setScrollFactor(0)
      .setDepth(1);
    scene.tweens.add({ targets: this.sunGlow, alpha: 0.18, scale: this.sunGlow.scale * 1.12, duration: 2200, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.sunBaseY = sy;
    // nuvens
    this.clouds1 = scene.add.tileSprite(0, 40, Math.ceil(GAME_W / PX), 44, "clouds_" + B.key).setOrigin(0, 0).setScale(PX).setScrollFactor(0).setDepth(2);
    this.clouds2 = scene.add
      .tileSprite(0, 210, Math.ceil(GAME_W / 3), 44, "clouds_" + B.key)
      .setOrigin(0, 0)
      .setScale(3)
      .setAlpha(0.75)
      .setScrollFactor(0)
      .setDepth(2);
    this.clouds2.tilePositionX = 90;
    // montanhas e silhuetas
    this.farBaseY = opts.farY != null ? opts.farY : GAME_H * 0.58 - 188;
    this.nearBaseY = opts.nearY != null ? opts.nearY : GAME_H * 0.58 - 88;
    this.far = scene.add.tileSprite(0, this.farBaseY, Math.ceil(GAME_W / PX), 80, "far_" + B.key).setOrigin(0, 0).setScale(PX).setScrollFactor(0).setDepth(3);
    this.farFill = scene.add.rectangle(0, 0, GAME_W, GAME_H + 600, B.far).setOrigin(0, 0).setScrollFactor(0).setDepth(3);
    this.near = scene.add.tileSprite(0, this.nearBaseY, Math.ceil(GAME_W / PX), 70, "near_" + B.key).setOrigin(0, 0).setScale(PX).setScrollFactor(0).setDepth(4);
    this.nearFill = scene.add.rectangle(0, 0, GAME_W, GAME_H + 600, B.near).setOrigin(0, 0).setScrollFactor(0).setDepth(4);
    this.drift = 0;
    this.ambient(opts);
    if ((B.key === "campo" || B.birds) && !opts.noBirds) this.birds(B.birds || "bird");
    this.update(0, this.camBaseY, 0);
  }

  ambient() {
    const s = this.scene,
      B = this.B;
    let cfg;
    if (B.ambient === "leaf")
      cfg = {
        x: { min: 0, max: GAME_W + 200 },
        y: -20,
        speedY: { min: 30, max: 70 },
        speedX: { min: -70, max: -20 },
        rotate: { min: 0, max: 360 },
        scale: { min: 2, max: 4 },
        lifespan: 14000,
        frequency: 420,
        tint: B.ambientColors,
        alpha: { start: 1, end: 0.6 },
      };
    else if (B.ambient === "snow")
      cfg = {
        x: { min: 0, max: GAME_W + 300 },
        y: -10,
        speedY: { min: 40, max: 100 },
        speedX: { min: -60, max: 0 },
        scale: { min: 1.5, max: 4 },
        lifespan: 12000,
        frequency: 45,
        tint: B.ambientColors,
        alpha: { min: 0.6, max: 1 },
      };
    else if (B.ambient === "ember")
      // fagulhas subindo do chão
      cfg = {
        x: { min: 0, max: GAME_W + 200 },
        y: GAME_H + 10,
        speedY: { min: -150, max: -60 },
        speedX: { min: -80, max: 10 },
        scale: { min: 1, max: 3 },
        lifespan: 7000,
        frequency: 90,
        tint: B.ambientColors,
        alpha: { start: 1, end: 0 },
      };
    else if (B.ambient === "firefly")
      // vaga-lumes: acendem e apagam
      cfg = {
        x: { min: 0, max: GAME_W + 100 },
        y: { min: GAME_H * 0.25, max: GAME_H * 0.85 },
        speedY: { min: -20, max: 20 },
        speedX: { min: -50, max: 10 },
        scale: { min: 1.5, max: 2.5 },
        lifespan: 3200,
        frequency: 130,
        tint: B.ambientColors,
        alpha: { values: [0, 0.9, 0.2, 0.9, 0] },
      };
    else
      cfg = {
        x: GAME_W + 10,
        y: { min: 200, max: GAME_H },
        speedX: { min: -420, max: -220 },
        speedY: { min: -20, max: 20 },
        scale: { min: 1, max: 3 },
        lifespan: 5000,
        frequency: 70,
        tint: B.ambientColors,
        alpha: { start: 0.8, end: 0 },
      };
    const key = B.ambient === "leaf" ? "p_leaf" : "p_px";
    this.emitter = s.add.particles(0, 0, key, cfg).setScrollFactor(0).setDepth(26);
    // pré-aquece para já começar com partículas na tela
    if (this.emitter.fastForward) this.emitter.fastForward(6000);
  }

  birds(kind) {
    const s = this.scene;
    const spawn = () => {
      if (!s.sys || !s.sys.isActive()) return;
      const n = 1 + Math.floor(Math.random() * 3);
      const y0 = 80 + Math.random() * 160;
      for (let i = 0; i < n; i++) {
        const b = s.add
          .sprite(-30 - i * 40, y0 + i * 18, kind + "0")
          .setScale(PX * 0.75)
          .setScrollFactor(0)
          .setDepth(2)
          .play(kind + "_fly");
        s.tweens.add({ targets: b, x: GAME_W + 60, duration: 9000 + Math.random() * 3000, onComplete: () => b.destroy() });
        s.tweens.add({ targets: b, y: b.y - 20, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
      s.time.delayedCall(7000 + Math.random() * 7000, spawn);
    };
    s.time.delayedCall(1500, spawn);
  }

  update(camX, camY, dt) {
    this.drift += dt * 0.006;
    const dy = camY - this.camBaseY;
    this.clouds1.tilePositionX = camX * 0.02 / PX + this.drift;
    this.clouds2.tilePositionX = 90 + camX * 0.05 / 3 + this.drift * 1.6;
    this.far.tilePositionX = (camX * 0.12) / PX;
    this.near.tilePositionX = (camX * 0.3) / PX;
    const fy = this.farBaseY - dy * 0.1;
    const ny = this.nearBaseY - dy * 0.22;
    this.far.y = fy;
    this.farFill.y = fy + 79 * PX;
    this.near.y = ny;
    this.nearFill.y = ny + 69 * PX;
    this.clouds1.y = 40 + this.extra * 0.2 - dy * 0.04;
    this.clouds2.y = 210 + this.extra * 0.4 - dy * 0.06;
    this.sun.y = this.sunGlow.y = this.sunBaseY - dy * 0.03;
  }
}
