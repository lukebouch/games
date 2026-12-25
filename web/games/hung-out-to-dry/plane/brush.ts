/** Paints on a picture. */
export class Brush {
  readonly g: CanvasRenderingContext2D;
  constructor(g: CanvasRenderingContext2D) {
    this.g = g;
  }
  rect(x: number, y: number, wide: number, high: number, color: string) {
    this.g.fillStyle = color;
    this.g.fillRect(x, y, wide, high);
  }
  shape(color: string, ...corners: number[][]) {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    corners.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  }
  disc(x: number, y: number, r: number, color: string) {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  /** One with five points. */
  star(x: number, y: number, r: number, inner: number, color: string) {
    const { g } = this;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const turn = (i * Math.PI) / 5;
      const out = i % 2 ? inner : r;
      g.lineTo(x + Math.sin(turn) * out, y - Math.cos(turn) * out);
    }
    g.fill();
  }
  /** With its middle there, turned, and so many times as wide: less than 0 is seen from behind. */
  number(n: number, x: number, y: number, tall: number, color: string, turn = 0, wide = 1) {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(wide, 1);
    g.font = `800 ${tall * 1.4}px "Bricolage Grotesque", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = color;
    g.fillText(String(n), 0, tall / 2);
    g.restore();
  }
  /** Nothing that `paint` does goes over the edge of this. */
  within(x: number, y: number, wide: number, high: number, paint: () => void) {
    const { g } = this;
    g.save();
    g.beginPath();
    g.rect(x, y, wide, high);
    g.clip();
    paint();
    g.restore();
  }
}
