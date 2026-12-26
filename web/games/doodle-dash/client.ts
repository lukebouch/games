import './style.css';
import art from './art.svg';
import * as G from './rules.ts';
import * as S from './sounds.ts';
import { tutorial } from './tutorial.ts';
import { CanvasSync, clearCanvas, drawStrokeSegment, floodFill } from './canvas.ts';
import { COLORS } from '../../shared/protocol.ts';
import * as A from '../../shared/client/audio.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { mmss } from '../../kit/format.ts';
import { ranked } from '../../kit/match/standings.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el } from '../../kit/ui/dom.ts';

type Tool = 'brush' | 'eraser' | 'fill';

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  const { stage, signal } = ctx;

  // Build DOM layout
  const roundEl = el('span', 'dd-round', 'Round 1 / 3');
  const wordLabelEl = el('span', 'dd-word-label');
  const wordTextEl = el('div', 'dd-word-text');
  const wordBoxEl = el('div', 'dd-word-box', wordLabelEl, wordTextEl);

  const likeBtn = el('button', 'dd-react-btn', '👍');
  likeBtn.type = 'button';
  likeBtn.title = 'Like this drawing';
  const dislikeBtn = el('button', 'dd-react-btn', '👎');
  dislikeBtn.type = 'button';
  dislikeBtn.title = 'Dislike this drawing';
  const statusEl = el('span', 'dd-status');
  const topRightEl = el('div', 'dd-top-right', likeBtn, dislikeBtn, statusEl);
  const topEl = el('div', 'dd-top', roundEl, wordBoxEl, topRightEl);

  const cv = el('canvas', 'dd-canvas');
  cv.width = G.CANVAS_W;
  cv.height = G.CANVAS_H;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  clearCanvas(g);

  const chooseTitle = el('h3', 'dd-overlay-title');
  const chooseBtns = el('div', 'dd-choices');
  const chooseOverlay = el('div', 'dd-overlay dd-choose', chooseTitle, chooseBtns);
  chooseOverlay.hidden = true;

  const revealTitle = el('h3', 'dd-overlay-title');
  const revealWord = el('div', 'dd-reveal-word');
  const revealList = el('ul', 'dd-score-list');
  const revealOverlay = el('div', 'dd-overlay dd-reveal', revealTitle, revealWord, revealList);
  revealOverlay.hidden = true;

  const podiumTitle = el('h3', 'dd-overlay-title', 'Final Scores');
  const podiumList = el('ol', 'dd-score-list dd-podium-list');
  const podiumOverlay = el('div', 'dd-overlay dd-podium', podiumTitle, podiumList);
  podiumOverlay.hidden = true;

  const canvasBox = el('div', 'dd-canvas-box', cv, chooseOverlay, revealOverlay, podiumOverlay);

  // Drawing toolbar (shown only to active drawer in 'play')
  const previewDot = el('span', 'dd-preview-dot');
  const previewBox = el('div', 'dd-preview', previewDot);
  previewBox.title = 'Active color & size';
  const swatches: HTMLButtonElement[] = [];
  const paletteEl = el('div', 'dd-palette');
  G.PALETTE.forEach((hex, idx) => {
    const b = el('button', 'dd-swatch');
    b.type = 'button';
    b.title = hex;
    b.ariaLabel = `Color ${idx + 1}`;
    b.style.background = hex;
    b.addEventListener('click', () => {
      activeColor = idx;
      if (activeTool === 'eraser') activeTool = 'brush';
      updateToolbar();
    }, { signal });
    swatches.push(b);
    paletteEl.append(b);
  });

  const sizeBtns: HTMLButtonElement[] = [];
  const sizesEl = el('div', 'dd-sizes');
  G.WIDTHS.forEach((w, idx) => {
    const dot = el('span', 'dd-size-dot');
    const d = Math.max(6, Math.round(w * 0.72));
    dot.style.width = `${d}px`;
    dot.style.height = `${d}px`;
    const b = el('button', 'dd-tool-btn dd-size-btn', dot);
    b.type = 'button';
    b.title = `Size ${idx + 1} (${idx + 1})`;
    b.ariaLabel = `Brush size ${idx + 1}`;
    b.addEventListener('click', () => { activeWidth = idx; updateToolbar(); }, { signal });
    sizeBtns.push(b);
    sizesEl.append(b);
  });

  const makeToolBtn = (label: string, title: string, cls = 'dd-tool-btn') => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.title = title;
    return b;
  };
  const brushBtn = makeToolBtn('✏️', 'Brush (B)');
  const eraserBtn = makeToolBtn('🧽', 'Eraser (E)');
  const fillBtn = makeToolBtn('🪣', 'Fill bucket (G)');
  const undoBtn = makeToolBtn('↩️', 'Undo (Z)');
  const clearBtn = makeToolBtn('🗑️', 'Clear canvas (C)', 'dd-tool-btn dd-danger');

  const sfx = (sound: (k: A.Kit) => void) => A.effect(sound, lastView?.clock ?? 0);

  brushBtn.addEventListener('click', () => { activeTool = 'brush'; updateToolbar(); }, { signal });
  eraserBtn.addEventListener('click', () => { activeTool = 'eraser'; updateToolbar(); }, { signal });
  fillBtn.addEventListener('click', () => { activeTool = 'fill'; updateToolbar(); }, { signal });
  undoBtn.addEventListener('click', () => { if (canDraw()) { ctx.send({ a: 'undo' }); sfx(S.click); } }, { signal });
  clearBtn.addEventListener('click', () => { if (canDraw()) { ctx.send({ a: 'clear' }); sfx(S.click); } }, { signal });

  const actionsEl = el('div', 'dd-actions', brushBtn, eraserBtn, fillBtn, undoBtn, clearBtn);
  const toolsEl = el('div', 'dd-tools', previewBox, paletteEl, sizesEl, actionsEl);
  toolsEl.hidden = true;
  const boardEl = el('div', 'dd-board', canvasBox, toolsEl);

  // Chat / Guess panel
  const logEl = el('div', 'dd-log');
  logEl.setAttribute('role', 'log');
  logEl.setAttribute('aria-live', 'polite');
  const guessInput = el('input', 'dd-input');
  guessInput.type = 'text';
  guessInput.maxLength = 80;
  guessInput.placeholder = 'Type your guess here...';
  guessInput.autocomplete = 'off';
  guessInput.spellcheck = false;
  const sendBtn = el('button', 'dd-send', 'Send');
  sendBtn.type = 'submit';
  const formEl = el('form', 'dd-form', guessInput, sendBtn);
  if (ctx.spectating) formEl.hidden = true;
  const chatEl = el('div', 'dd-chat', logEl, formEl);

  const bodyEl = el('div', 'dd-body', boardEl, chatEl);
  const wrapEl = el('div', 'dd-wrap', topEl, bodyEl);
  stage.append(wrapEl);

  // Local drawing state
  let activeColor = 11; // black
  let activeWidth = 1; // 10px
  let activeTool: Tool = 'brush';
  let drawingNow = false;
  let strokeId = 0;
  let pendingPts: number[] = [];
  let lastPt: [number, number] | null = null;
  let lastFlush = 0;
  const sync = new CanvasSync();

  // Last known view
  let lastView: G.View | null = null;
  let lastChatId = 0;
  let lastCloseCount = 0;
  let lastChoiceKey = '';
  let lastTickSec = -1;
  let lastPhase: G.Phase | '' = '';

  const canDraw = () => !ctx.spectating && !!lastView && lastView.phase === 'play' && lastView.drawer === ctx.myId;

  function updateToolbar() {
    const color = activeTool === 'eraser' ? G.PALETTE[0] : G.PALETTE[activeColor];
    previewBox.style.background = color;
    const d = Math.max(6, Math.round(G.WIDTHS[activeWidth] * 0.65));
    previewDot.style.width = `${d}px`;
    previewDot.style.height = `${d}px`;
    previewDot.style.background = color === '#ffffff' ? '#222222' : '#ffffff';

    swatches.forEach((b, i) => b.classList.toggle('active', activeTool !== 'eraser' && i === activeColor));
    sizeBtns.forEach((b, i) => b.classList.toggle('active', i === activeWidth));
    brushBtn.classList.toggle('active', activeTool === 'brush');
    eraserBtn.classList.toggle('active', activeTool === 'eraser');
    fillBtn.classList.toggle('active', activeTool === 'fill');
    cv.style.cursor = canDraw() ? (activeTool === 'fill' ? 'cell' : 'crosshair') : 'default';
  }
  updateToolbar();

  function canvasPoint(e: PointerEvent): [number, number] {
    const r = cv.getBoundingClientRect();
    const x = Math.max(0, Math.min(G.CANVAS_W - 1, Math.round(((e.clientX - r.left) / Math.max(1, r.width)) * G.CANVAS_W)));
    const y = Math.max(0, Math.min(G.CANVAS_H - 1, Math.round(((e.clientY - r.top) / Math.max(1, r.height)) * G.CANVAS_H)));
    return [x, y];
  }

  function flushStroke(force = false) {
    if (!pendingPts.length) return;
    const now = performance.now();
    if (!force && now - lastFlush < 32 && pendingPts.length < 24) return;
    const colorIdx = activeTool === 'eraser' ? 0 : activeColor;
    while (pendingPts.length > 0) {
      const chunk = pendingPts.splice(0, 60);
      ctx.send({ a: 'draw', id: strokeId, c: colorIdx, w: activeWidth, p: chunk });
    }
    lastFlush = now;
  }

  cv.addEventListener('pointerdown', e => {
    if (!canDraw() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const [x, y] = canvasPoint(e);
    const colorIdx = activeTool === 'eraser' ? 0 : activeColor;

    if (activeTool === 'fill') {
      floodFill(g, x, y, colorIdx);
      sync.markLocal();
      ctx.send({ a: 'fill', c: colorIdx, x, y });
      sfx(S.click);
      return;
    }

    cv.setPointerCapture(e.pointerId);
    drawingNow = true;
    strokeId++;
    lastPt = [x, y];
    pendingPts = [x, y];
    drawStrokeSegment(g, colorIdx, activeWidth, [x, y]);
    sync.markLocal();
    flushStroke(true);
  }, { signal });

  cv.addEventListener('pointermove', e => {
    if (!drawingNow || !canDraw()) return;
    e.preventDefault();
    const [x, y] = canvasPoint(e);
    if (lastPt && Math.hypot(x - lastPt[0], y - lastPt[1]) < 2.5) return;
    const colorIdx = activeTool === 'eraser' ? 0 : activeColor;
    const seg = lastPt ? [lastPt[0], lastPt[1], x, y] : [x, y];
    drawStrokeSegment(g, colorIdx, activeWidth, seg);
    sync.markLocal();
    pendingPts.push(x, y);
    lastPt = [x, y];
    flushStroke(false);
  }, { signal });

  const endStroke = () => {
    if (!drawingNow) return;
    drawingNow = false;
    lastPt = null;
    flushStroke(true);
  };
  cv.addEventListener('pointerup', endStroke, { signal });
  cv.addEventListener('pointercancel', endStroke, { signal });

  // Guess / Chat form
  formEl.addEventListener('submit', e => {
    e.preventDefault();
    if (ctx.spectating) return;
    const text = guessInput.value.trim();
    if (!text) return;
    ctx.send({ a: 'guess', text });
    guessInput.value = '';
  }, { signal });

  // Like / Dislike reactions
  likeBtn.addEventListener('click', () => { if (!ctx.spectating) ctx.send({ a: 'react', up: true }); }, { signal });
  dislikeBtn.addEventListener('click', () => { if (!ctx.spectating) ctx.send({ a: 'react', up: false }); }, { signal });

  // Keyboard shortcuts for drawer (when not focused in input)
  addEventListener('keydown', e => {
    if (document.activeElement === guessInput || !canDraw()) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      ctx.send({ a: 'undo' });
      sfx(S.click);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'b') { activeTool = 'brush'; updateToolbar(); }
    else if (k === 'e') { activeTool = 'eraser'; updateToolbar(); }
    else if (k === 'g' || k === 'f') { activeTool = 'fill'; updateToolbar(); }
    else if (k === 'z') { ctx.send({ a: 'undo' }); sfx(S.click); }
    else if (k === 'c') { ctx.send({ a: 'clear' }); sfx(S.click); }
    else if (k >= '1' && k <= '4') { activeWidth = Number(k) - 1; updateToolbar(); }
  }, { signal });

  function nameOf(id: number): string {
    if (isRobot(id)) return robotName(G.NAMES, id);
    return ctx.players().find(p => p.id === id)?.name ?? 'Someone';
  }

  function appendLogLine(node: HTMLElement) {
    const nearBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 48;
    logEl.append(node);
    while (logEl.childElementCount > 100) logEl.firstElementChild?.remove();
    if (nearBottom) logEl.scrollTop = logEl.scrollHeight;
  }

  function renderMask(v: G.View, own: G.Own) {
    const isDrawer = !ctx.spectating && v.drawer === ctx.myId;
    wordTextEl.replaceChildren();

    if (v.phase === 'choose') {
      wordLabelEl.textContent = isDrawer ? 'YOUR TURN' : 'WAITING';
      wordTextEl.textContent = isDrawer ? 'Pick a word to draw!' : `${v.drawerName} is choosing...`;
      return;
    }
    if (v.phase === 'over') {
      wordLabelEl.textContent = 'GAME OVER';
      wordTextEl.textContent = 'Match Complete';
      return;
    }
    if (v.phase === 'reveal') {
      wordLabelEl.textContent = 'THE WORD WAS';
      wordTextEl.textContent = v.mask.toUpperCase();
      return;
    }

    // Play phase
    if (isDrawer && own.word) {
      wordLabelEl.textContent = 'DRAW THIS';
      wordTextEl.textContent = own.word.toUpperCase();
      return;
    }

    wordLabelEl.textContent = 'GUESS THIS';
    const parts = v.mask.split(' ');
    parts.forEach((part, pIdx) => {
      if (pIdx > 0) wordTextEl.append(el('span', 'dd-word-gap'));
      const group = el('span', 'dd-word-part');
      for (const ch of part) {
        group.append(el('span', ch === '_' ? 'dd-char dd-blank' : 'dd-char', ch));
      }
      const len = v.lengths[pIdx];
      if (len) group.append(el('sup', 'dd-len', String(len)));
      wordTextEl.append(group);
    });
  }

  function renderOverlays(v: G.View, own: G.Own) {
    const isDrawer = !ctx.spectating && v.drawer === ctx.myId;

    // Choose overlay
    chooseOverlay.hidden = v.phase !== 'choose';
    if (v.phase === 'choose') {
      if (isDrawer && own.choices) {
        chooseTitle.textContent = 'Choose a word to draw!';
        const key = own.choices.join('|');
        if (key !== lastChoiceKey) {
          lastChoiceKey = key;
          chooseBtns.replaceChildren(...own.choices.map((w, i) => {
            const b = el('button', 'dd-choice-btn', w);
            b.type = 'button';
            b.addEventListener('click', () => { ctx.send({ a: 'pick', i }); sfx(S.click); }, { signal });
            return b;
          }));
        }
      } else {
        chooseTitle.textContent = `${v.drawerName} is choosing a word...`;
        if (lastChoiceKey !== 'wait') {
          lastChoiceKey = 'wait';
          chooseBtns.replaceChildren();
        }
      }
    } else {
      lastChoiceKey = '';
    }

    // Reveal overlay
    revealOverlay.hidden = v.phase !== 'reveal';
    if (v.phase === 'reveal') {
      revealTitle.textContent = 'The word was';
      revealWord.textContent = v.mask;
      const sorted = ranked(v.players, p => p.turnScore, p => p.score);
      revealList.replaceChildren(...sorted.map(p => {
        const dot = el('i', 'dd-dot');
        dot.style.background = COLORS[p.color] ?? '#888';
        return el('li', p.turnScore > 0 ? 'dd-scored' : '',
          dot,
          el('span', 'dd-sname', nameOf(p.id) + (p.id === ctx.myId ? ' (you)' : '')),
          el('span', 'dd-spts', p.turnScore > 0 ? `+${p.turnScore}` : '+0'),
        );
      }));
    }

    // Podium overlay
    podiumOverlay.hidden = v.phase !== 'over';
    if (v.phase === 'over') {
      const sorted = ranked(v.players, p => p.score);
      const medals = ['🥇', '🥈', '🥉'];
      podiumList.replaceChildren(...sorted.map((p, idx) => {
        const dot = el('i', 'dd-dot');
        dot.style.background = COLORS[p.color] ?? '#888';
        return el('li', idx === 0 ? 'dd-winner' : '',
          el('span', 'dd-rank', medals[idx] ?? `#${idx + 1}`),
          dot,
          el('span', 'dd-sname', nameOf(p.id) + (p.id === ctx.myId ? ' (you)' : '')),
          el('span', 'dd-spts', `${p.score} pts`),
        );
      }));
    }
  }

  return {
    rejoined() {
      lastChatId = 0;
      logEl.replaceChildren();
    },

    view(v: G.View, own: G.Own) {
      lastView = v;

      const isDrawer = !ctx.spectating && v.drawer === ctx.myId;
      const me = v.players.find(p => p.id === ctx.myId);

      // Update platform chrome
      ctx.clock(v.phase === 'over' ? '0:00' : mmss(v.left));
      ctx.place(`Round ${v.round}/${v.rounds}`);
      ctx.hint(
        ctx.spectating ? 'Spectating'
          : v.phase === 'choose' ? (isDrawer ? 'Pick one of the 3 words to draw' : `${v.drawerName} is picking a word`)
            : v.phase === 'play' ? (isDrawer ? 'Draw with mouse or touch · B brush · E eraser · G fill · Z undo' : me?.guessed ? 'You guessed it! Waiting for others...' : 'Type your guess in the chat!')
              : v.phase === 'reveal' ? `The word was ${v.mask}`
                : 'Match over',
      );
      ctx.banner(v.phase === 'over' ? 'Match Over!' : '');

      // Roster marks
      const marks = new Map<number, { out?: boolean; note?: string }>();
      for (const p of v.players) {
        const tag = p.drawing ? '✏️ ' : p.guessed ? '✓ ' : '';
        marks.set(p.id, { note: `${tag}${p.score}` });
      }
      ctx.marks(marks);

      // Header & controls
      roundEl.textContent = `Round ${v.round} / ${v.rounds}`;
      renderMask(v, own);

      const showReact = !ctx.spectating && v.phase === 'play' && !isDrawer;
      likeBtn.hidden = !showReact;
      dislikeBtn.hidden = !showReact;
      likeBtn.classList.toggle('active', me?.liked === 1);
      dislikeBtn.classList.toggle('active', me?.liked === -1);

      statusEl.textContent = ctx.spectating ? 'Spectating'
        : isDrawer && v.phase === 'play' ? 'Drawing'
          : me?.guessed ? 'Guessed!' : '';
      statusEl.classList.toggle('dd-status-hit', !!me?.guessed);

      toolsEl.hidden = !(isDrawer && v.phase === 'play');
      if (lastPhase !== v.phase) {
        lastPhase = v.phase;
        if (!canDraw()) { drawingNow = false; lastPt = null; pendingPts = []; }
        updateToolbar();
      }

      guessInput.placeholder = isDrawer
        ? 'You are drawing! (Chat without spoiling)'
        : me?.guessed
          ? 'You guessed it! Chat while others guess...'
          : 'Type your guess here...';

      // Canvas sync
      sync.sync(g, v.draw, v.drawRev, drawingNow);

      // Overlays
      renderOverlays(v, own);

      // Chat messages
      for (const m of v.chat) {
        if (m.id <= lastChatId) continue;
        lastChatId = m.id;
        if (m.kind === 'sys') {
          appendLogLine(el('div', 'dd-msg dd-msg-sys', m.text));
        } else if (m.kind === 'hit') {
          appendLogLine(el('div', 'dd-msg dd-msg-hit', m.text));
        } else {
          const whoEl = el('strong', 'dd-msg-who', `${m.name}: `);
          if (m.color >= 0 && COLORS[m.color]) whoEl.style.color = COLORS[m.color];
          appendLogLine(el('div', 'dd-msg', whoEl, m.text));
        }
      }

      // Private close-guess feedback
      if (own.close > lastCloseCount) {
        lastCloseCount = own.close;
        appendLogLine(el('div', 'dd-msg dd-msg-close', `"${own.closeWord}" is close!`));
        sfx(S.close);
      }

      // Sound effects from events
      for (const ev of v.events) {
        if (ev.e === 'hit') sfx(ev.id === ctx.myId ? S.correctMe : S.correctOther);
        else if (ev.e === 'start') sfx(S.turnStart);
        else if (ev.e === 'hint') sfx(S.hint);
        else if (ev.e === 'reveal') sfx(S.reveal);
      }

      // Hurry countdown ticks
      if (v.phase === 'play' && v.left <= 10 && v.left > 0) {
        const sec = Math.ceil(v.left);
        if (sec !== lastTickSec) {
          lastTickSec = sec;
          sfx(S.tick);
        }
      } else {
        lastTickSec = -1;
      }
    },
  };
}

export const doodleDash = G.GAME.client({ art, tutorial, open });
