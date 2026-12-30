// In the order the host chooses from. Distances are metres east and south of Splashdown Island.
export const ISLAND = 0;
export const CINDER = 1;
export const PARROT = 2;
export const MAPS = [
  { file: 'island', name: 'Splashdown Island', x: 0, z: 0 },
  { file: 'cinder', name: 'Cinder Peak', x: -600, z: 640 },
  { file: 'parrot', name: 'Parrot Keys', x: 610, z: 640 },
] as const;
