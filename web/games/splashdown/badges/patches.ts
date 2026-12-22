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
  wheel: { cloth: '#ff9d42', ink: { k: '#20283a', w: '#fff', r: '#e8463a' }, rows: ['..kkkk..', '.k.ww.k.', 'k..ww..k', 'kwwrrwwk', 'kwwrrwwk', 'k..ww..k', '.k.ww.k.', '..kkkk..'] },
  line: { cloth: '#6fc3e8', ink: { k: '#20283a', r: '#e8463a', s: '#f0c39a', b: '#2f5fb0' }, rows: ['kk......', '..kkk...', '...s.kkk', '...s....', '..rs....', '.srr....', '..rrb...', '....bb..'] },
  cannon: { cloth: '#e8463a', ink: { k: '#20283a', g: '#5b6470', y: '#ffcf3f', w: '#fff' }, rows: ['......y.', '....gy.w', '...ggg..', '..ggggg.', '.ggggg..', 'kkggg...', 'kwkk....', 'kkk.....'] },
  car: { cloth: '#cfe6f2', ink: { k: '#20283a', r: '#d1492f', w: '#fff', b: '#4aa3d8' }, rows: ['k.......', '.kkkk...', '...kkkkk', '...k....', '.rrrrrr.', '.rbrrbr.', '.rrrrrr.', '..wwww..'] },
  mask: { cloth: '#1f5f9e', ink: { y: '#ffcf3f', b: '#9fe0f0', w: '#fff' }, rows: ['......y.', '......y.', 'yyyyy.y.', 'ybbby.y.', 'ybwby.y.', 'yy.yyyy.', '........', 'w..w...w'] },
  chest: { cloth: '#7a5fc0', ink: { b: '#8a5228', d: '#5d3620', y: '#ffcf3f' }, rows: ['........', '..y.y...', '.dbbbbd.', 'dbbbbbbd', 'dyyyyyyd', 'dbbyybbd', 'dbbyybbd', 'dddddddd'] },
  duck: { cloth: '#49b8c8', ink: { y: '#ffcf3f', o: '#ff7a2f', k: '#20283a', w: '#fff' }, rows: ['..yyy...', '.yyky...', 'ooyyy...', '..yy...y', '.yyyyyyy', '.yyyyyy.', '..yyyy..', 'ww.ww.ww'] },
  hook: { cloth: '#3f8f7a', ink: { w: '#f4ecd6', o: '#ff9d42', k: '#20283a', b: '#8a5228' }, rows: ['bb......', '..bb....', '....bbw.', '......w.', '.oo...w.', 'okooo.w.', 'oooooow.', '.oo..o..'] },
  paw: { cloth: '#c9854a', ink: { d: '#4a2c1a' }, rows: ['........', '..d..d..', 'd.d..d.d', 'd......d', '..dddd..', '.dddddd.', '.dddddd.', '..d..d..'] },
  heart: { cloth: '#f7b6c2', ink: { r: '#d9384a', w: '#fff' }, rows: ['........', '.rr..rr.', 'rwrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..', '...rr...', '........'] },
  berry: { cloth: '#cfe3a1', ink: { g: '#3f8f3a', r: '#b0305c', w: '#fff' }, rows: ['...gg...', '..gggg..', '...g....', '.rr..rr.', 'rwrrrwrr', 'rrrrrrrr', '.rr..rr.', '........'] },
  train: { cloth: '#8ac06a', ink: { w: '#fff', k: '#20283a', r: '#d1492f', b: '#9fe0f0', y: '#ffcf3f' }, rows: ['ww......', '.ww.....', '.k..rrrr', '.k..rbbr', 'kkkkrbbr', 'kkkkrrrr', 'rrrrrrrr', '.yy..yy.'] },
  shoe: { cloth: '#b9d8e8', ink: { s: '#5b6470', w: '#fff', y: '#ffcf3f' }, rows: ['.ss..ss.', '.sw..ws.', 'ss....ss', 'sw....ws', 'ss....ss', '.sw..ws.', '.ssssss.', '..ssss..'] },
  balloon: { cloth: '#9fd4ea', ink: { r: '#e2413a', y: '#ffc93c', k: '#5f3b22', b: '#b98548' }, rows: ['..ryyr..', '.rryyrr.', '.rryyrr.', '.rryyrr.', '..ryyr..', '...kk...', '..k..k..', '..bbbb..'] },
  note: { cloth: '#f2a65a', ink: { k: '#20283a', w: '#fff' }, rows: ['...kkkk.', '...kkkk.', '...k..k.', '...k..k.', '...k..k.', '.kkk.kkk', '.kwk.kwk', '.kkk.kkk'] },
  spade: { cloth: '#ecd6a0', ink: { b: '#8a5228', s: '#5f7484', r: '#d0382c' }, rows: ['.bbb....', '..b.....', '..b.r..r', '..b..rr.', '.sss.rr.', '.sssr..r', '.sss....', '..s.....'] },
  bone: { cloth: '#e39a5b', ink: { w: '#fff8ea', s: '#8f5f36' }, rows: ['........', '.ww..ww.', '.wwwwww.', '..wwww..', '..wwww..', '.wwwwww.', '.ww..ww.', '........'] },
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
