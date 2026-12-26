import { BufferAttribute, CanvasTexture, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, type BufferGeometry } from 'three';
import { seeded } from '../../kit/math.ts';

export type Stock = 'paper' | 'mat' | 'grass' | 'water' | 'road' | 'edge' | 'tape';
export function stock(kind: Stock, dynamic = false) {
  const c = document.createElement('canvas'), n = c.width = c.height = 256;
  const g = c.getContext('2d')!, random = seeded(1977);
  g.fillStyle = kind === 'mat' ? '#18685e' : '#fcfbf9';
  g.fillRect(0, 0, n, n);
  if (kind === 'mat') {
    for (let i = 0; i < n; i += 16) {
      g.fillStyle = i % 64 ? '#aeefd725' : '#c3f2d65f';
      g.fillRect(i, 0, 1.5, n); g.fillRect(0, i, n, 1.5);
    }
  } else if (kind === 'edge') {
    g.strokeStyle = '#87491c'; g.lineWidth = 6;
    for (let j = 0; j < 4; j++) {
      g.beginPath();
      for (let i = 0; i <= n; i++) g.lineTo(i, 32 + j * 64 + 25 * Math.sin(i * Math.PI / 16));
      g.stroke();
    }
  } else if (kind === 'water') {
    for (let i = 0; i < 180; i++) {
      const x = random() * n, y = random() * n;
      g.fillStyle = i % 3 ? '#357bc331' : '#0b64ae18';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + random() * 90, y - 7); g.lineTo(x + 15, y + 8); g.fill();
    }
  } else if (kind === 'road') {
    g.fillStyle = '#ededef'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 350; i++) {
      const x = random() * n, y = random() * n;
      g.strokeStyle = i % 2 ? '#35395119' : '#ffffffac';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + random() * 7, y + random() * 3 - 1.5); g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const x = random() * n, y = random() * n;
      g.strokeStyle = '#4749600e'; g.lineWidth = 1.6;
      for (let j = 0; j < 4; j++) {
        g.beginPath(); g.moveTo(x + j, y + j); g.lineTo(x + 21 * random(), y + j - 4); g.stroke();
      }
    }
  } else if (kind === 'grass' || kind === 'tape') {
    for (let i = 0; i < n; i += 2) {
      g.strokeStyle = 'rgba(32,68,28,' + random() * .22 + ')';
      g.beginPath();
      for (let j = 0; j <= n; j += 4) g.lineTo(i + random() * 2 + 2 * Math.sin(j * .12), j);
      g.stroke();
    }
  }
  const pixels = g.getImageData(0, 0, n, n);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = (random() - .56) * (kind === 'road' ? 12 : 39);
    for (let j = 0; j < 3; j++) pixels.data[i + j] += v;
  }
  g.putImageData(pixels, 0, 0);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace; map.wrapS = map.wrapT = RepeatWrapping;
  return new MeshLambertMaterial({ map, vertexColors: !dynamic });
}

// Build stores six vertices per face. Align corrugations with the long cut, grain with the sheet.
export function grain(geo: BufferGeometry, kind: Stock) {
  const p = geo.getAttribute('position'), normal = geo.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  const scale = kind === 'mat' ? 4 : kind === 'edge' ? .8 : kind === 'water' ? 3 : 5;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const side = Math.abs(normal.getX(i)) > .5, top = Math.abs(normal.getY(i)) > .5;
    uv[2 * i] = (side ? z : x) / scale;
    uv[2 * i + 1] = (top ? z : y) / scale;
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  return geo;
}
