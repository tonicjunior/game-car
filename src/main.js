// ============================================================
//  Inicialização
// ============================================================

function startGame() {
  window.game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "thegame",
    backgroundColor: "#5ec6f2",
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_W,
      height: GAME_H,
    },
    input: { activePointers: 3 },
    physics: {
      default: "matter",
      matter: {
        gravity: { y: 1 },
        autoUpdate: false,
        positionIterations: 8,
        velocityIterations: 6,
        debug: false,
      },
    },
    scene: [BootScene, MenuScene, LevelsScene, GarageScene, DrawScene, GameScene],
  });
}

// girou o celular ou mudou o tamanho da janela: refaz o layout da tela atual
let resizeTimer = null;
function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!window.game || !game.scene) return;
    // com o lobby aberto a mudança costuma ser o teclado do celular
    if (Lobby.isOpen) return onResize();
    const sc = game.scene.getScenes(true)[0];
    // no meio de uma troca de tela ou do sorteio, espera a próxima
    if (!sc || sc._leaving || !sc.relayout) return onResize();
    if (!Screen.apply()) return;
    game.scale.setGameSize(GAME_W, GAME_H);
    sc.relayout();
  }, 200);
}
window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", onResize);

(function waitFonts() {
  const timeout = new Promise((r) => setTimeout(r, 3000));
  const fonts = document.fonts ? document.fonts.load('16px "Silkscreen"').catch(() => {}) : Promise.resolve();
  Promise.race([fonts, timeout]).then(() => {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startGame);
    else startGame();
  });
})();
