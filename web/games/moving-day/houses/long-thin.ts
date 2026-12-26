import { build, sky, mint, lilac, butter, coral, bed, desk, lounge, bath, bedside, kitchen, shelf } from './build.ts';

const { h, patch, room, across, down, stairs, line, spots } = build(1, 'dog');
patch('path', 0xe0c59d, 1, 0, 20, 2);
patch('path', 0xe0c59d, 3, 13, 7, 14.2);
room('Nursery', sky, 2, 2, 7.5, 5.6, 2.4);
room('Music room', lilac, 7.5, 2, 13, 5.6, 2.4);
room('Bathroom', mint, 13, 2, 18.5, 5.6, 2.4);
room('Gallery', butter, 2, 5.6, 18.5, 8.3, 2.4);
room('Porch', mint, 2, 8.3, 7.5, 13.7);
room('Parlour', coral, 7.5, 8.3, 13, 13.7);
room('Kitchen', sky, 13, 8.3, 18.5, 13.7);
across('brick', 2.4, 2, 2, 18.5, [5, 2, 'window'], [10.25, 2, 'window'], [15.75, 2, 'window']);
for (const x of [2, 18.5]) {
  down('brick', 2.4, x, 2, 8.3, [4, 1.8, 'window']);
  down('brick', 0, x, 8.3, 13.7, [11, 2, 'window']);
}
for (const x of [7.5, 13]) {
  down('plaster', 2.4, x, 2, 5.6);
  down('plaster', 0, x, 8.3, 13.7, [12.45, 1.1]);
  // Short returns leave a turning bay outside each door.
  across('plaster', 2.4, 6.9, x - 1, x + 1);
  for (const side of [x - 1, x + 1]) down('plaster', 2.4, side, 5.6, 6.9);
}
across('plaster', 2.4, 5.6, 2, 18.5, [5, 1.5], [10.25, 1.1], [15.75, 1.1]);
stairs(5, 8.3, 11.3, 2, 18.5);
across('brick', 0, 13.7, 2, 18.5, [5, 1.6], [10.25, 2.3, 'window'], [15.75, 2.3, 'window']);
for (const x of [5, 10.25, 15.75]) line([x,3.8], [x,5.6], [x,6.95], [x,7.6]);
line([5,7.6], [10.25,7.6], [15.75,7.6]);
line([5,7.6], [5,8.3], [5,11.3], [5,12.45], [5,13.7], [5,15], [16.5,15]);
line([3,10], [3,12.45], [5,12.45]);
line([6.8,10], [6.8,12.45], [6.2,12.45]);
line([5,12.45], [6.2,12.45], [7.5,12.45], [8.8,12.45], [10.25,12.45], [11.7,12.45], [13,12.45], [14.3,12.45], [15.75,12.45]);
for (const x of [10.25, 15.75]) line([x,10.4], [x,12.45]);
line([5,15], [1,15], [1,1], [19.3,1], [19.3,13]);
spots(bed, [3.6,2.9]);
spots(desk, [9,2.9], [11.7,2.9]);
spots(bath, [14.5,2.9], [17.1,2.9]);
spots(['mirror','tv','wardrobe'], [9,3.72], [11.7,3.72], [14.5,3.72], [17.1,3.72]);
spots(lounge, [9.1,9.3], [11.7,9.3]);
spots(kitchen, [14.5,9.3], [17.1,9.3]);
spots(bedside, [6.5,3], [3,4.6], [8.3,4.7], [12.2,4.7], [13.8,4.7], [17.6,4.7], [3,9.3], [6.8,9.3], [8.4,11], [12,11], [14,11], [17.5,11]);
spots(shelf, [6.4,4.6], [4,4.6], [9.2,4.3], [11.3,4.3], [14.7,4.3], [16.7,4.3], [3,6.4], [17.5,6.4], [3,10.5], [3,12.6], [6.8,10.6], [9.3,11], [11,11], [15,11], [16.6,11]);
export const longThin = h;
