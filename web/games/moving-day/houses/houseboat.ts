import { build, sky, mint, lilac, butter, coral, desk, bed, lounge, bath, bedside, kitchen, shelf } from './build.ts';

const { h, patch, room, across, down, stairs, line, spots } = build(2, 'goose');
patch('path', 0xd6bd97, 0, 13, 28, 13.5);
patch('path', 0xeed4a1, 21, 10, 28, 13.5);
patch('deck', 0xf6ca83, 13.15, 11.5, 14.85, 13);
h.slipway = { x: 22, y: 12 };
room('Wheelhouse', sky, 2, 1, 10, 5.5, 2.4);
room('Bunks', coral, 10, 1, 15, 5.5, 2.4);
room('Head', mint, 15, 1, 20, 5.5, 2.4);
room('Saloon', butter, 2, 5.5, 11, 11.5);
room('Aft deck', mint, 11, 5.5, 16, 11.5);
room('Galley', lilac, 16, 5.5, 20, 11.5);
across('rail', 2.4, 1, 2, 20);
for (const x of [2, 20]) {
  down('rail', 2.4, x, 1, 5.5);
  down('rail', 0, x, 5.5, 11.5);
}
down('plaster', 2.4, 10, 1, 5.5, [3.25, 1.5]);
down('plaster', 2.4, 15, 1, 5.5, [3.25, 1.1]);
stairs(7, 5.5, 8.5, 2, 20);
down('plaster', 0, 11, 5.5, 11.5, [10, 1.5]);
down('plaster', 0, 16, 5.5, 11.5, [10, 1.1]);
across('rail', 0, 11.5, 2, 20, [14, 1.7]);
line([4,3.25], [7,3.25], [8.6,3.25], [10,3.25], [11.4,3.25], [12.5,3.25], [13.6,3.25], [15,3.25], [16.4,3.25], [17.5,3.25]);
line([7,3.25], [7,5.5], [7,8.5], [7,10], [9.6,10], [11,10], [12.4,10], [14,10], [14.7,10], [16,10], [17.3,10], [18,10]);
line([4,8], [4,10], [7,10]);
line([14,10], [14,11.5], [14,13], [14,15], [16.5,15]);
line([16.5,15], [18,13.1], [22,13.1], [22,12]);
spots(desk, [4,2], [8,2], [12.5,4.6]);
spots(bed, [12.5,1.9], [4,7]);
spots(bath, [17.5,2], [17.5,4.6]);
spots(lounge, [4,4.5], [4,10.5], [9.5,7]);
spots(kitchen, [18,6.5], [18,8]);
spots(bedside, [6,2], [6,4.5], [9,4.5], [11,2], [14,2], [16,2], [19,2], [3,8.5], [5,8.5], [12,7], [15,7], [19.3,10]);
spots(shelf, [2.5,3], [11,4.5], [14,4.5], [16,4.5], [19,4.5], [2.5,10.5], [9,8.2], [10,8.2], [13,7], [14,7], [12,8], [15,8], [19.4,7.5]);
export const houseboat = h;
