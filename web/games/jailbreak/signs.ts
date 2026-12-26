import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

function drawn(width: number, height: number) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return { c, g: c.getContext('2d')! };
}
/** A checkered floor, two tiles across. */
export function tiles(a: string, b: string) {
  const { c, g } = drawn(32, 32);
  g.fillStyle = a;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = b;
  g.fillRect(0, 0, 16, 16);
  g.fillRect(16, 16, 16, 16);
  g.fillStyle = '#00000014';
  g.fillRect(0, 0, 32, 1);
  g.fillRect(0, 0, 1, 32);
  g.fillRect(0, 16, 32, 1);
  g.fillRect(16, 0, 1, 32);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = NearestFilter;
  t.colorSpace = SRGBColorSpace;
  return t;
}
/** A painted sign: white words on a colored board. */
export function sign(text: string, board: string, width = 2.4) {
  const { c, g } = drawn(512, 128);
  g.fillStyle = board;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#fff';
  g.lineWidth = 8;
  g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#fff';
  g.font = '700 58px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 480);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(width, width / 4), new MeshBasicMaterial({ map: t }));
}
