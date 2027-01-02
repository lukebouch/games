import type { ClientMsg } from '../protocol.ts';
import { receive, write, type Handlers } from './wire.ts';

/** As much of a WebSocket as is used. */
export type Socket = {
  readonly readyState: number;
  /** What the server took of what was offered. Empty if it doesn't compress. */
  readonly extensions: string;
  send(data: string): void;
  close(): void;
  onopen: ((e: any) => void) | null;
  onmessage: ((e: any) => void) | null;
  onclose: ((e: any) => void) | null;
};
type Events = {
  /** The first thing to say. */
  hello: () => ClientMsg;
  heard: Handlers;
  /** It closed, and not because we let go of it. */
  lost: (code: number) => void;
  /** Anything at all came, which says it is still there. Before it is handled. */
  alive?: () => void;
};
/** One connection at a time. Whatever an earlier one still has to say is ignored. */
export class Connection {
  private ws: Socket | null = null;
  /** The one before, which is still heard until this one is. */
  private was: Socket | null = null;
  private open: (small: boolean) => Socket;
  private on: Events;
  /** `small` asks the server to compress what goes over it. */
  constructor(open: (small: boolean) => Socket, on: Events) {
    this.open = open;
    this.on = on;
  }
  get ready() {
    return this.ws?.readyState === 1;
  }
  send(m: ClientMsg) {
    if (this.ready) this.ws!.send(write(m));
  }
  connect(small = false) {
    this.drop();
    const ws = this.open(small);
    ws.onopen = () => {
      if (ws === this.ws) this.send(this.on.hello());
    };
    this.use(ws);
  }
  /**
   * Opens another beside this one, which carries on. Once it is open it takes over, if it is still `wanted`. This one is
   * only let go of when the server lets them in on the other, and is gone back to if the server won't. `moved` is told
   * each time. `small` is as for the constructor.
   */
  replace(small: boolean, wanted: (ws: Socket) => boolean, moved: () => void) {
    const here = this.mark();
    const ws = this.open(small);
    ws.onclose = () => {};
    ws.onopen = () => {
      if (!here() || !this.ready || !wanted(ws)) return ws.close();
      this.was?.close();
      this.was = this.ws;
      this.use(ws, moved);
      this.send(this.on.hello());
      moved();
    };
  }
  private use(ws: Socket, moved?: () => void) {
    this.ws = ws;
    /** Whether it went back to the one before. */
    const back = () => {
      const { was } = this;
      this.was = null;
      if (was?.readyState !== 1) return false;
      this.ws = was;
      ws.close();
      moved?.();
      return true;
    };
    ws.onmessage = e => {
      const text = String(e.data);
      if (ws === this.ws) {
        if (this.was) {
          if (JSON.parse(text).t === 'error' && back()) return;
          this.was?.close();
          this.was = null;
        }
        this.on.alive?.();
      } else if (ws !== this.was) return;
      receive(text, this.on.heard);
    };
    ws.onclose = e => {
      if (ws === this.ws && !back()) this.on.lost(e.code);
    };
  }
  drop() {
    const { ws, was } = this;
    this.ws = this.was = null;
    ws?.close();
    was?.close();
  }
  /** Asks, later on, whether it is still the same connection as now. */
  mark() {
    const { ws } = this;
    return () => ws === this.ws;
  }
}
