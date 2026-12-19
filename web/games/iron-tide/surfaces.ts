import * as T from 'three';

// One repeating sheet per surface. The same relief drives colour and fine bump detail.
export function surface(kind: 'paint' | 'timber' | 'rock') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d')!;
  let seed = 127;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#e3e3e3';
  g.fillRect(0, 0, 512, 512);
  if (kind === 'timber') {
    for (let x = 0; x < 512; x += 16) {
      for (let y = -256 + ((x * 5) % 256); y < 512; y += 256) {
        g.fillStyle = `hsl(34 29% ${53 + rand() * 18}%)`;
        g.fillRect(x, y, 16, 256);
        g.strokeStyle = '#503d30';
        g.strokeRect(x, y, 16, 256);
        for (let i = 0; i < 35; i++) {
          g.fillStyle = '#52361728';
          g.fillRect(x + rand() * 16, y + rand() * 200, 0.6, rand() * 56);
        }
      }
    }
  } else if (kind === 'paint') {
    for (let y = 0; y < 512; y += 128) {
      for (let x = -(y % 256); x < 512; x += 256) {
        g.fillStyle = `hsl(205 4% ${83 + rand() * 13}%)`;
        g.fillRect(x, y, 256, 128);
        g.strokeStyle = '#747676';
        g.strokeRect(x, y, 256, 128);
        for (let i = 0; i < 256; i += 12) {
          g.fillStyle = '#85898b';
          g.fillRect(x + i, y + 4, 2, 2);
        }
      }
    }
    for (let i = 0; i < 90; i++) {
      const x = rand() * 512,
        y = Math.floor(rand() * 4) * 128;
      const stain = g.createLinearGradient(x, y, x, y + 90);
      stain.addColorStop(0, '#9b4b20aa');
      stain.addColorStop(1, '#ad603000');
      g.fillStyle = stain;
      g.fillRect(x, y, 1 + rand() * 5, 90);
    }
  }
  // Periodic multi-scale grain, with longer horizontal strata in the cliffs.
  const image = g.getImageData(0, 0, 512, 512);
  for (let size = 64; size >= 1; size /= 2) {
    const width = 512 / size,
      height = kind === 'rock' && size > 2 ? width * 4 : width;
    const noise = Float32Array.from({ length: width * height }, () => (rand() - 0.5) * (kind === 'rock' ? 86 : 17));
    for (let y = 0; y < 512; y++) {
      const v = (y * height) / 512,
        row = Math.floor(v),
        f = v - row;
      for (let x = 0; x < 512; x++) {
        const u = x / size,
          col = Math.floor(u),
          t = u - col;
        const sample = (j: number) => noise[j * width + col] * (1 - t) + noise[j * width + ((col + 1) % width)] * t;
        const value = sample(row) * (1 - f) + sample((row + 1) % height) * f;
        for (let c = 0; c < 3; c++) image.data[(y * 512 + x) * 4 + c] += value;
      }
    }
  }
  g.putImageData(image, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
