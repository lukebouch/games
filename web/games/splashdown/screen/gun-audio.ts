// Render four variations of each sound once. A fixed rate keeps the resonators
// and their noise input consistent across audio devices.
export const RATE = 44100;
const voices = {
  rifle: {
    base: 112,
    body: 294,
    edge: 2630,
    weight: 1,
    click: 0.044,
    span: 1,
    pitch: 1.07,
    tail: 0.29,
    drive: 1.44,
    seed: 357,
  },
  sniper: {
    base: 86,
    body: 206,
    edge: 3460,
    weight: 1.16,
    click: 0.102,
    span: 1.57,
    pitch: 1,
    tail: 0.74,
    drive: 1.34,
    seed: 1071,
  },
  pistol: {
    base: 144,
    body: 415,
    edge: 3720,
    weight: 0.84,
    click: 0.029,
    span: 0.71,
    pitch: 0.92,
    tail: 0.39,
    drive: 1.7,
    seed: 714,
  },
};
export type Voice = keyof typeof voices;

export function renderGunshot(voice: Voice, take: number) {
  const m = voices[voice];
  const rifle = voice === 'rifle';
  const pistol = voice === 'pistol';
  let seed = 12347 * m.base + m.seed + take * 961;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const vary = () => 0.95 + 0.1 * random();
  const pitch = vary() * m.pitch;
  const span = m.span * vary();
  const samples = new Float32Array(Math.ceil(RATE * (m.tail * span + 0.04)));

  // A damped resonance, with a brief pitch bend at the start.
  function mode(at: number, hz: number, amp: number, decay: number, bend = 0, settle = 0.004) {
    const start = Math.round(RATE * at);
    const end = Math.min(samples.length, start + Math.ceil(RATE * decay * 8));
    const step = (2 * Math.PI * hz) / RATE;
    const drift = Math.exp(-1 / (settle * RATE));
    const fall = Math.exp(-1 / (decay * RATE));
    for (let i = start, phase = 0; i < end; i++, amp *= fall, bend *= drift) {
      phase += step * (1 + bend);
      samples[i] += Math.sin(phase) * amp;
    }
  }

  // Bandpass white noise. Compensate for bandwidth so narrow bands carry weight.
  function band(at: number, hz: number, q: number, amp: number, decay: number, rise = 0.00022) {
    const start = Math.round(at * RATE);
    const end = Math.min(samples.length, start + Math.ceil(decay * RATE * 7));
    const w = (2 * Math.PI * hz) / RATE;
    const alpha = Math.sin(w) / (2 * q);
    const a = (2 * Math.cos(w)) / (1 + alpha);
    const b = (alpha - 1) / (alpha + 1);
    const shape = Math.sqrt((3 * alpha) / (1 + alpha));
    const fall = Math.exp(-1 / (RATE * decay));
    const attack = Math.exp(-1 / (RATE * rise));
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = start, r = 1; i < end; i++, amp *= fall, r *= attack) {
      const x = random() * 2 - 1;
      const y = shape * (x - x2) + a * y1 + b * y2;
      samples[i] += amp * y * (1 - r);
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
    }
  }

  function click(at: number, gain: number) {
    const scale = vary();
    band(at, 3300 * scale, 0.75, 0.28 * gain, 0.0028);
    mode(at, 735 * scale, 0.246 * gain, 0.0036, 0.064);
    mode(at + 0.00025, 1580 * scale, 0.113 * gain, 0.0045);
    band(at + 0.0017, 1040, 0.96, 0.19 * gain, 0.0062);
    mode(at + 0.004, 290 * scale, 0.167 * gain, 0.0054, 0.24);
  }

  const base = m.base * pitch;
  const body = m.body * pitch;
  const edge = m.edge * vary();
  mode(0, 635 * pitch, 0.41, 0.0015, 2, 0.00037);
  band(0, edge, 0.86, rifle ? 0.57 : pistol ? 0.4 : 0.52, 0.0043 * span, 0.00008);
  band(0.00012, 6170, 0.71, voice === 'sniper' ? 0.24 : 0.15, 0.008 * span);
  band(0.00025, body * 2.45, 0.96, rifle ? 0.45 : 0.33, (rifle ? 0.012 : 0.019) * span);
  mode(0.0006, body, 0.49, 0.0075 * span, 0.88, 0.0019);
  band(0.001, body, 1.33, pistol ? 0.49 : 0.37, (pistol ? 0.032 : 0.022) * span);
  if (pistol) {
    // Heavy pop, with a higher, shorter bass note to separate it from Hard snap.
    mode(0.0011, base * 1.83, 0.52, 0.016 * span, 0.51, 0.002);
    mode(0.0019, base, 0.76, 0.037 * span, 0.64, 0.005);
    band(0.0023, base * 1.35, 1.05, 0.3, 0.043 * span, 0.0016);
    mode(0.007, base * 0.77, 0.3, 0.038 * span, 0.21, 0.005);
    band(0.011, 560, 0.89, 0.22, 0.035 * span, 0.0038);
    click(m.click * vary(), 0.88);
    click(0.017, 0.73);
  } else {
    mode(0.0011, base * 1.71, 0.36, 0.016 * span, 0.51, 0.002);
    mode(0.0019, base, 0.61, 0.024 * span, 0.64, 0.005);
    band(0.0023, base * 1.35, 1.05, 0.32, 0.03 * span, 0.0016);
    if (rifle) {
      band(0.004, 1420, 0.71, 0.29, 0.009 * span);
      mode(0.005, body * 1.61, 0.21, 0.007, 0.08);
      click(m.click * vary(), 1.15);
    } else {
      band(0.006, 1205, 0.75, 0.205, 0.046 * span, 0.004);
      band(0.014, 400, 0.96, 0.19, 0.061 * span, 0.008);
      click(m.click * vary(), 0.9);
      band(0.018, 1980, 0.84, 0.12, 0.066);
      band(0.052, 356, 1.41, 0.128, 0.09);
      click(0.135, 0.64);
    }
  }

  // Limit peaks before mixing darker reflections of the original hit.
  const early = new Float32Array(samples.length);
  for (let i = 0, low = 0; i < samples.length; i++) {
    samples[i] = Math.tanh(samples[i] * m.drive);
    low += 0.28 * (samples[i] - low);
    early[i] = low;
  }
  function echo(at: number, gain: number, length: number) {
    const offset = Math.floor(at * RATE);
    const count = Math.min(samples.length - offset, Math.floor(length * RATE));
    for (let i = 0; i < count; i++) samples[offset + i] += early[i] * gain * (1 - i / count);
  }
  echo(0.009 * vary(), -0.16, 0.11);
  echo(0.017 * vary(), 0.13, 0.13);
  if (voice === 'sniper') {
    // Canyon. Three distinct arrivals followed by a diffuse tail.
    echo(0.071 * span, 0.33, 0.21);
    echo(0.121 * span, -0.21, 0.23);
    echo(0.176 * span, 0.126, 0.19);
    for (let i = 0; i < 75; i++) {
      const t = random() * 0.54;
      echo((0.047 + t) * span, 0.11 * (random() * 2 - 1) * Math.exp(-t * 5.8), 0.16);
    }
    band(0.065 * span, 620, 0.76, 0.085, 0.109 * span, 0.022);
  } else {
    echo(0.047 * span, 0.094, 0.107);
    echo(0.078 * span, -0.051, 0.136);
    band(0.034 * span, 450, 0.76, 0.041, 0.053 * span, 0.014);
  }

  // Remove DC, fade the tail and match short-window energy across takes.
  let power = 0;
  let max = 0;
  let peak = 0;
  let dc = 0;
  for (let i = 0; i < samples.length; i++) {
    dc += 0.005 * (samples[i] - dc);
    samples[i] = (samples[i] - dc) * Math.min(1, (samples.length - i) / (0.025 * RATE));
    power += 0.00064 * (samples[i] ** 2 - power);
    max = Math.max(power, max);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const gain = Math.min(0.94 / peak, (0.231 * m.weight) / Math.sqrt(max));
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}
