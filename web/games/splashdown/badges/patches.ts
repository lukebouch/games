// The patch for each sort of badge, sewn on to the postcard.
/** A row of squares to a line, `.` being the cloth. */
const DRAWN: Record<string, { cloth: string; ink: Record<string, string>; rows: readonly string[] }> = {
  boot: { cloth: '#6aa84f', ink: { b: '#7a4526', d: '#3f2416', c: '#f4ecd6' }, rows: ['..bbb...', '..bcb...', '..bbb...', '..bcb...', '..bbbb..', '..bbbbbb', '..dddddd', '..d.d.d.'] },
  comet: { cloth: '#8f5be8', ink: { r: '#ff5a48', y: '#ffcf3f', w: '#fff' }, rows: ['......ww', '.....wyy', '....wyyy', 'r...rrr.', '.r.r..r.', '..r....r', '.....rrr', '........'] },
  peak: { cloth: '#4aa3d8', ink: { w: '#fff', g: '#7d8794', d: '#5b6470' }, rows: ['........', '...w....', '..www...', '..wggw..', '.gggdww.', '.ggddgg.', 'ggddgggg', 'gddggggd'] },
  fish: { cloth: '#2b7fb8', ink: { o: '#ff9d42', w: '#fff', k: '#20283a' }, rows: ['........', '..ooo..o', '.ooooo.o', 'okoooooo', 'oooooooo', '.ooooo.o', '..ooo..o', 'w.w.w.w.'] },
  leaf: { cloth: '#f0c36a', ink: { r: '#d1492f', d: '#9c2f1c' }, rows: ['...r....', '.r.r.r..', '.rrrrr..', 'rrrdrrr.', '.rrdrr..', '..rdr...', '...d....', '...d....'] },
  pack: { cloth: '#e0785a', ink: { b: '#5d3620', c: '#f4ecd6', y: '#ffcf3f' }, rows: ['..cccc..', '..bbbb..', '.bbbbbb.', '.bbyybb.', '.bbbbbb.', '.byyyyb.', '.bbbbbb.', '.bbbbbb.'] },
  star: { cloth: '#20283a', ink: { y: '#ffcf3f' }, rows: ['...y....', '...yy...', 'yyyyyyy.', '.yyyyy..', '..yyyy..', '..yyyyy.', '.yy..yy.', '........'] },
  eye: { cloth: '#f4ecd6', ink: { r: '#e8463a', w: '#fff' }, rows: ['..rrrr..', '.rwwwwr.', 'rwwrrwwr', 'rwrrrrwr', 'rwrrrrwr', 'rwwrrwwr', '.rwwwwr.', '..rrrr..'] },
  wing: { cloth: '#3fbf9b', ink: { y: '#ffcf3f', r: '#ff5a48', k: '#20283a' }, rows: ['..rryy..', '.rrryyy.', 'rrrryyyy', 'k..k..k.', '.k.k.k..', '..kkk...', '...k....', '...k....'] },
};
/** Its middle at `x`, `y`, and `r` out to its edge. */
export function patch(g: CanvasRenderingContext2D, which: string, x: number, y: number, r: number) {
  const p = DRAWN[which], k = r * 1.18 / 8;
  if (!p) return;
  g.save(); g.translate(x, y); g.rotate((x * 7 + y * 3) % 5 * 0.05 - 0.1);
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = p.cloth; g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = '#2d3142'; g.stroke();
  // Stitched on.
  g.beginPath(); g.arc(0, 0, r * 0.84, 0, 7); g.lineWidth = r * 0.06; g.setLineDash([r * 0.16, r * 0.12]); g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]);
  p.rows.forEach((row, j) => [...row].forEach((c, i) => { if (p.ink[c]) { g.fillStyle = p.ink[c]; g.fillRect((i - 4) * k, (j - 4) * k, k + 0.4, k + 0.4); } }));
  g.restore();
}
