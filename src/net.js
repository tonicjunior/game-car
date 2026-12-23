// ============================================================
//  Rede P2P (PeerJS) + lobby pela API de cadastro de jogadores
//  Fluxo: apelido -> peer aberto -> cadastro na API -> lista de
//  jogadores -> convite -> aceite -> corrida
// ============================================================

const Net = {
  API: "https://apijs-0ypv.onrender.com",
  PREFIX: "cargafragil-",
  peer: null,
  conn: null, // conexão da partida (depois do aceite)
  pending: null, // convite que eu enviei
  incoming: null, // convite que recebi
  nick: "",
  code: null,
  id: null,
  isHost: false,
  opp: { nick: "Rival", color: "azul" },
  listeners: {},
  readySeeds: {},
  registered: false,

  on(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
    return () => {
      const l = this.listeners[type];
      if (l) this.listeners[type] = l.filter((f) => f !== fn);
    };
  },
  emit(type, d) {
    (this.listeners[type] || []).slice().forEach((f) => f(d));
  },

  genCode() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  },

  get online() {
    return !!(this.peer && !this.peer.destroyed && this.peer.open);
  },

  init(nick) {
    this.nick = nick;
    if (this.online) return Promise.resolve(this.id);
    if (typeof Peer === "undefined") return Promise.reject(new Error("PeerJS não carregou (sem internet?)"));
    return new Promise((resolve, reject) => {
      let tries = 0;
      const attempt = () => {
        tries++;
        this.code = this.genCode();
        const peer = new Peer(this.PREFIX + this.code, { debug: 0 });
        let opened = false;
        const timer = setTimeout(() => {
          if (!opened) {
            peer.destroy();
            reject(new Error("Tempo esgotado ao conectar no servidor P2P"));
          }
        }, 15000);
        peer.on("open", (id) => {
          opened = true;
          clearTimeout(timer);
          this.peer = peer;
          this.id = id;
          resolve(id);
        });
        peer.on("connection", (c) => this.wire(c));
        peer.on("error", (err) => {
          console.warn("peer error", err && err.type, err);
          if (!opened) {
            clearTimeout(timer);
            peer.destroy();
            if (err.type === "unavailable-id" && tries < 4) return attempt();
            reject(err);
            return;
          }
          if (err.type === "peer-unavailable" && this.pending) {
            const p = this.pending;
            this.pending = null;
            try {
              p.close();
            } catch (e) {}
            this.emit("rejected", { reason: "notfound" });
          }
        });
        peer.on("disconnected", () => {
          // tenta reconectar ao servidor de sinalização (não derruba a partida)
          if (!peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 1000);
        });
      };
      attempt();
    });
  },

  wire(c) {
    c.on("data", (d) => this.onData(c, d));
    c.on("close", () => this.onClose(c));
    c.on("error", (e) => console.warn("conn error", e));
  },

  onData(c, d) {
    if (!d || typeof d !== "object") return;
    switch (d.t) {
      case "invite":
        if (d.v !== GAME_VERSION) {
          c.send({ t: "reject", why: "version" });
          setTimeout(() => c.close(), 300);
          return;
        }
        // sem ninguém na sala para responder conta como ocupado
        if (this.conn || this.incoming || this.pending || !(this.listeners.invite || []).length) {
          c.send({ t: "busy" });
          setTimeout(() => c.close(), 300);
          return;
        }
        this.incoming = c;
        this.incomingInfo = { nick: String(d.nick || "Rival").slice(0, 14), color: truckColor(d.color).key };
        this.emit("invite", this.incomingInfo);
        return;
      case "accept":
        if (c !== this.pending) return;
        this.pending = null;
        if (d.v !== GAME_VERSION) {
          c.close();
          this.emit("rejected", { reason: "version" });
          return;
        }
        this.conn = c;
        this.isHost = false;
        this.opp = { nick: String(d.nick || "Rival").slice(0, 14), color: d.color || "azul" };
        this.unregister();
        this.emit("accepted", d);
        return;
      case "reject":
      case "busy":
        if (c !== this.pending) return;
        this.pending = null;
        this.emit("rejected", { reason: d.why === "version" ? "version" : d.t });
        setTimeout(() => c.close(), 200);
        return;
    }
    if (c !== this.conn) return;
    if (d.t === "ready") this.readySeeds[d.seed] = true;
    this.emit(d.t, d);
  },

  onClose(c) {
    if (c === this.conn) {
      this.conn = null;
      this.emit("disconnected", {});
    } else if (c === this.pending) {
      this.pending = null;
      this.emit("rejected", { reason: "closed" });
    } else if (c === this.incoming) {
      this.incoming = null;
      this.emit("invite-cancel", {});
    }
  },

  invite(code) {
    code = String(code || "").trim().toUpperCase();
    const id = code.startsWith(this.PREFIX.toUpperCase()) ? this.PREFIX + code.slice(this.PREFIX.length) : this.PREFIX + code;
    if (id === this.id) return false;
    const c = this.peer.connect(id, { reliable: true, serialization: "json" });
    this.pending = c;
    this.wire(c);
    c.on("open", () => c.send({ t: "invite", v: GAME_VERSION, nick: this.nick, color: Save.get("color") }));
    setTimeout(() => {
      if (this.pending === c && !c.open) {
        this.pending = null;
        try {
          c.close();
        } catch (e) {}
        this.emit("rejected", { reason: "timeout" });
      }
    }, 12000);
    return true;
  },
  cancelInvite() {
    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      try {
        p.close();
      } catch (e) {}
    }
  },
  acceptInvite() {
    const c = this.incoming;
    if (!c) return false;
    this.incoming = null;
    this.conn = c;
    this.isHost = true;
    this.opp = this.incomingInfo || { nick: "Rival", color: "azul" };
    c.send({ t: "accept", v: GAME_VERSION, nick: this.nick, color: Save.get("color") });
    this.unregister();
    return true;
  },
  rejectInvite() {
    const c = this.incoming;
    this.incoming = null;
    if (!c) return;
    c.send({ t: "reject" });
    setTimeout(() => c.close(), 300);
  },

  send(obj) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(obj);
      } catch (e) {}
    }
  },
  // sorteio da próxima corrida, feito só pelo anfitrião. O traçado vai pronto
  // para o rival (não só a semente): os dois correm no mesmo chão, ponto a ponto
  drawTrack() {
    const biome = BIOME_ORDER[Math.floor(Math.random() * BIOME_ORDER.length)];
    const seed = Track.randomSeed();
    return { t: "start", biome, seed, track: Track.build(BIOMES[biome], seed) };
  },
  leave() {
    if (this.conn) {
      this.send({ t: "leave" });
      const c = this.conn;
      this.conn = null;
      setTimeout(() => {
        try {
          c.close();
        } catch (e) {}
      }, 200);
    }
    this.readySeeds = {};
  },

  // ---------- API de lobby ----------
  async api(path) {
    const r = await fetch(this.API + path);
    if (!r.ok) throw new Error("Erro na requisição");
    return r.json();
  },
  register() {
    if (!this.id) return;
    this.registered = true;
    return this.api(`/cadastro?nickname=${encodeURIComponent(this.nick)}&id=${encodeURIComponent(this.id)}`).catch(() => {});
  },

  unregister() {
    if (!this.id || !this.registered) return;
    this.registered = false;
    try {
      fetch(`${this.API}/delete?id=${encodeURIComponent(this.id)}`, { keepalive: true }).catch(() => {});
    } catch (e) {}
  },
  // jogadores online, menos eu: compara só o código, o apelido não importa
  async list() {
    const data = await this.api("/buscar");
    const mine = String(this.code || "").toUpperCase();
    return (Array.isArray(data) ? data : [])
      .filter((u) => u && typeof u.id === "string" && u.id.trim().startsWith(this.PREFIX))
      .map((u) => ({ id: u.id, code: u.id.trim().slice(this.PREFIX.length).toUpperCase(), nick: String(u.nickname || "???").slice(0, 14) }))
      .filter((u) => u.code !== mine);
  },
};

window.addEventListener("beforeunload", () => {
  Net.unregister();
  if (Net.conn) Net.send({ t: "leave" });
});