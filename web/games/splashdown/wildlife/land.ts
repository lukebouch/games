// The island as an animal knows it, a metre at a time: how high the ground is, how much room there is over and around
// it, what grows on it and where water stands.
// The server finds ways over it and browsers stand feet on it, from the same world, so both know the same ground. Made
// once for each world.
export * from './ground.ts';
export { around, landOf } from './survey.ts';
export { route } from './route.ts';
