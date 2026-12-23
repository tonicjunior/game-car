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
    scene: [BootScene, MenuScene, LevelsScene, GarageScene, GameScene],
  });
}

(function waitFonts() {
  const timeout = new Promise((r) => setTimeout(r, 3000));
  const fonts = document.fonts ? document.fonts.load('16px "Silkscreen"').catch(() => {}) : Promise.resolve();
  Promise.race([fonts, timeout]).then(() => {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startGame);
    else startGame();
  });
})();
