// ============================================================
//  Pixel art gerada por código (sem assets externos)
//  Tudo é desenhado em baixa resolução e exibido com escala PX.
// ============================================================

const Art = {
  mk(w, h, readback = false) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: readback });
    g.imageSmoothingEnabled = false;
    return [c, g];
  },
  add(scene, key, canvas) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, canvas);
  },
  R(g, x, y, w, h, col) {
    g.fillStyle = hex(col);
    g.fillRect(x, y, w, h);
  },
  C(g, cx, cy, r, col) {
    g.fillStyle = hex(col);
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) g.fillRect(x, y, 1, 1);
      }
  },
  // retângulo arredondado "pixel" (cantos cortados)
  RR(g, x, y, w, h, col, cut = 1) {
    g.fillStyle = hex(col);
    g.fillRect(x + cut, y, w - cut * 2, h);
    g.fillRect(x, y + cut, w, h - cut * 2);
    if (cut >= 2) {
      g.fillRect(x + 1, y + 1, w - 2, h - 2);
    }
  },
  grid(scene, key, rows, pal) {
    const h = rows.length,
      w = rows[0].length;
    const [c, g] = this.mk(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch !== "." && pal[ch] != null) this.R(g, x, y, 1, 1, pal[ch]);
      }
    this.add(scene, key, c);
    return c;
  },

  // ----------------------------------------------------------
  generate(scene) {
    const O = COL.ink;
    this.pets(scene);
    TRUCK_COLORS.forEach((tc) => {
      this.wheel(scene, tc);
      this.truck(scene, "truck_" + tc.key, tc);
      for (let t = 0; t < TURBO_ART.frames; t++) this.truck(scene, `turbo_${tc.key}_${t}`, tc, t);
      this.ride(scene, tc);
    });
    this.cargos(scene);
    this.coin(scene);
    this.flags(scene);
    this.house(scene);
    this.client(scene);
    this.decor(scene);
    this.particles(scene);
    this.icons(scene);
    this.sky(scene);
    Object.keys(BIOMES).forEach((k) => this.silhouettes(scene, BIOMES[k]));

    // animações globais
    const A = scene.anims;
    if (!A.exists("client_wave"))
      A.create({ key: "client_wave", frames: [{ key: "client0" }, { key: "client1" }], frameRate: 4, repeat: -1 });
    if (!A.exists("client_jump"))
      A.create({ key: "client_jump", frames: [{ key: "client1" }, { key: "client2" }], frameRate: 8, repeat: -1 });
    if (!A.exists("bird_fly"))
      A.create({ key: "bird_fly", frames: [{ key: "bird0" }, { key: "bird1" }], frameRate: 7, repeat: -1 });
    if (!A.exists("bat_fly"))
      A.create({ key: "bat_fly", frames: [{ key: "bat0" }, { key: "bat1" }], frameRate: 8, repeat: -1 });
    if (!A.exists("smoke_puff"))
      A.create({ key: "smoke_puff", frames: [{ key: "p_smoke" }], frameRate: 1 });
  },

  wheel(scene, tc) {
    this.grid(
      scene,
      "wheel_" + tc.key,
      [
        "..OOOOO..",
        ".OTTLTTO.",
        "OTThhhTTO",
        "OThHHHhTO",
        "OLhHcHhLO",
        "OThHHHhTO",
        "OTThhhTTO",
        ".OTTLTTO.",
        "..OOOOO..",
      ],
      { O: COL.ink, T: 0x4e4558, L: 0x7a6f88, h: tc.hub[0], H: tc.hub[1], c: COL.ink }
    );
  },

  // Caminhão de entregas, virado para a direita. As coordenadas são as da
  // carroceria (34x17); a tela tem uma sobra em volta para os enfeites.
  // Caçamba, grade e cabine ficam sempre no mesmo lugar, porque são elas que
  // correspondem aos corpos de colisão: os modelos só mudam a decoração.
  // t: quadro (0..3) da animação de velocidade; sem ele, o carrinho parado.
  truck(scene, key, tc, t = null) {
    const O = COL.ink,
      B = tc.body,
      D = tc.dark,
      L = tc.light,
      W = 0xffffff,
      G = 0xbff0ff,
      Y = 0xffe27a,
      K = 0x8a8fa8;
    const A = t == null ? TRUCK_ART : TURBO_ART;
    const ax = A.ox - 17,
      ay = A.oy - 14;
    const [c, g] = this.mk(A.w, A.h);
    const R = (x, y, w, h, col) => this.R(g, x + ax, y + ay, w, h, col);
    const C = (x, y, r, col) => this.C(g, x + ax, y + ay, r, col);
    // chassi
    R(1, 11, 33, 6, O);
    R(0, 12, 34, 4, O);
    R(1, 12, 32, 4, B);
    R(1, 12, 32, 1, L);
    R(1, 15, 32, 1, D);
    // grade traseira
    R(0, 7, 4, 5, O);
    R(1, 8, 2, 4, B);
    R(1, 8, 2, 1, L);
    // cabine
    R(20, 7, 14, 5, O);
    R(21, 8, 12, 4, B);
    R(21, 8, 12, 1, L);
    // grade frontal da caçamba
    R(19, 2, 3, 6, O);
    R(20, 3, 1, 4, L);
    // para-brisa
    R(30, 2, 4, 6, O);
    R(31, 3, 2, 4, G);
    R(31, 3, 1, 2, W);
    this.models[tc.model]({ R, C, O, B, D, L, W, G, Y, K, g, t, on: t != null });
    // arcos das rodas (sombra)
    [7, 27].forEach((wx) => {
      R(wx - 4, 15, 9, 2, O);
      R(wx - 3, 14, 7, 1, O);
    });
    this.add(scene, key, c);
    if (t != null) return;

    // ícone pequeno do caminhão (barra de progresso / garagem)
    const [c2, g2] = this.mk(9, 6);
    this.R(g2, 0, 1, 9, 4, O);
    this.R(g2, 1, 2, 7, 2, B);
    this.R(g2, 5, 0, 4, 2, O);
    this.R(g2, 6, 1, 2, 1, B);
    this.R(g2, 1, 4, 2, 2, O);
    this.R(g2, 6, 4, 2, 2, O);
    this.add(scene, key + "_ico", c2);
  },

  models: {
    classico({ R, O, D, W, Y, K, t, on }) {
      // correndo: o carro ganha um rabo de gato abanando
      if (on) {
        const tail = [];
        for (let i = 0; i < 12; i++) {
          const wag = Math.sin((t / 4) * Math.PI * 2 - i * 0.45) * i * 0.42;
          tail.push([1 - i, Math.round(9 - i * 0.35 + wag)]);
        }
        tail.forEach(([x, y]) => R(x - 1, y - 1, 4, 4, O));
        tail.forEach(([x, y], i) => R(x, y, 2, 2, i > 8 ? 0xffe0b8 : 0xffb066));
      }
      R(3, 13, 16, 1, W); // faixa lateral
      R(5, 14, 12, 1, D);
      R(26, 8, 1, 4, D); // porta
      R(24, 10, 2, 1, D); // maçaneta
      R(28, 9, 1, 1, W); // coraçãozinho
      R(30, 9, 1, 1, W);
      R(28, 10, 3, 1, W);
      R(29, 11, 1, 1, W);
      R(0, 12, 1, 3, K);
      R(33, 12, 1, 2, Y);
      R(33, 14, 1, 2, K);
    },
    sorvete({ R, C, O, W, Y, K, t, on }) {
      // cobertura escorrendo pela lateral
      R(1, 12, 32, 1, W);
      for (let x = 1; x < 33; x += 4) {
        R(x, 13, 2, 1, W);
        if (x % 8 === 1) R(x, 14, 1, 1, W);
      }
      // granulado
      [[4, 14, 0xff7f9d], [9, 14, 0xffd75e], [15, 13, 0xff7f9d], [19, 14, 0xffd75e]].forEach(([x, y, col]) => R(x, y, 1, 1, col));
      // toldo listrado na cabine
      for (let x = 21; x < 33; x++) R(x, 8, 1, 2, (x + (t || 0)) % 4 < 2 ? 0xff9fbf : W);
      R(21, 10, 12, 1, 0xd8668a);
      // casquinha gigante em cima da grade
      R(18, 0, 5, 3, O);
      R(19, 0, 3, 2, 0xe0a860);
      R(20, 2, 1, 1, 0xe0a860);
      if (on) {
        // correndo: a casquinha ganha mais duas bolas, que balançam no vento
        const w = [0, 1, 2, 1][t];
        const balls = [[20.5 - w * 0.5, -2.5, 0xff9fbf], [18.5 - w, -6.5, 0x9be3c3], [15.5 - w * 1.5, -10, 0xfff1dc]];
        balls.forEach(([x, y]) => C(x, y, 3.2, O));
        balls.forEach(([x, y, col]) => {
          C(x, y, 2.3, col);
          R(Math.round(x - 1.5), Math.round(y - 1.5), 1, 1, W);
        });
        const [tx, ty] = balls[2];
        R(Math.round(tx), Math.round(ty) - 4, 1, 1, 0xe8364f);
        // calda voando para trás
        [[12, -1, 0], [8, 2, 1], [4, -3, 2]].forEach(([x, y, k]) => R(x - ((t + k) % 4) * 3, y + ((t + k) % 2), 3, 1, [0xff9fbf, 0x9be3c3, W][k]));
      } else {
        C(20.5, -2.5, 3.2, O);
        C(20.5, -2.5, 2.3, 0xff9fbf);
        R(19, -4, 1, 1, W);
        R(20, -6, 1, 1, 0xe8364f);
      }
      R(33, 12, 1, 2, Y);
      R(0, 13, 1, 2, K);
    },
    jipe({ R, C, O, B, D, L, W, Y, g, t, on }) {
      // correndo: o farol de milha acende e varre a trilha
      if (on) {
        g.globalAlpha = 0.4;
        const dip = [0, 1, 2, 1][t];
        for (let i = 0; i < 15; i++) R(34 + i, Math.round(1 - i * 0.25 + (i * dip) / 7), 1, 2 + Math.round(i * 0.55), 0xfff3a0);
        g.globalAlpha = 1;
      }
      // para-lamas pretos e quadrados
      [7, 27].forEach((x) => {
        R(x - 5, 13, 11, 2, O);
        R(x - 4, 13, 9, 1, 0x6a6078);
      });
      // estepe na traseira
      C(-0.5, 9.5, 2.8, O);
      C(-0.5, 9.5, 1.4, 0x8a849c);
      if (on) {
        // estepe solto girando e pulando atrás
        const hop = [0, 1, 2, 1][t];
        C(-3, 7 - hop, 4.6, O);
        C(-3, 7 - hop, 3.4, 0x6a6078);
        C(-3, 7 - hop, 2.2, 0xb9b4c7);
        if (t % 2) R(-5, 6 - hop, 4, 1, O);
        else R(-4, 5 - hop, 1, 4, O);
      }
      // manchas de lama e estrela
      [[14, 14], [16, 15], [22, 14], [20, 13]].forEach(([x, y]) => R(x, y, 1, 1, 0x8a6244));
      R(16, 12, 1, 3, W);
      R(15, 13, 3, 1, W);
      R(26, 8, 1, 4, D);
      R(23, 10, 2, 1, D);
      R(29, 9, 3, 1, D); // respiros do capô
      R(29, 11, 3, 1, D);
      // farol de milha no para-brisa e guincho
      R(30, 0, 4, 3, O);
      R(31, 1, 2, 1, Y);
      R(33, 12, 1, 2, Y);
      R(33, 14, 3, 2, O);
      R(34, 14, 1, 1, 0xb9b4c7);
    },
    taxi({ R, O, D, W, Y, K, t, on }) {
      // faixa xadrez
      for (let x = 1; x < 33; x++) {
        const q = on ? (x + t) % 4 < 2 : x % 2;
        R(x, 13, 1, 1, q ? O : W);
        R(x, 14, 1, 1, q ? W : O);
      }
      R(26, 8, 1, 4, D);
      R(24, 10, 2, 1, D);
      R(28, 9, 4, 2, O); // plaquinha da porta
      R(29, 9, 2, 1, W);
      // luminoso
      R(16, -2, 8, 5, O);
      R(17, -1, 6, 3, on && t % 2 ? 0xff7a4d : 0xfff6e9);
      R(17, -1, 6, 1, on && t % 2 ? 0xffd75e : W);
      if (on) {
        // correndo: o luminoso pisca com raios em volta, tipo sirene
        const far = t % 2 ? 2 : 0;
        const ray = t % 2 ? 0xffd75e : 0xff7a4d;
        R(19, -6 - far, 2, 3, ray);
        [[-1, 13], [1, 25]].forEach(([s, x]) => {
          R(x + s * far, -4 - (far >> 1), 2, 2, ray);
          R(x + s * (2 + far), -6 - (far >> 1), 2, 2, ray);
          R(x + s * (1 + far), 0, 3, 1, ray);
        });
      }
      R(18, 0, 1, 2, O);
      R(20, 0, 1, 2, O);
      R(22, 0, 1, 2, O);
      // cromados
      R(0, 13, 1, 3, K);
      R(33, 12, 1, 2, W);
      R(33, 14, 2, 2, K);
    },
    corrida({ R, C, O, D, L, W, Y, t, on }) {
      // aerofólio (correndo, ele levanta e treme)
      const up = on ? 3 + (t % 2) : 0;
      R(1, 4 - up, 2, 4 + up, O);
      R(-3 - (on ? 2 : 0), 1 - up, 7 + (on ? 2 : 0), 4, O);
      R(-2 - (on ? 2 : 0), 2 - up, 5 + (on ? 2 : 0), 1, L);
      R(-2 - (on ? 2 : 0), 3 - up, 5 + (on ? 2 : 0), 1, D);
      if (on) {
        // labareda saindo do escapamento
        const len = [10, 14, 9, 13][t];
        [[1, 7, 0xf0605d], [0.72, 5, 0xff9a3d], [0.42, 3, 0xffe27a], [0.18, 1, W]].forEach(([k, h, col]) => {
          const n = Math.round(len * k);
          for (let i = 0; i < n; i++) {
            const hh = Math.max(1, Math.round(h * (1 - i / n)));
            R(-3 - i, Math.round(14 - hh / 2 + Math.sin(i + t * 2) * 0.6), 1, hh, col);
          }
        });
      }
      // chamas saindo da frente
      [[23, 12, 10], [21, 13, 12], [18, 14, 9]].forEach(([x, y, w], i) => {
        R(x, y, w, 1, [0xffd75e, 0xff9a3d, 0xf0605d][i]);
      });
      R(15, 13, 3, 1, 0xffd75e);
      R(12, 14, 3, 1, 0xff9a3d);
      R(19, 12, 2, 1, 0xff9a3d);
      // número
      C(25.5, 9.8, 2.4, W);
      R(25, 9, 1, 2, O);
      // escapamentos cromados
      R(-2, 13, 4, 3, O);
      R(-2, 14, 3, 1, 0xd8dbe8);
      // bico baixo
      R(33, 12, 3, 4, O);
      R(33, 13, 2, 1, Y);
      R(33, 14, 2, 1, D);
    },
    buggy({ R, O, B, D, L, W, Y, t, on }) {
      // vãos da carroceria: dá para ver os tubos
      R(12, 13, 9, 2, O);
      for (let i = 0; i < 3; i++) R(13 + i * 3, 13, 1, 2, L);
      R(22, 9, 5, 2, O);
      R(24, 9, 1, 2, L);
      // santantônio por cima do motorista
      R(19, -4, 3, 8, O);
      R(20, -3, 1, 7, D);
      R(19, -4, 15, 3, O);
      R(20, -3, 13, 1, B);
      R(31, -4, 3, 8, O);
      R(32, -3, 1, 7, D);
      // antena com bandeirinha
      if (on) {
        // correndo: a antena verga e a bandeira tremula comprida
        for (let i = 0; i < 14; i++) R(Math.round(1 - (i * i) / 34), 7 - i, 2, 1, O);
        const wave = (i) => Math.round(Math.sin(i * 0.75 + (t / 4) * Math.PI * 2) * Math.min(2, i * 0.35));
        for (let i = 0; i < 13; i++) R(-5 - i, -8 + wave(i), 1, 7, O);
        for (let i = 0; i < 12; i++) {
          R(-5 - i, -7 + wave(i), 1, 5, 0xf0605d);
          R(-5 - i, -5 + wave(i), 1, 1, 0xffd75e);
        }
      } else {
        R(1, -5, 1, 13, O);
        R(-3, -6, 5, 4, O);
        R(-2, -5, 3, 2, 0xf0605d);
      }
      R(29, 9, 3, 2, W); // número
      R(30, 9, 1, 2, O);
      // faróis redondos
      R(33, 9, 3, 4, O);
      R(33, 10, 2, 2, Y);
      R(33, 14, 2, 2, O);
    },
    morcego({ R, C, O, B, D, L, W, Y, t, on }) {
      const wing = 0x6a4f9c,
        wingL = 0x9a7fd0;
      if (on) {
        // correndo: asas de morcego batendo e jato roxo
        const flap = [-7, -2, 4, -2][t];
        const N = 18;
        const top = (i) => Math.round(5 - Math.sin((i / N) * 2) * 6 + (flap * i) / N);
        // três pontas embaixo, como asa de morcego
        const low = (i) => top(i) + Math.max(2, Math.round(12 - i * 0.3 - Math.abs(Math.sin((i / N) * Math.PI * 3)) * 5));
        for (let i = 0; i <= N; i++) R(1 - i, top(i) - 1, 1, low(i) - top(i) + 2, O);
        for (let i = 0; i < N; i++) {
          R(1 - i, top(i), 1, low(i) - top(i), i % 6 === 5 ? D : wing);
          R(1 - i, top(i), 1, 1, wingL);
        }
        const len = [7, 11, 8, 12][t];
        [[1, 5, 0x7a4fe0], [0.65, 3, 0xc08cff], [0.35, 1, W]].forEach(([k, h, col]) => {
          const n = Math.round(len * k);
          for (let i = 0; i < n; i++) {
            const hh = Math.max(1, Math.round(h * (1 - i / n)));
            R(-2 - i, Math.round(14 - hh / 2), 1, hh, col);
          }
        });
      } else {
        // asas fechadas: uma barbatana recortada na traseira
        [[-3, 1, 7], [-2, 2, 6], [-1, 3, 5], [0, 3, 5], [1, 4, 4], [2, 5, 3]].forEach(([x, y, h]) => R(x, y - 1, 2, h + 1, O));
        [[-2, 2, 4], [-1, 4, 3], [0, 4, 4], [1, 5, 3]].forEach(([x, y, h]) => R(x, y, 1, h, wing));
        R(-2, 2, 1, 1, wingL);
      }
      // turbina
      R(-2, 12, 4, 4, O);
      R(-1, 13, 2, 2, 0xc08cff);
      // emblema: morcego sobre a lua
      ["OyyOyOyyO", "yOOOOOOOy", "yyOyOyOyy", "OyyyyyyyO"].forEach((row, y) => [...row].forEach((ch, x) => R(12 + x, 12 + y, 1, 1, ch === "O" ? O : 0xffd75e)));
      // orelhas no para-brisa
      R(29, 0, 2, 3, O);
      R(33, 0, 2, 3, O);
      R(30, 1, 1, 1, wingL);
      // porta e capô pontudo com faróis de olho bravo
      R(26, 8, 1, 4, D);
      R(24, 10, 2, 1, D);
      R(33, 10, 3, 6, O);
      R(35, 12, 2, 3, O);
      R(33, 11, 2, 4, B);
      R(35, 13, 1, 1, L);
      R(29, 9, 4, 1, O);
      R(30, 10, 4, 1, on && t % 2 ? W : Y);
      R(32, 11, 2, 1, on && t % 2 ? W : Y);
    },
  },

  // carrinho completo numa imagem só (lobby e sorteio)
  ride(scene, tc) {
    const A = TRUCK_ART;
    const img = (k) => scene.textures.get(k).getSourceImage();
    const [c, g] = this.mk(A.w, 29);
    g.drawImage(img("pet_" + tc.pet + "_h"), A.ox + 9 - PET_ART.w / 2, 2);
    g.drawImage(img("truck_" + tc.key), 0, 0);
    [-10, 10].forEach((x) => g.drawImage(img("wheel_" + tc.key), Math.round(A.ox + x - 4.5), A.oy - 1));
    this.add(scene, "ride_" + tc.key, c);
  },

  // Motoristas: o rosto base não tem olhos; as expressões são desenhadas por
  // cima, iguais para todos. n=normal h=feliz s=susto x=batida b=piscando
  PETS: {
    gato: {
      pal: { F: 0xffb066, f: 0xffe0b8, I: 0xff9fbf },
      rows: [
        "............",
        "............",
        "............",
        "............",
        "..O......O..",
        ".OIO....OIO.",
        ".OFFOOOOFFO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OPFFffFFPO.",
        "..OFFFFFFO..",
        "...OOOOOO...",
      ],
    },
    pinguim: {
      pal: { F: 0x46557c, R: 0xf0605d, Y: 0xffa63d },
      beak: true,
      rows: [
        "............",
        "............",
        "....OOOO....",
        "...OWRWRO...",
        "...ORWRWO...",
        "..OOOOOOOO..",
        ".OFFFFFFFFO.",
        ".OFWWFFWWFO.",
        ".OWWWWWWWWO.",
        ".OWWWWWWWWO.",
        ".OPWWYYWWPO.",
        "..OWWYYWWO..",
        "...OOOOOO...",
      ],
    },
    sapo: {
      pal: { F: 0x8fdc62, f: 0xe3f7b0 },
      eyeY: -2,
      wide: true,
      rows: [
        "............",
        "............",
        "............",
        "..OO....OO..",
        ".OWWO..OWWO.",
        ".OWWWOOWWWO.",
        ".OWWWFFWWWO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OPffffffPO.",
        ".OffffffffO.",
        "..OffffffO..",
        "...OOOOOO...",
      ],
    },
    cachorro: {
      pal: { F: 0xe9a85c, f: 0xfff1dc, D: 0x9a5f33, y: 0xffd75e, Y: 0xe0a838 },
      nose: true,
      rows: [
        "............",
        "............",
        "...OOOOOO...",
        "..OyyyyyyO..",
        "..OYYYYYYOO.",
        ".OOOOOOOOOOO",
        "ODDFFFFFFDDO",
        "ODDFFFFFFDDO",
        "ODDFFFFFFDDO",
        "ODOFFffFFODO",
        ".OPFffffFPO.",
        "..OFffffFO..",
        "...OOOOOO...",
      ],
    },
    coelho: {
      pal: { F: 0xfaf3ff, f: 0xffe3ee, I: 0xff9fbf },
      nose: true,
      rows: [
        "..OO....OO..",
        ".OFIO..OIFO.",
        ".OFIO..OIFO.",
        ".OFIO..OIFO.",
        ".OFIO..OIFO.",
        "..OFFOOFFO..",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OPFffffFPO.",
        "..OFFFFFFO..",
        "...OOOOOO...",
      ],
    },
    raposa: {
      pal: { F: 0xf0763a, D: 0x6b3a35 },
      nose: true,
      rows: [
        "............",
        "............",
        ".O........O.",
        ".ODO....ODO.",
        ".ODFO..OFDO.",
        ".OFFFOOFFFO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OFFFFFFFFO.",
        ".OWFFFFFFWO.",
        ".OWWWWWWWWO.",
        "..OWWWWWWO..",
        "...OOOOOO...",
      ],
    },
    morcego: {
      pal: { F: 0x6f5fa0, f: 0xd3c3f2, I: 0xff9fbf },
      rows: [
        "............",
        ".O........O.",
        ".OO......OO.",
        ".OIO....OIO.",
        ".OIFO..OFIO.",
        ".OFFFOOFFFO.",
        ".OFFFFFFFFO.",
        ".OFffFFffFO.",
        ".OffffffffO.",
        ".OffffffffO.",
        ".OPffffffPO.",
        "..OFWffWFO..",
        "...OOOOOO...",
      ],
    },
  },

  pets(scene) {
    const E = COL.ink,
      W = 0xffffff;
    Object.keys(this.PETS).forEach((k) => {
      const P = this.PETS[k];
      const pal = Object.assign({ O: E, W, P: 0xff8fa3 }, P.pal);
      const ey = 8 + (P.eyeY || 0);
      ["n", "h", "s", "x", "b"].forEach((f) => {
        const key = `pet_${k}_${f}`;
        const g = this.grid(scene, key, P.rows, pal).getContext("2d");
        const px = (x, y, w, h, col) => this.R(g, x, y, w, h, col);
        [3, 8].forEach((x) => {
          if (f === "n") px(x, ey, 1, 2, E);
          else if (f === "h") {
            px(x, ey, 1, 1, E);
            px(x - 1, ey + 1, 1, 1, E);
            px(x + 1, ey + 1, 1, 1, E);
          } else if (f === "s") {
            px(x - 1, ey - 1, 3, 3, W);
            px(x, ey, 1, 1, E);
          } else if (f === "x") {
            px(x - 1, ey - 1, 1, 1, E);
            px(x + 1, ey - 1, 1, 1, E);
            px(x, ey, 1, 1, E);
            px(x - 1, ey + 1, 1, 1, E);
            px(x + 1, ey + 1, 1, 1, E);
          } else px(x - 1, ey, 3, 1, E);
        });
        if (P.nose) px(5, 9, 2, 1, E);
        // boca aberta quando feliz, assustado ou batido
        if (P.wide) px(f === "s" ? 5 : 3, 10, f === "s" ? 2 : 6, 1, E);
        else if (!P.beak && f !== "n" && f !== "b") px(5, P.nose ? 11 : 10, 2, 1, P.nose ? 0xe0607d : E);
        this.add(scene, key, g.canvas);
      });
    });
  },

  // miniatura de um mundo (cartões das fases e sorteio)
  worldPreview(scene, B) {
    const color = Save.get("color");
    const key = "prev_" + B.key + "_" + color;
    if (scene.textures.exists(key)) return key;
    const src = (k) => scene.textures.get(k).getSourceImage();
    const [c, g] = this.mk(72, 40);
    for (let y = 0; y < 40; y++) this.R(g, 0, y, 72, 1, mixColor(B.sky[0], B.sky[1], y / 40));
    this.C(g, 56, 9, 5, B.sun);
    g.drawImage(src("far_" + B.key), 0, 0, 160, 80, 0, 6, 72, 36);
    g.drawImage(src("near_" + B.key), 40, 0, 160, 70, 0, 14, 72, 32);
    for (let x = 0; x < 72; x++) {
      const t = Math.round(30 + Math.sin(x / 7) * 2.5);
      this.R(g, x, t, 1, 40 - t, B.dirt);
      this.R(g, x, t, 1, 2, B.top);
      this.R(g, x, t, 1, 1, B.topLight);
      this.R(g, x, t + 2, 1, (x >> 1) % 2 ? 1 : 0, B.topDark);
      this.R(g, x, t + 7, 1, 1, B.dirtDark);
    }
    g.drawImage(src("ride_" + color), 14, 15, 20, 14.5);
    this.add(scene, key, c);
    return key;
  },

  // mapa da pista sorteada: o relevo de verdade, espremido na horizontal
  trackMap(scene, B, tr, w = 150, h = 34) {
    const [c, g] = this.mk(w, h);
    for (let y = 0; y < h; y++) this.R(g, 0, y, w, 1, mixColor(B.sky[0], B.sky[1], y / h));
    const ys = [];
    for (let i = 0; i < w; i++) ys.push(Track.heightAt(tr.pts, (i / (w - 8)) * B.length));
    const lo = Math.min(...ys),
      hi = Math.max(...ys);
    const top = ys.map((y) => Math.round(lerp(11, h - 6, (y - lo) / Math.max(1, hi - lo))));
    top.forEach((t, x) => {
      this.R(g, x, t, 1, h - t, B.dirt);
      this.R(g, x, t, 1, 2, B.top);
      this.R(g, x, t, 1, 1, B.topLight);
    });
    tr.checkpointXs.forEach((cx) => {
      const x = Math.round((cx / B.length) * (w - 8));
      this.R(g, x, top[x] - 7, 1, 7, COL.ink);
      this.R(g, x + 1, top[x] - 7, 3, 3, COL.red);
    });
    g.drawImage(scene.textures.get("i_house").getSourceImage(), w - 8, top[w - 5] - 7);
    this.add(scene, "track_map", c);
    return { key: "track_map", top, w, h, style: tr.style };
  },

  cargos(scene) {
    this.cargoBase(scene);
    // variantes rachadas (1 e 2 rachaduras)
    const cracks = {
      cake: [
        [[4, 3], [5, 4], [4, 5], [5, 6], [4, 7]],
        [[8, 4], [7, 5], [8, 6], [7, 7], [1, 6], [2, 7]],
      ],
      gift: [
        [[2, 3], [3, 4], [2, 5], [3, 6], [2, 7]],
        [[7, 6], [8, 7], [7, 8], [8, 3], [7, 4]],
      ],
      eggs: [
        [[1, 1], [2, 2], [5, 4], [6, 5], [5, 6]],
        [[9, 1], [10, 2], [9, 2], [2, 4], [3, 5], [8, 5], [9, 6]],
      ],
      pizza: [
        [[2, 1], [3, 2], [2, 3], [3, 4], [4, 5]],
        [[9, 1], [8, 2], [9, 4], [8, 5], [9, 6], [8, 7]],
      ],
      fish: [
        [[1, 1], [2, 2], [1, 3], [2, 4], [1, 5]],
        [[10, 1], [9, 2], [10, 3], [9, 4], [10, 5]],
      ],
    };
    Object.keys(cracks).forEach((k) => {
      const src = scene.textures.get("cargo_" + k).getSourceImage();
      [1, 2].forEach((lvl) => {
        const [c, g] = this.mk(src.width, src.height);
        g.drawImage(src, 0, 0);
        cracks[k].slice(0, lvl).forEach((path) => path.forEach(([x, y]) => this.R(g, x, y, 1, 1, COL.ink)));
        this.add(scene, `cargo_${k}_c${lvl}`, c);
      });
    });
  },

  cargoBase(scene) {
    const O = COL.ink;
    this.grid(
      scene,
      "cargo_cake",
      [
        "....rr....",
        "...rRrO...",
        ".OOOrrOOO.",
        "OppppppppO",
        "OpWpppWppO",
        "OccpcccpcO",
        "OyyyyyyyyO",
        "OccccccccO",
        "OOOOOOOOOO",
      ],
      { O, r: 0xe8364f, R: 0xffffff, p: 0xff9fbf, W: 0xffffff, c: 0xfff1dc, y: 0xf6c46e }
    );
    this.grid(
      scene,
      "cargo_gift",
      [
        "..yy..yy..",
        ".yOOyyOOy.",
        "OOOOyyOOOO",
        "ORrRyyRRRO",
        "ORRRyyRRRO",
        "OyyyyyyyyO",
        "OYYYyyYYYO",
        "ORRRyyRRRO",
        "ORRRyyRRRO",
        "OOOOOOOOOO",
      ],
      { O, R: 0xe8475a, r: 0xff9aa2, y: 0xffd75e, Y: 0xc4303f }
    );
    this.grid(
      scene,
      "cargo_eggs",
      [
        ".OO..OO..OO.",
        "OeWOOeWOOeWO",
        "OeeeeeeeeeeO",
        "OOOOOOOOOOOO",
        "ObbbbbbbbbbO",
        "OBBBBBBBBBBO",
        "ObbbbbbbbbbO",
        "OOOOOOOOOOOO",
      ],
      { O, e: 0xfff3e0, W: 0xffffff, b: 0xd99a5b, B: 0xa86e38 }
    );
    this.grid(
      scene,
      "cargo_pizza",
      [
        "OOOOOOOOOOOO",
        "OwwwrrrrwwwO",
        "OccccccccccO",
        "OOOOOOOOOOOO",
        "OwwwrrrrwwwO",
        "OccccccccccO",
        "OOOOOOOOOOOO",
        "OccccccccccO",
        "OOOOOOOOOOOO",
      ],
      { O, w: 0xfff1dc, r: 0xe8475a, c: 0xe2b27a }
    );
    this.grid(
      scene,
      "cargo_fish",
      [
        ".OOOOOOOOOO.",
        "OWwwwwwwwwwO",
        "OWbobboobbbO",
        "ObboooooKobO",
        "ObbooooooobO",
        "ObobbooobgbO",
        "OsssssssgssO",
        ".OOOOOOOOOO.",
      ],
      { O, W: 0xffffff, w: 0xd9f7ff, b: 0x8fdcff, o: 0xff8a3d, K: O, g: 0x45a95a, s: 0xf4d59a }
    );
  },

  coin(scene) {
    this.grid(
      scene,
      "coin",
      ["..OOO..", ".OyyyO.", "OyWyydO", "OyWyydO", "OyyyydO", ".OdddO.", "..OOO.."],
      { O: COL.ink, y: 0xffd75e, d: 0xe0a838, W: 0xffffff }
    );
  },

  flags(scene) {
    const O = COL.ink;
    // mastro
    const [c, g] = this.mk(3, 24);
    this.R(g, 1, 2, 1, 22, O);
    this.R(g, 0, 0, 3, 3, O);
    this.R(g, 1, 1, 1, 1, 0xffd75e);
    this.add(scene, "pole", c);
    const cloth = (key, a, b) =>
      this.grid(scene, key, ["OOOO....", "OaaaOOO.", "OabaaaaO", "OaaaaaaO", "OaaaOOO.", "OOOO...."], { O, a, b });
    cloth("cloth_off", 0xf0605d, 0xffffff);
    cloth("cloth_on", 0x7fdc8c, 0xffffff);
    // fita de chegada (meia)
    const [c2, g2] = this.mk(16, 3);
    this.R(g2, 0, 0, 16, 3, O);
    for (let i = 0; i < 16; i += 2) this.R(g2, i, 1, 1, 1, i % 4 ? 0xffffff : 0xf0605d);
    this.R(g2, 0, 1, 16, 1, 0xf0605d);
    for (let i = 0; i < 16; i += 4) this.R(g2, i, 1, 2, 1, 0xffffff);
    this.add(scene, "ribbon", c2);
    // poste listrado
    const [c3, g3] = this.mk(3, 20);
    this.R(g3, 0, 0, 3, 20, O);
    for (let y = 1; y < 19; y++) this.R(g3, 1, y, 1, 1, Math.floor(y / 3) % 2 ? 0xffffff : 0xf0605d);
    this.add(scene, "post", c3);
  },

  house(scene) {
    const O = COL.ink;
    const [c, g] = this.mk(40, 34);
    const R = (x, y, w, h, col) => this.R(g, x, y, w, h, col);
    const wall = 0xfff6e9,
      wallS = 0xf1dcc8,
      roof = 0xf0798f,
      roofD = 0xc9536e,
      roofL = 0xffa7b6;
    // chaminé
    R(28, 2, 6, 10, O);
    R(29, 3, 4, 8, 0xd9a07a);
    R(29, 3, 4, 1, 0xf2c19f);
    // telhado
    for (let i = 0; i < 12; i++) {
      R(8 - i + 0, 4 + i, 24 + i * 2, 1, O);
      R(9 - i + 0, 4 + i, 22 + i * 2, 1, i % 3 === 0 ? roofL : roof);
    }
    R(0, 15, 40, 3, O);
    R(1, 16, 38, 1, roofD);
    // parede
    R(3, 18, 34, 16, O);
    R(4, 18, 32, 15, wall);
    R(4, 18, 32, 2, wallS);
    // porta
    R(16, 22, 9, 12, O);
    R(17, 23, 7, 11, 0x7fc8ec);
    R(17, 23, 7, 1, 0xb9e8ff);
    R(22, 28, 1, 1, O);
    // janelas
    [6, 28].forEach((x) => {
      R(x, 21, 7, 7, O);
      R(x + 1, 22, 5, 5, 0xbff0ff);
      R(x + 3, 22, 1, 5, O);
      R(x + 1, 24, 5, 1, O);
      R(x + 1, 22, 1, 1, 0xffffff);
      R(x - 1, 28, 9, 1, O);
      R(x, 27, 7, 1, 0x7ad65a);
    });
    // janela redonda do telhado
    this.C(g, 20, 10, 3, O);
    this.C(g, 20, 10, 2, 0xffe27a);
    this.add(scene, "house", c);

    // caixa de correio
    this.grid(
      scene,
      "mailbox",
      ["..OOOOO.", ".OBBBBBO", "OBbbbbBO", "OBBBBBBO", "OOOOOOOO", "...OO...", "...OO...", "...OO...", "..OOOO.."],
      { O, B: 0x6ec3f0, b: 0xb9e8ff }
    );
    // placa de chegada
    this.grid(
      scene,
      "sign_home",
      [
        "OOOOOOOOOOOOO",
        "OyyyyyyyyyyyO",
        "OyOOyOyOyOOyO",
        "OyOyyOyOyOyyO",
        "OyOOyOOOyOOyO",
        "OyyyyyyyyyyyO",
        "OOOOOOOOOOOOO",
        ".....OOO.....",
        ".....OOO.....",
        ".....OOO.....",
      ],
      { O, y: 0xffd75e }
    );
  },

  client(scene) {
    const pal = { O: COL.ink, W: 0xffffff, K: 0x4a3d52, P: 0xff9fbf, B: 0x9be3c3 };
    const head = [
      ".OO....OO.",
      "OKKOOOOKKO",
      "OWWWWWWWWO",
      "OWKKWWKKWO",
      "OWKWWWWKWO",
      "OPWWKKWWPO",
      ".OWWWWWWO.",
    ];
    const f0 = head.concat(["..OBBBBO..", ".OBBBBBBO.", "OKOBBBBOKO", ".OBBBBBBO.", "..OK..KO..", "..OO..OO.."]);
    const f1 = head.concat(["OK.OBBO.KO", "OKOBBBBOKO", ".OBBBBBBO.", ".OBBBBBBO.", "..OK..KO..", "..OO..OO.."]);
    this.grid(scene, "client0", f0, pal);
    this.grid(scene, "client1", f1, pal);
    // pulo: personagem 1 linha acima (mesmo tamanho)
    this.grid(scene, "client2", f1.slice(1).concat([".........."]), pal);
  },

  decor(scene) {
    const O = COL.ink;
    // árvore redonda (campo)
    {
      const [c, g] = this.mk(24, 30);
      const blobs = [
        [12, 9, 7],
        [6, 13, 5],
        [18, 13, 5],
        [12, 15, 6],
        [8, 6, 4],
        [16, 6, 4],
      ];
      this.R(g, 10, 17, 5, 13, O);
      this.R(g, 11, 17, 3, 13, 0xa8764a);
      this.R(g, 11, 17, 1, 13, 0xc99566);
      blobs.forEach((b) => this.C(g, b[0], b[1], b[2] + 1, O));
      blobs.forEach((b) => this.C(g, b[0], b[1], b[2], 0x3f9b46));
      blobs.forEach((b) => this.C(g, b[0] - 1, b[1] - 1, b[2] - 1.5, 0x5cbf4e));
      blobs.forEach((b) => this.C(g, b[0] - 2, b[1] - 2, b[2] - 3.5, 0x8ee06a));
      this.add(scene, "tree", c);
    }
    // arbusto
    {
      const [c, g] = this.mk(14, 8);
      [
        [4, 5, 3],
        [9, 5, 3.5],
        [7, 3.5, 3],
      ].forEach((b) => this.C(g, b[0], b[1], b[2] + 1, O));
      [
        [4, 5, 3],
        [9, 5, 3.5],
        [7, 3.5, 3],
      ].forEach((b) => this.C(g, b[0], b[1], b[2], 0x4cae4c));
      this.C(g, 6, 3, 1.5, 0x8ee06a);
      this.add(scene, "bush", c);
    }
    this.grid(scene, "flower", [".p.", "pyp", ".p.", ".g.", "gg."], { p: 0xff9fbf, y: 0xffe27a, g: 0x3f9b46 });
    this.grid(scene, "flower2", [".w.", "wyw", ".w.", ".g.", ".gg"], { w: 0xffffff, y: 0xffd75e, g: 0x3f9b46 });
    this.grid(scene, "tuft", ["g.g.g", ".ggg."], { g: 0x3f9b46 });
    this.grid(scene, "tuftdry", ["d..d.", ".dd.d"], { d: 0xc9874a });
    // pinheiro com neve
    {
      const [c, g] = this.mk(18, 30);
      this.R(g, 7, 24, 4, 6, O);
      this.R(g, 8, 24, 2, 6, 0x8a6244);
      const layer = (y, w, h) => {
        for (let i = 0; i < h; i++) {
          const ww = Math.round(2 + ((w - 2) * i) / (h - 1));
          this.R(g, 9 - Math.ceil(ww / 2) - 1, y + i, ww + 2, 1, O);
        }
        for (let i = 0; i < h - 1; i++) {
          const ww = Math.round(2 + ((w - 2) * i) / (h - 1));
          this.R(g, 9 - Math.ceil(ww / 2), y + i, ww, 1, i < 2 ? 0xffffff : i % 2 ? 0x2f8f6a : 0x3aa67a);
        }
      };
      layer(1, 8, 9);
      layer(7, 12, 9);
      layer(13, 16, 11);
      this.add(scene, "pine", c);
    }
    // boneco de neve
    this.grid(
      scene,
      "snowman",
      [
        "...OOOO...",
        "..OKKKKO..",
        ".OOOOOOOO.",
        "..OWWWWO..",
        ".OWKWWKWO.",
        ".OWWWoooO.",
        "..OrrrrO..",
        ".OWWrWWWO.",
        "OWWWWWWWWO",
        "OWWWKWWWWO",
        "OWWWWWWWWO",
        "OWWWKWWWWO",
        ".OWWWWWWO.",
        "..OOOOOO..",
      ],
      { O, K: 0x3a2d3f, W: 0xffffff, o: 0xffa463, r: 0xe8475a }
    );
    this.grid(scene, "crystal", ["..O..", ".OcO.", "OcCcO", "OcCcO", "OcCcO", ".OcO.", "..O.."], {
      O: 0x3f8fc6,
      c: 0xb9f2ff,
      C: 0xffffff,
    });
    // cactos
    this.grid(
      scene,
      "cactus",
      [
        "...OOO...",
        "..OgGgO..",
        "..OgGgO..",
        "OO.gGg.OO",
        "OgOgGgOgO",
        "OgOgGgOgO",
        "OgggGgggO",
        ".OOgGgOO.",
        "..OgGgO..",
        "..OgGgO..",
        "..OgGgO..",
        "..OgGgO..",
        "..OgGgO..",
        "..OgGgO..",
      ],
      { O, g: 0x4fb06a, G: 0x86d98a }
    );
    this.grid(
      scene,
      "cactus2",
      [".OOO.", "OgGgO", "OgGgO", "OgGpO", "OgGgO", "OgGgO", "OgGgO", "OgGgO"],
      { O, g: 0x4fb06a, G: 0x86d98a, p: 0xff9fbf }
    );
    this.grid(scene, "rock", ["..OOOO..", ".OrrRrO.", "OrRrrrrO", "OrrrrrdO", "OOOOOOOO"], {
      O,
      r: 0xc9a07a,
      R: 0xe8c9a6,
      d: 0xa47c58,
    });
    // pássaro (2 quadros)
    this.grid(scene, "bird0", ["O...O..", ".O.O.OO", "..OOOy.", "...O..."], { O, y: 0xffa463 });
    this.grid(scene, "bird1", ["...O...", "..OOOOO", ".O.O.y.", "O......"], { O, y: 0xffa463 });
    // morcego (2 quadros)
    this.grid(scene, "bat0", ["O.......O", "OO.O.O.OO", ".OOOOOOO.", "..OyOyO..", "...OOO..."], { O: 0x17173a, y: 0xffd75e });
    this.grid(scene, "bat1", [".........", "...O.O...", ".OOOOOOO.", "OOOyOyOOO", "O..OOO..O"], { O: 0x17173a, y: 0xffd75e });
    // vulcão: árvore seca, pedra de lava e fumarola
    this.grid(
      scene,
      "deadtree",
      [
        "..O.....OO..",
        ".ObO...ObO..",
        ".ObO..ObO.O.",
        "..ObOObO.ObO",
        "O.ObbbO.ObO.",
        "bO.ObbOObO..",
        "ObOObbbbO...",
        ".ObbbbOO....",
        "..OObbO.....",
        "...ObbO.....",
        "...ObbO.....",
        "...OBbO.....",
        "...OBbO.....",
        "..OBBbbO....",
        "..OBBbbO....",
      ],
      { O, b: 0x7a5a64, B: 0xb0525a }
    );
    this.grid(scene, "lavarock", ["...OOOO...", "..OrRrrO..", ".OrrlrrrO.", "OrRrllrrRO", "OrrrrlrrrO", "OrllrrllrO", "OOOOOOOOOO"], {
      O,
      r: 0x6d5064,
      R: 0x937286,
      l: 0xff8a3d,
    });
    this.grid(scene, "vent", ["..OllllO..", "..OrllrO..", ".OrrllrrO.", ".OrRrlrrO.", "OrrRrrlrrO", "OrrrrrrrrO"], {
      O,
      r: 0x6d5064,
      R: 0x937286,
      l: 0xffb03d,
    });
    this.grid(scene, "tuftlava", ["r..r.", ".rr.r"], { r: 0x7a3a44 });
    // cidade: poste, hidrante, lixeira e arbusto
    {
      const [c, g] = this.mk(17, 34);
      g.globalAlpha = 0.22;
      for (let i = 0; i < 27; i++) this.R(g, 11 - Math.round(i * 0.18), 7 + i, 2 + Math.round(i * 0.3), 1, 0xfff07a);
      g.globalAlpha = 1;
      this.R(g, 2, 3, 3, 31, O);
      this.R(g, 3, 4, 1, 30, 0x7d80ab);
      this.R(g, 1, 31, 5, 3, O);
      this.R(g, 2, 2, 11, 3, O);
      this.R(g, 3, 3, 9, 1, 0x7d80ab);
      this.R(g, 9, 3, 6, 4, O);
      this.R(g, 10, 5, 4, 2, 0xfff07a);
      this.add(scene, "lamp", c);
    }
    this.grid(scene, "hydrant", ["..OOO..", ".OrRrO.", "OOOOOOO", ".OrRrO.", "OrrRrrO", "OrrRrrO", ".OrRrO.", ".OrRrO.", "OOOOOOO"], {
      O,
      r: 0xe0505a,
      R: 0xff9a9a,
    });
    this.grid(scene, "trash", ["..OOOO..", "OOOOOOOO", "OgGggggO", "OOOOOOOO", ".OgGgdO.", ".OgGgdO.", ".OgGgdO.", ".OgGgdO.", ".OOOOOO."], {
      O,
      g: 0x6f8f9e,
      G: 0xa9c6d2,
      d: 0x4f6b7a,
    });
    this.grid(scene, "nightbush", ["...OOOO.OO...", "..OgGggOggO..", ".OgGgggggggO.", "OggggGgggggdO", "OgggggggggddO", "OdggggggdddO.", ".OOOOOOOOOO.."], {
      O,
      g: 0x3f7f78,
      G: 0x7fc4a8,
      d: 0x2d5f63,
    });
    this.grid(scene, "tuftnight", ["g.g.g", ".ggg."], { g: 0x3f7f78 });
  },

  particles(scene) {
    const one = (key, w, h, fn) => {
      const [c, g] = this.mk(w, h);
      fn(g);
      this.add(scene, key, c);
    };
    one("p_px", 2, 2, (g) => this.R(g, 0, 0, 2, 2, 0xffffff));
    one("p_dust", 5, 5, (g) => this.C(g, 2.5, 2.5, 2.5, 0xffffff));
    one("p_smoke", 7, 7, (g) => this.C(g, 3.5, 3.5, 3.5, 0xffffff));
    one("p_leaf", 3, 2, (g) => {
      this.R(g, 0, 0, 2, 1, 0xffffff);
      this.R(g, 1, 1, 2, 1, 0xffffff);
    });
    this.grid(scene, "p_heart", [".OO.OO.", "OppOppO", "OpWpppO", "OpppppO", ".OpppO.", "..OpO..", "...O..."], {
      O: COL.ink,
      p: 0xff7f9d,
      W: 0xffffff,
    });
    this.grid(scene, "p_star", ["..y..", ".yyy.", "yyyyy", ".yyy.", ".y.y."], { y: 0xffffff });
    this.grid(scene, "p_sweat", [".s.", "sss", "sWs", ".s."], { s: 0x7fd3ff, W: 0xffffff });
    this.grid(scene, "p_bang", ["OOO", "OyO", "OyO", "OyO", "OOO", "OyO", "OOO"], { O: COL.ink, y: 0xffd75e });
    this.grid(scene, "p_warn", ["...OOO...", "..OyyyO..", "..OyOyO..", ".OyyOyyO.", ".OyyOyyO.", "OyyyyyyyO", "OyyyOyyyO", "OOOOOOOOO"], {
      O: COL.ink,
      y: 0xffd75e,
    });
    this.grid(scene, "p_flake", ["w.w.w", ".www.", "wwwww", ".www.", "w.w.w"], { w: 0xffffff });
    this.grid(scene, "p_bat", ["O.O.O.O", "OOOOOOO", "OOyOyOO", "O.OOO.O"], { O: 0x3a2a66, y: 0xffd75e });
    this.grid(scene, "p_speed", ["wwwwwwwwwwww"], { w: 0xffffff });
  },

  icons(scene) {
    const O = COL.ink;
    // pausa (estilo pílulas)
    this.grid(
      scene,
      "i_pause",
      [".OOO.OOO.", "OlLlOlLlO", "OlbbOlbbO", "OlbbOlbbO", "OlbbOlbbO", "OlbbOlbbO", "ObbbObbbO", ".OOO.OOO."],
      { O, l: 0xd9f4ff, L: 0xffffff, b: 0x9fdcf7 }
    );
    this.grid(
      scene,
      "i_sound",
      ["....O....", "...OO..O.", "OOOwO.O.O", "OwwwO..OO", "OwwwO..OO", "OOOwO.O.O", "...OO..O.", "....O...."],
      { O, w: 0xffffff }
    );
    this.grid(
      scene,
      "i_mute",
      ["....O....", "...OO....", "OOOwO.O.O", "OwwwO..O.", "OwwwO..O.", "OOOwO.O.O", "...OO....", "....O...."],
      { O, w: 0xffffff }
    );
    this.grid(scene, "i_clock", [".OOOOO.", "OwwOwwO", "OwwOwwO", "OwwOOwO", "OwwwwwO", "OwwwwwO", ".OOOOO."], {
      O,
      w: 0xffffff,
    });
    this.grid(
      scene,
      "i_house",
      ["...O...", "..OpO..", ".OpppO.", "OpppppO", ".OwwwO.", ".OwOwO.", ".OOOOO."],
      { O, p: 0xf0798f, w: 0xfff6e9 }
    );
    this.grid(scene, "i_lock", ["..OOO..", ".O...O.", ".O...O.", "OOOOOOO", "OyyyyyO", "OyyOyyO", "OyyOyyO", "OOOOOOO"], {
      O,
      y: 0xffd75e,
    });
    this.grid(
      scene,
      "star_on",
      [
        ".....O.....",
        "....OyO....",
        "....OyO....",
        "OOOOyyyOOOO",
        "OyyyWyyyyyO",
        ".OyyWyyyyO.",
        "..OyyyyyO..",
        "..OyyOyyO..",
        ".OyyO.OyyO.",
        ".OOO...OOO.",
      ],
      { O, y: 0xffd75e, W: 0xffffff }
    );
    this.grid(
      scene,
      "star_off",
      [
        ".....O.....",
        "....OyO....",
        "....OyO....",
        "OOOOyyyOOOO",
        "OyyyyyyyyyO",
        ".OyyyyyyyO.",
        "..OyyyyyO..",
        "..OyyOyyO..",
        ".OyyO.OyyO.",
        ".OOO...OOO.",
      ],
      { O, y: 0xb9b4c7 }
    );
    this.grid(scene, "i_arrowR", ["OO....", "OwO...", "OwwO..", "OwwwO.", "OwwwwO", "OwwwO.", "OwwO..", "OwO...", "OO...."], {
      O,
      w: 0xffffff,
    });
    this.grid(scene, "i_dot", [".OOO.", "OwwwO", "OwwwO", "OwwwO", ".OOO."], { O, w: 0xffffff });
  },

  sky(scene) {
    // sol
    const [c, g] = this.mk(30, 30);
    this.C(g, 15, 15, 14, 0xffffff);
    this.add(scene, "sun_glow", c);
    const [c2, g2] = this.mk(22, 22);
    this.C(g2, 11, 11, 10.5, 0xffe27a);
    this.C(g2, 10, 10, 8, 0xffec9c);
    this.C(g2, 8, 8, 3, 0xfff8d8);
    this.add(scene, "sun", c2);
    // lua com crateras
    const [c4, g4] = this.mk(22, 22);
    this.C(g4, 11, 11, 10.5, 0xffffff);
    [[7, 8, 2.5], [14, 6, 1.5], [14, 14, 3], [7, 15, 1.5]].forEach(([x, y, r]) => this.C(g4, x, y, r, 0xdedbe8));
    this.add(scene, "moon", c4);
    // nuvens (textura repetível 200x40)
    BIOME_ORDER.forEach((bk) => {
      const B = BIOMES[bk];
      const [c3, g3] = this.mk(200, 44);
      const clouds = [
        [30, 30, 1],
        [120, 26, 0.8],
      ];
      clouds.forEach(([cx, cy, s]) => {
        const blobs = [
          [-16, 4, 8],
          [-6, -2, 11],
          [8, -6, 12],
          [20, 0, 9],
          [28, 6, 6],
          [0, 6, 9],
        ];
        blobs.forEach((b) => this.C(g3, cx + b[0] * s, cy + b[1] * s, b[2] * s + 1, B.cloudShade));
        blobs.forEach((b) => this.C(g3, cx + b[0] * s, cy + b[1] * s - 1, b[2] * s, B.cloud));
        // base plana
        g3.clearRect(cx - 26 * s, cy + 8 * s + 1, 60 * s, 12 * s);
      });
      this.add(scene, "clouds_" + bk, c3);
    });
  },

  // camadas de fundo repetíveis (320 de largura)
  silhouettes(scene, B) {
    const W = 320;
    // montanhas distantes
    {
      const H = 80;
      const [c, g] = this.mk(W, H);
      const hl = shade(B.far, 0.25);
      for (let x = 0; x < W; x++) {
        const t = (x / W) * Math.PI * 2;
        let y =
          B.sil === "city"
            ? 44 - [6, 22, 12, 30, 9, 18, 26, 4, 15, 33, 10, 20, 7, 28, 14, 23][Math.floor(x / 20)]
            : B.sil === "volcano"
            ? 58 + Math.sin(t * 6) * 3 - Math.max(0, 50 - Math.abs(x - 90) * 0.85, 34 - Math.abs(x - 235) * 0.7)
            : B.sil === "mesa"
            ? 40 + Math.round(Math.sin(t * 2) * 10) - (Math.sin(t * 5 + 1) > 0.55 ? 18 : 0)
            : 34 + Math.sin(t * 2) * 14 + Math.sin(t * 5 + 1.3) * 7 + Math.sin(t * 9) * 2;
        if (B.sil === "volcano") y = Math.max(y, x < 170 ? 18 : 30); // cratera
        y = Math.round(y);
        this.R(g, x, y, 1, H - y, B.far);
        this.R(g, x, y, 1, 2, hl);
        if (B.sil === "volcano") {
          // lava na cratera e escorrendo
          const cr = Math.abs(x - 90) < 11 ? 18 : Math.abs(x - 235) < 5 ? 30 : 0;
          if (cr) this.R(g, x, cr, 1, 2 + [0, 7, 3, 12, 5, 1, 9][x % 7], x % 3 ? 0xff8a3d : 0xffc14d);
        } else if (B.sil === "city") {
          // prédios de 20 px com janelinhas apagadas e acesas
          const u = x % 20;
          if (u === 19) this.R(g, x, y, 1, H - y, shade(B.far, -0.2));
          if (u > 2 && u < 17 && u % 4 < 2)
            for (let wy = y + 5; wy < 74; wy += 6) this.R(g, x, wy, 1, 3, TerrainPaint.hash(x >> 2, wy) % 5 < 2 ? 0x8d84c8 : shade(B.far, 0.1));
        }
        if (B.key === "neve") {
          // picos nevados
          const snow = Math.max(0, 46 - y) * 0.6;
          if (snow > 0) this.R(g, x, y, 1, Math.round(snow), 0xffffff);
        }
      }
      this.add(scene, "far_" + B.key, c);
    }
    // camada próxima (árvores / pinheiros / mesas)
    {
      const H = 70;
      const [c, g] = this.mk(W, H);
      const base = 48;
      const col = B.near;
      const hl = shade(col, 0.18);
      for (let x = 0; x < W; x++) {
        const t = (x / W) * Math.PI * 2;
        const y = Math.round(base + Math.sin(t * 3) * 4 + Math.sin(t * 7) * 2);
        this.R(g, x, y, 1, H - y, col);
      }
      if (B.sil === "round") {
        for (let i = 0; i < 14; i++) {
          const x = (i * 23 + (i % 3) * 7) % W;
          const r = 7 + (i % 4) * 2;
          const y = base - r + 4;
          [x, x - W, x + W].forEach((xx) => {
            this.C(g, xx, y, r, col);
            this.C(g, xx - 2, y - 2, r - 3, hl);
            this.R(g, xx - 1, y, 2, base - y + 4, shade(col, -0.15));
          });
        }
      } else if (B.sil === "pine") {
        for (let i = 0; i < 18; i++) {
          const x = (i * 18 + (i % 3) * 5) % W;
          const h = 18 + (i % 4) * 6;
          for (let k = 0; k < h; k++) {
            const w = Math.round((k / h) * (h * 0.45));
            [x, x - W, x + W].forEach((xx) => {
              this.R(g, xx - w, base - h + k + 4, w * 2 + 1, 1, col);
              if (k < 3) this.R(g, xx - w, base - h + k + 4, w * 2 + 1, 1, 0xffffff);
            });
          }
        }
      } else if (B.sil === "volcano") {
        // rochas pontudas com veios de lava
        for (let i = 0; i < 16; i++) {
          const x = (i * 20 + (i % 3) * 6) % W;
          const h = 14 + ((i * 5) % 4) * 6;
          [x, x - W, x + W].forEach((xx) => {
            for (let k = 0; k < h; k++) {
              const w = Math.round((k / h) * 8) + 1;
              this.R(g, xx - w, base - h + k + 4, w * 2, 1, col);
              this.R(g, xx - w, base - h + k + 4, 1 + (w >> 2), 1, hl);
            }
            if (i % 4 === 1) this.R(g, xx, base - h + 8, 1, 6, 0xff8a3d);
          });
        }
      } else if (B.sil === "city") {
        // prédios da frente com janelas acesas
        const hs = [30, 16, 38, 22, 28, 12, 34, 20, 40, 18];
        hs.forEach((h, i) => {
          const x = i * 32 + 2,
            w = 26,
            y = base - h + 6;
          this.R(g, x, y, w, H - y, col);
          this.R(g, x, y, w, 1, hl);
          this.R(g, x + w - 2, y + 1, 2, H - y, shade(col, -0.2));
          if (i % 3 === 0) this.R(g, x + 12, y - 6, 1, 6, col); // antena
          if (i % 3 === 0) this.R(g, x + 12, y - 7, 1, 1, 0xf0605d);
          if (i % 3 === 1) this.R(g, x + 4, y - 4, 7, 4, col); // caixa d'água
          for (let wy = y + 4; wy < base + 8; wy += 6)
            for (let wx = x + 3; wx < x + w - 4; wx += 5)
              this.R(g, wx, wy, 3, 3, TerrainPaint.hash(wx, wy) % 7 < 3 ? 0xffe08a : hl);
        });
      } else {
        for (let i = 0; i < 5; i++) {
          const x = (i * 67 + 20) % W;
          const w = 18 + (i % 3) * 10;
          const h = 14 + (i % 2) * 12;
          [x, x - W, x + W].forEach((xx) => {
            this.R(g, xx - w / 2, base - h, w, h + 4, col);
            this.R(g, xx - w / 2 - 3, base - 3, w + 6, 4, col);
            this.R(g, xx - w / 2, base - h, w, 2, hl);
          });
        }
      }
      this.add(scene, "near_" + B.key, c);
    }
  },

  // ---------- UI ----------
  button(scene, w, h, col) {
    const key = `btn_${w}x${h}_${col}`;
    if (scene.textures.exists(key)) return key;
    const [c, g] = this.mk(w, h + 2);
    const O = COL.ink;
    this.RR(g, 0, 0, w, h + 2, O, 2);
    this.RR(g, 1, 1, w - 2, h - 1, shade(col, -0.25), 1);
    this.RR(g, 1, 1, w - 2, h - 3, col, 1);
    this.R(g, 2, 2, w - 4, 1, shade(col, 0.45));
    this.R(g, 2, 3, 1, Math.max(1, h - 7), shade(col, 0.3));
    this.add(scene, key, c);
    return key;
  },
  panel(scene, w, h, col = COL.cream, border = COL.ink) {
    const key = `panel_${w}x${h}_${col}`;
    if (scene.textures.exists(key)) return key;
    const [c, g] = this.mk(w, h + 2);
    this.RR(g, 0, 0, w, h + 2, border, 2);
    this.RR(g, 1, 1, w - 2, h - 1, shade(col, -0.12), 1);
    this.RR(g, 1, 1, w - 2, h - 3, col, 1);
    this.R(g, 3, 2, w - 6, 1, shade(col, 0.6));
    this.add(scene, key, c);
    return key;
  },

  // Letras do logo: texto pixelado com contorno e faixas horizontais
  logoWord(scene, key, text, cols, size = 16) {
    const font = `${size}px Silkscreen`;
    const [mc, mg] = this.mk(10, 10);
    mg.font = font;
    const tw = Math.ceil(mg.measureText(text).width) + 2;
    const th = size + 4;
    const pad = 3;
    const W = tw + pad * 2,
      H = th + pad * 2 + 2;
    const [c, g] = this.mk(W, H, true);
    g.font = font;
    g.textBaseline = "top";
    g.fillStyle = "#fff";
    g.fillText(text, pad, pad);
    // binariza
    const img = g.getImageData(0, 0, W, H);
    const mask = new Uint8Array(W * H);
    let top = H,
      bottom = 0;
    for (let i = 0; i < W * H; i++) {
      mask[i] = img.data[i * 4 + 3] > 110 ? 1 : 0;
      if (mask[i]) {
        const y = Math.floor(i / W);
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
    const out = g.createImageData(W, H);
    const put = (x, y, col) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4;
      out.data[i] = (col >> 16) & 255;
      out.data[i + 1] = (col >> 8) & 255;
      out.data[i + 2] = col & 255;
      out.data[i + 3] = 255;
    };
    const m = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? mask[y * W + x] : 0);
    // sombra (deslocada 2 para baixo) + contorno
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let near = false;
        for (let dy = -1; dy <= 3 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) if (m(x - dx, y - dy)) near = true;
        if (near) put(x, y, COL.ink);
      }
    // preenchimento com faixas
    const h = Math.max(1, bottom - top + 1);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!m(x, y)) continue;
        const t = (y - top) / h;
        let col = t < 0.45 ? cols[0] : t < 0.62 ? cols[1] : cols[2];
        if (Math.abs(t - 0.5) < 0.5 / h) col = cols[0];
        put(x, y, col);
      }
    g.putImageData(out, 0, 0);
    this.add(scene, key, c);
    return { w: W, h: H };
  },
};
