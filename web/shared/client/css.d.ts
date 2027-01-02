/// <reference types="vite/types/importMeta.d.ts" />
declare module '*.css';
declare module '*.svg' {
  const text: string;
  export default text;
}
declare module '*.html?raw' {
  const text: string;
  export default text;
}
interface ImportMeta {
  glob<T>(files: string, how: { eager: true; import: string; query: string }): Record<string, T>;
}
declare module '*?info' {
  const info: import('../protocol.ts').GameInfo;
  export default info;
}
