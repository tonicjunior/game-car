class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }
  create() {
    Art.generate(this);
    const words = [
      ["CARGA", [0xffffff, 0xc9f0ff, 0x8fd3f5]],
      ["FRÁGIL", [0xffe3ea, 0xffa9c0, 0xf0798f]],
    ];
    const logo = words.map(([w, cols], wi) =>
      [...w].map((ch, i) => {
        const key = `logo_${wi}_${i}`;
        const m = Art.logoWord(this, key, ch, cols, 16);
        return { key, w: m.w, h: m.h };
      })
    );
    this.registry.set("logo", logo);
    const b = document.getElementById("boot");
    if (b) b.remove();
    const q = new URLSearchParams(location.search);
    const sala = q.get("sala") || (location.hash.length > 3 ? location.hash.slice(1) : null);
    if (q.has("single")) this.scene.start("Levels");
    else this.scene.start("Menu", { join: sala });
  }
}
