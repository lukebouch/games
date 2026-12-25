// Tileable value noise for the grain of surfaces, the same every time.
import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat } from 'three/webgpu';

/** Its texels each way, each a cell of the noise. */
export const NOISE = 128;

function cellHash(x: number, y: number) {
  let ax = (x * 0.1031) % 1;
  if (ax < 0) ax += 1;
  let ay = (y * 0.103) % 1;
  if (ay < 0) ay += 1;
  let az = (x * 0.0973) % 1;
  if (az < 0) az += 1;
  const d = ax * (ay + 33.33) + ay * (az + 33.33) + az * (ax + 33.33);
  ax += d;
  ay += d;
  az += d;
  const v = ((ax + ay) * az) % 1;
  return v < 0 ? v + 1 : v;
}

/** Each reader keeps its own. */
export function grainTexture() {
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++) {
    for (let x = 0; x < NOISE; x++) {
      const i = (y * NOISE + x) * 4;
      data[i] = Math.round(cellHash(x, y) * 255);
      data[i + 3] = 255;
    }
  }
  const noise = new DataTexture(data, NOISE, NOISE, RGBAFormat);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.needsUpdate = true;
  return noise;
}
