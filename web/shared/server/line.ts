import type { WebSocket } from 'ws';

/** As much of a browser's connection as its room needs. */
export type Socket = Pick<WebSocket, 'OPEN' | 'readyState' | 'bufferedAmount'>;

type Ports = {
  send: (text: string) => void;
  /** Without a code it is cut off. */
  close: (code?: number, reason?: string) => void;
  /** Bytes still on their way out to the browser. */
  queued: () => number;
};

/** A browser's connection from its room's side. The WebSocket itself may be on another thread. */
export class Line implements Socket {
  readonly OPEN = 1;
  readyState: Socket['readyState'] = 1;
  private ports: Ports;
  constructor(ports: Ports) {
    this.ports = ports;
  }
  get bufferedAmount() {
    return this.ports.queued();
  }
  send(text: string) {
    if (this.readyState === this.OPEN) this.ports.send(text);
  }
  close(code?: number, reason?: string) {
    if (this.readyState !== this.OPEN) return;
    this.over();
    this.ports.close(code, reason);
  }
  terminate() {
    this.close();
  }
  /** Nothing goes out on it from here on. */
  over() {
    this.readyState = 3;
  }
}
