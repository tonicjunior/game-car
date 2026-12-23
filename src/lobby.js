// ============================================================
//  Lobby multiplayer (overlay HTML por cima do menu)
// ============================================================

const Lobby = {
  el: null,
  onStart: null,
  offs: [],
  refreshTimer: null,
  pendingJoin: null,
  isOpen: false,

  $(id) {
    return document.getElementById(id);
  },

  show(card) {
    this.el.classList.remove("hidden");
    this.el.querySelectorAll(".card").forEach((c) => c.classList.add("hidden"));
    const el = this.$(card);
    el.classList.remove("hidden");
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  },

  // O Phaser também escuta cliques na janela inteira: com a sala aberta, um
  // clique nela apertava o botão do menu que estava atrás (abria a Garagem e
  // derrubava a partida). Enquanto a sala está aberta o jogo não recebe nada.
  lockGame(on) {
    if (window.game && game.input) game.input.enabled = !on;
  },

  open(onStart, joinCode) {
    this.el = this.$("overlay");
    this.onStart = onStart;
    this.isOpen = true;
    this.lockGame(true);
    if (joinCode) this.pendingJoin = joinCode;
    this.bindOnce();
    this.listen();
    if (Net.online) {
      this.enterLobby();
      return;
    }
    const inp = this.$("nick-input");
    inp.value = Save.get("nick") || "";
    this.show("lb-nick");
    setTimeout(() => inp.focus(), 50);
  },

  close() {
    this.isOpen = false;
    this.lockGame(false);
    clearInterval(this.refreshTimer);
    this.offs.forEach((f) => f());
    this.offs = [];
    if (this.el) this.el.classList.add("hidden");
    Net.unregister();
  },

  bindOnce() {
    if (this._bound) return;
    this._bound = true;
    const click = (id, fn) =>
      this.$(id).addEventListener("click", () => {
        Sfx.unlock();
        Sfx.play("click");
        fn();
      });
    click("nick-ok", () => this.submitNick());
    this.$("nick-input").addEventListener("keydown", (e) => e.key === "Enter" && this.submitNick());
    click("nick-back", () => this.close());
    click("loading-cancel", () => {
      Net.cancelInvite();
      Net.online ? this.enterLobby() : this.close();
    });
    click("lobby-back", () => this.close());
    click("refresh", () => this.refresh());
    click("copy-link", () => this.copyLink());
    click("join-btn", () => this.join(this.$("join-code").value));
    this.$("join-code").addEventListener("keydown", (e) => e.key === "Enter" && this.join(this.$("join-code").value));
    click("inv-yes", () => this.accept());
    click("inv-no", () => {
      Net.rejectInvite();
      this.enterLobby();
    });
    click("msg-ok", () => (this._msgCb ? this._msgCb() : this.enterLobby()));
  },

  listen() {
    this.offs.forEach((f) => f());
    this.offs = [
      Net.on("invite", (d) => {
        clearInterval(this.refreshTimer);
        this.$("invite-msg").innerHTML = `<b>${this.esc(d.nick)}</b><br>quer apostar uma corrida de entregas!`;
        this.$("invite-truck").src = this.truckURL(truckColor(d.color).key);
        Sfx.play("wow");
        this.show("lb-invite");
      }),
      Net.on("invite-cancel", () => {
        if (!this.$("lb-invite").classList.contains("hidden")) this.message("O convite foi cancelado.");
      }),
      Net.on("accepted", () => {
        this.loading("Convite aceito! Preparando a pista...", false);
      }),
      Net.on("rejected", (d) => {
        const msg = {
          reject: "O jogador recusou o convite.",
          busy: "Esse jogador está ocupado em outra corrida.",
          timeout: "Não foi possível falar com esse jogador.",
          notfound: "Código não encontrado. Confira e tente de novo!",
          closed: "A conexão foi encerrada.",
          version: "Vocês estão com versões diferentes do jogo. Os dois precisam atualizar a página!",
        }[d.reason];
        Sfx.play("error");
        this.message(msg || "Não deu certo :(");
      }),
      Net.on("start", (d) => this.launch(d)),
      Net.on("disconnected", () => {
        if (this.isOpen) this.message("O outro jogador desconectou.");
      }),
    ];
  },

  esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },

  truckURL(key) {
    try {
      return window.game.textures.get("ride_" + key).getSourceImage().toDataURL();
    } catch (e) {
      return "";
    }
  },

  loading(msg, cancel = true) {
    const u = this.truckURL(Save.get("color"));
    if (u) this.$("spinner").style.backgroundImage = `url(${u})`;
    this.$("loading-msg").textContent = msg;
    this.$("loading-cancel").style.display = cancel ? "" : "none";
    this.show("lb-loading");
  },
  message(msg, cb) {
    this._msgCb = cb || null;
    this.$("msg-text").textContent = msg;
    this.show("lb-msg");
  },

  async submitNick() {
    let nick = this.$("nick-input").value.trim().replace(/\s+/g, " ").slice(0, 12);
    if (!nick) nick = "Entregador" + Math.floor(Math.random() * 900 + 100);
    Save.set("nick", nick);
    this.loading("Conectando ao servidor...", false);
    try {
      await Net.init(nick);
      this.enterLobby();
    } catch (e) {
      console.error(e);
      Sfx.play("error");
      this.message("Não consegui conectar ao servidor P2P. Verifique sua internet e tente de novo.", () => this.close());
    }
  },

  enterLobby() {
    if (Net.conn) return;
    this.$("my-code").textContent = Net.code;
    this.show("lb-lobby");
    Net.register();
    if (this.pendingJoin) {
      const c = this.pendingJoin;
      this.pendingJoin = null;
      this.join(c);
      return;
    }
    this.refresh();
    clearInterval(this.refreshTimer);
    this.refreshTimer = setInterval(() => this.isOpen && !this.$("lb-lobby").classList.contains("hidden") && this.refresh(true), 6000);
  },

  async refresh(silent) {
    const list = this.$("players");
    if (!silent) list.innerHTML = '<li class="muted">Procurando entregadores<span class="dots"></span></li>';
    try {
      const users = await Net.list();
      if (this.$("lb-lobby").classList.contains("hidden")) return;
      if (!users.length) {
        list.innerHTML =
          '<li class="muted">Ninguém online agora.<br>Mande seu código ou link para um amigo!</li>';
        return;
      }
      list.innerHTML = "";
      users.forEach((u) => {
        const li = document.createElement("li");
        li.innerHTML = `<span class="pl-name">${this.esc(u.nick)}</span><span class="pl-code">${this.esc(u.code)}</span>`;
        const b = document.createElement("button");
        b.className = "btn small pink";
        b.textContent = "DESAFIAR";
        b.onclick = () => {
          Sfx.unlock();
          Sfx.play("click");
          this.join(u.code);
        };
        li.appendChild(b);
        list.appendChild(li);
      });
    } catch (e) {
      if (!silent) list.innerHTML = '<li class="muted">Servidor da lista acordando... (pode levar ~30s)<br>Use o código enquanto isso.</li>';
    }
  },

  join(code) {
    code = String(code || "").trim().toUpperCase();
    if (code.length < 4) {
      Sfx.play("error");
      this.$("join-code").classList.add("shake");
      setTimeout(() => this.$("join-code").classList.remove("shake"), 400);
      return;
    }
    if (code === Net.code) {
      this.message("Esse é o seu próprio código :)");
      return;
    }
    clearInterval(this.refreshTimer);
    Net.invite(code);
    this.loading(`Convidando ${code}... aguardando aceitar`, true);
  },

  accept() {
    if (!Net.acceptInvite()) {
      this.message("O convite expirou.");
      return;
    }
    // anfitrião sorteia a pista
    const d = Net.drawTrack();
    Net.send(d);
    this.launch(d);
  },

  launch(d) {
    this.close();
    if (this.onStart) this.onStart({ mode: "multi", biome: d.biome, seed: d.seed, track: d.track });
  },

  copyLink() {
    const url = location.origin + location.pathname + "?sala=" + Net.code;
    const done = () => {
      const b = this.$("copy-link");
      b.textContent = "COPIADO!";
      setTimeout(() => (b.textContent = "COPIAR LINK"), 1500);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt("Copie o link:", url));
    else prompt("Copie o link:", url);
  },
};
