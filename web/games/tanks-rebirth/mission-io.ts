// Binary parser/serializer for TanksRebirth .mission files (versions 2, 3, and 4).
import { H, TIER_ORDER, W, type BlockKind, type BlockView, type TankTier } from './rules.ts';
import type { EnemySpawn, LevelData } from './levels.ts';

const BLOCK_BY_ID: BlockKind[] = ['wood', 'cork', 'hole', 'tp'];
const MAGIC = [0x54, 0x41, 0x4e, 0x4b]; // "TANK"

class Reader {
  private dv: DataView;
  private u8: Uint8Array;
  private off = 0;

  constructor(buf: ArrayBuffer) {
    this.dv = new DataView(buf);
    this.u8 = new Uint8Array(buf);
  }
  byte() { return this.u8[this.off++]; }
  bool() { return this.byte() !== 0; }
  i32() { const v = this.dv.getInt32(this.off, true); this.off += 4; return v; }
  f32() { const v = this.dv.getFloat32(this.off, true); this.off += 4; return v; }
  /** .NET BinaryReader 7-bit-encoded length-prefixed UTF-8 string. */
  str() {
    let len = 0, shift = 0;
    while (true) {
      const b = this.byte();
      len |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7;
    }
    const s = new TextDecoder().decode(this.u8.subarray(this.off, this.off + len));
    this.off += len;
    return s;
  }
}

/** Converts TanksRebirth world coordinates into 22x17 grid cell coordinates. */
function worldToCell(x: number, y: number): [number, number] {
  const c = Math.max(0, Math.min(W - 1, Math.round((x + 230) / 21.7)));
  const r = Math.max(0, Math.min(H - 1, Math.round((y + 175) / 21.7)));
  return [c, r];
}

/** Parses a TanksRebirth .mission binary buffer into Bonus Room LevelData. */
export function parseMissionFile(buf: ArrayBuffer): LevelData {
  const r = new Reader(buf);
  for (let i = 0; i < 4; i++) {
    if (r.byte() !== MAGIC[i]) throw new Error('Not a valid TanksRebirth .mission file');
  }
  const version = r.byte();
  if (version < 2 || version > 4) throw new Error(`Unsupported .mission version ${version}`);

  const name = r.str() || 'Custom Mission';
  if (version >= 4) r.bool(); // grantsLife

  const totalTanks = r.i32();
  const playerSpawns: [number, number][] = [];
  const enemySpawns: EnemySpawn[] = [];

  for (let i = 0; i < totalTanks; i++) {
    const isPlayer = r.bool();
    const wx = r.f32();
    const wy = r.f32();
    r.f32(); // rotation
    let tierId = r.byte();
    r.byte(); // pType
    r.byte(); // team
    const [c, row] = worldToCell(wx, wy);
    if (isPlayer) {
      playerSpawns.push([c + 0.5, row + 0.5]);
    } else {
      if (version === 2 && tierId > 1) tierId -= 1;
      const tier: TankTier = TIER_ORDER[Math.max(0, Math.min(TIER_ORDER.length - 1, tierId - 1))] ?? 'brown';
      enemySpawns.push({ c, r: row, tier });
    }
  }

  const totalBlocks = r.i32();
  const blocks: BlockView[] = [];
  for (let i = 0; i < totalBlocks; i++) {
    const typeId = r.byte();
    const stack = r.byte();
    const wx = r.f32();
    const wy = r.f32();
    const link = r.byte();
    const [c, row] = worldToCell(wx, wy);
    const t = BLOCK_BY_ID[typeId] ?? 'wood';
    blocks.push(t === 'tp' ? { c, r: row, t, h: 0, tp: link || 1 } : { c, r: row, t, h: Math.max(1, Math.min(3, stack)) });
  }

  return { name, blocks, playerSpawns: playerSpawns.length ? playerSpawns : [[2.5, 8.5]], enemySpawns };
}
