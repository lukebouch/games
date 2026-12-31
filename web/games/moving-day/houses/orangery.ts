import { build, desk, bed, lounge, bath, bedside, kitchen, shelf } from './build.ts';

const { h, patch, room, across, down, stairs, line, spots } = build(3, 'cat');
const jade = 0x79ceae, melon = 0xf99b6b, lemon = 0xffdb78, ice = 0x93d7db;
patch('path', 0xf5cf98, 3.5, 12.5, 6.5, 13.5);
patch('path', 0xf5cf98, 15.5, 12.5, 18.5, 13.5);
patch('court', 0xffefc6, 8, 10, 14, 13.5);
room('Bedroom', melon, 1, 1, 8, 6, 2.4);
room('Garden room', jade, 8, 1, 14, 6, 2.4);
room('Bathroom', ice, 14, 1, 21, 6, 2.4);
room('West wing', lemon, 1, 6, 8, 12.5);
room('Sunroom', melon, 8, 6, 14, 10);
room('East wing', jade, 14, 6, 21, 12.5);

// A run of tall panes at the back, a pair of French windows onto the court.
across('brick', 2.4, 1, 1, 21, [3, 3, 'window'], [6.25, 2.6, 'window'], [11, 5, 'window'],
  [15.75, 2.6, 'window'], [19, 3, 'window']);
across('brick', 0, 10, 8, 14, [8.9, 1.25, 'window'], [11, 2.5], [13.1, 1.25, 'window']);
for (const x of [1, 21]) {
  down('brick', 2.4, x, 1, 6, [3.5, 3.8, 'window']);
  down('brick', 0, x, 6, 12.5, [9.25, 4.5, 'window']);
}
for (const x of [8, 14]) {
  down('plaster', 2.4, x, 1, 6, [3.5, 2.2]);
  down('plaster', 0, x, 6, 10, [8, 2.6]);
  down('brick', 0, x, 10, 12.5, [11.25, 1.8, 'window']);
}
across('brick', 0, 12.5, 1, 8, [2.5, 2, 'window'], [5, 2.4]);
across('brick', 0, 12.5, 14, 21, [17, 2.4], [19.5, 2, 'window']);

// Keep both stairs clear through to the pavement. Crews can split up or pass a load between wings.
stairs(5, 6, 9.2, 1, 11, 1.3);
stairs(17, 6, 9.2, 11, 21, 1.3);
line([2.5,3.5], [5,3.5], [6.6,3.5], [8,3.5], [9.4,3.5], [11,3.5], [12.6,3.5], [14,3.5], [15.4,3.5], [17,3.5], [19.5,3.5]);
for (const x of [5,17]) line([x,3.5], [x,6], [x,9.2], [x,10.8], [x,12.5], [x === 17 ? 16.5 : x,15]);
line([2.5,7.8], [2.5,10.8], [5,10.8], [7,10.8], [7,8], [8,8], [9.4,8], [11,8], [12.6,8], [14,8],
  [15,8], [15,10.8], [17,10.8], [19.5,10.8], [19.5,7.8]);
line([11,8], [11,10], [11,12], [11,15]);
line([.5,15], [5,15], [11,15], [16.5,15]);
line([.5,15], [.5,.5], [22,.5], [22,13.1], [18,13.1], [16.5,15]);

spots(bed, [2.7,2], [5.8,2], [2.7,5]);
spots(desk, [6.2,4.7], [9.3,2], [11,2], [19,5]);
spots(bath, [15.8,2], [19,2]);
spots(lounge, [3,11.5], [9.6,7], [12.4,7]);
spots(kitchen, [19.5,7], [19.5,9.1], [19,11.5]);
spots(bedside, [1.9,3.5], [4.5,5], [9.4,5], [12.5,2], [15.5,5], [17.3,2], [20.3,3.5],
  [2.5,7], [2.5,9.1], [3,8], [7,6.7], [9,9.3], [13,9.3], [15,6.7], [19,8]);
spots(shelf, [7.2,2], [9,3.5], [12.5,4.7], [11,5], [13.3,3.5], [16.3,5], [20.3,5],
  [1.6,8], [3.5,10.5], [7,9.5], [7,11.8], [11,7], [15,9.5], [15,11.8], [20.4,8]);
export const orangery = h;
