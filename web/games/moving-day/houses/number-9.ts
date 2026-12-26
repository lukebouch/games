import { build, sky, mint, lilac, butter, coral, desk, bed, lounge, bath, bedside, kitchen, shelf } from './build.ts';

const { h, patch, room, across, down, stairs, line, spots } = build(0, 'cat');
patch('path', 0xead2a0, 9.7, 12, 12.3, 13.5);
room('Study', lilac, 1, 1, 8, 6, 2.4);
room('Bathroom', sky, 8, 1, 14, 6, 2.4);
room('Bedroom', coral, 14, 1, 21, 6, 2.4);
room('Living room', coral, 1, 6, 8, 12.5);
room('Hall', butter, 8, 6, 14, 12.5);
room('Kitchen', mint, 14, 6, 21, 12.5);
across('brick', 2.4, 1, 1, 21, [4, 2, 'window'], [11, 1.6, 'window'], [18, 2, 'window']);
for (const x of [1, 21]) {
  down('brick', 2.4, x, 1, 6, [3.5, 2.5, 'window']);
  down('brick', 0, x, 6, 12.5, [9, 2, 'window']);
}
for (const x of [8, 14]) {
  down('plaster', 2.4, x, 1, 6, [3.5, x === 14 ? 1.5 : 1.1]);
  down('plaster', 0, x, 6, 12.5, [10.8, 1.1]);
}
stairs(11, 6, 9.2, 1, 21);
across('brick', 0, 12.5, 1, 21, [5, 2, 'window'], [11, 1.6], [16.5, 2.4, 'window']);
for (const y of [3.5, 10.8]) line([4.5,y], [6.6,y], [8,y], [9.4,y], [11,y], [12.6,y], [14,y], [15.4,y], [17.5,y]);
line([11,3.5], [11,6], [11,9.2], [11,10.8], [11,12.5], [11,15], [16.5,15]);
line([11,15], [.5,15], [.5,.5], [22,.5], [22,13.1], [18,13.1], [16.5,15]);
spots(desk, [3,2], [6,5], [16,2]);
spots(bath, [9.6,2], [12.5,2]);
spots(bed, [18.8,2], [16,5]);
spots(lounge, [3,5], [3,7.2], [6,9], [3,11.5]);
spots(kitchen, [16,7], [19,7], [19,11.5]);
spots(bedside, [6,2], [2,3.5], [9,5], [13,5], [19,5], [2,9], [6,7], [15,9], [20,9], [9,7], [13,7]);
spots(shelf, [7,2], [10.9,2], [20.4,2], [20.4,5], [4.5,7], [6,11.5], [9,9], [13,9], [17.5,9], [20.3,7], [15,12]);
export const number9 = h;
