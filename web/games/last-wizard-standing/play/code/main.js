/* Ties it together: input, camera, HUD, sound, menus and the frame loop. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { TICK, ROLES, RULES, SOLDIERS, EYE, getWorld } = G;
  const net = window.Online || null;      // only there when the game is served by its own online server
  const icon = (r) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[r]}"/></svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const nameOf = (p) => `<span class="t${p.team}">${p.human ? esc(p.name) : `<em>${esc(p.name)}</em>`}</span>`;      // always in the color of the team; bots in italics
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const INFO = {
    wizard: { text: '<b>7 health.</b> Click to fire a small Magic Missile, or hold to charge a stronger one. Hold right click for a shield. The staff starts charging a magic wave right away, and a missile you were charging carries over to it. Once the wave is full and the shield is up, left click drops the shield and releases the wave, which hits everyone in front of you, throws them back, and sends back any shot about to hit you. You heal nearby soldiers, give them bonus health that fades after 30 seconds, and restore their gear. Three kills near you win back 1 health, or a bonus life at full health. If you fall inside the enemy Wellspring while you hold it, you are not lost: you return as a wizard, with the health you walked in with, once no wizard of yours is left inside.', short: '' },
    warrior: { text: '<b>4 health.</b> Slow, with a 2-damage sword that knocks people back. Hold left click for a wide swipe that hits everyone and throws them farther. Hold right click to block, and click left while blocking to bash enemies away. Bash just as a charged shot hits to send it back too. Without a shield, right click shoves. Charged attacks, and shoves from the front, force your shield down for 2 seconds, and a full Magic Missile or killing stab shatters it until a wizard or your own Wellspring mends it.', short: 'Sword, swipe, shield bash' },
    hunter: { text: '<b>1 health.</b> Hold left click to draw your bow; a longer draw shoots farther, and you walk slower while drawing. You carry six arrows. Walk over an arrow glowing on the ground to pick it up; wizards and your own Wellspring refill them too, one about every 3 seconds near a wizard. Right click stabs with an arrow, which is used up only if it hits. Out of arrows, it shoves enemies away instead. With the bow drawn it cancels the shot, and stabs only if an enemy is close ahead.', short: 'Bow, arrow stab' },
    assassin: { text: '<b>3 health.</b> The fastest class, and jumps high enough to climb boulders. Click to stab, or charge 3 seconds for a killing stab, which shatters your dagger until a wizard or your own Wellspring restores it. Without it, left click shoves enemies away. You slow down once the stab is ready. Right click cloaks you for 20 seconds; near one of your wizards it refills while you wear it, and recharges twice as fast. Whenever you can\'t cloak, it shoves instead, so without a dagger you can shove with both hands. With a stab charging it cancels the stab, and shoves too only if an enemy is close ahead.', short: 'Killing stab, cloak, shove' },
  };
  // The attack behind each kill, as drawn in the messages: [name, drawing]
  const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round"/>`, fill = (d, t) => `<path d="${d}"${t ? ` transform="${t}"` : ''} fill-rule="evenodd"/>`;
  const burst = (x, y, n, a, b) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, q = i * Math.PI / n; return (x + Math.sin(q) * r).toFixed(1) + ' ' + (y - Math.cos(q) * r).toFixed(1); }).join('L') + 'Z', dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
  const MOVES = {
    bolt: ['small Magic Missile', fill(dot(16, 8, 3.6)) + line('M11.5 12.5L5 19M9 9.5L5.5 13M14.5 15L11 18.5', 1.8)],
    missile: ['full Magic Missile', fill(burst(14.6, 9.4, 8, 9, 4.4)) + line('M7.6 16.4L2.6 21.4M5 12.5L2.4 15.1M11.5 19L8.9 21.6', 2.2)],
    blast: ['colliding missiles', fill(burst(12, 12, 10, 11.6, 7.2) + dot(12, 12, 3.4))],
    wave: ['magic wave', fill('M3 2.5A11 11 0 0 1 3 21.5A14.5 14.5 0 0 0 3 2.5Z') + line('M12.6 4.2A11.5 11.5 0 0 1 12.6 19.8', 2.4) + line('M18.4 6.6A9.5 9.5 0 0 1 18.4 17.4', 2)],
    sword: ['sword', fill('M22 2L20.8 8L10.6 17.4L6.6 13.4L16 3.2Z') + line('M4 12L12 20', 2.4) + line('M7 17L3 21', 2.8)],
    swipe: ['sword swipe', fill('M22 2L20.8 8L10.6 17.4L6.6 13.4L16 3.2Z', 'translate(0 5.4) scale(.76)') + line('M3 14.6L9 20.6', 2) + line('M5.2 18.4L2.4 21.2', 2.4) + line('M6.4 2.8A18 18 0 0 1 21.2 17.6', 2.2)],
    shove: ['shove', line('M8.2 12V5.6M11.5 11V3.4M14.8 11V4M18 12.5V6.6', 2.6) + fill('M6.9 11H19.3V15.5C19.3 19.8 16.7 22.4 13.2 22.4C10 22.4 8.2 20.7 6.8 17.9L3 13.2C2 11.7 4 10.2 5.3 11.5L6.9 13.1Z')],
    bash: ['shield bash', fill(ICONS.warrior, 'translate(6.6 2.4) scale(.76)') + line('M1.6 6.8H5.8M1.2 12H5.2M1.6 17.2H6.4', 2)],
    reflect: ['deflected shot', fill(ICONS.warrior, 'translate(-1.6 3.4) scale(.68)') + line('M22 2.6L15.6 11.4L21.4 19.4', 2) + line('M22 14.6V20H16.8', 2)],
    arrow: ['arrow', line('M5.6 18.4L17.5 6.5', 2) + fill('M22 2L20 10.4L13.6 4Z') + line('M2.6 17.4H6.6V21.4M5.8 14.2H9.8V18.2', 1.7)],
    longbow: ['fully drawn arrow', fill(ICONS.hunter)],
    jab: ['arrow in the hand', line('M4 20L15.6 8.4', 2.2) + fill('M21.4 2.6L19.6 9.8L14.2 4.4Z') + line('M11.6 20.6C16.4 20.2 20.2 16.4 20.6 11.6', 2)],
    stab: ['dagger', fill(ICONS.assassin)],
    kill: ['killing stab', fill(ICONS.assassin, 'translate(-.6 5) scale(.8)') + line('M19.4 10L22.6 11.2M18.6 5.4L21.6 2.4M14 4.4L12.8 1.4', 2)],
    fall: ['a fall', line('M2.5 5H9.5V11', 2.2) + line('M16.5 4V19M11.8 14.6L16.5 19.6L21.2 14.6', 2.4)],
    drain: ['fading away', line('M5.6 2.8H18.4M5.6 21.2H18.4', 2.2) + fill('M7.2 4H16.8C16.8 8.6 13.6 10 13.6 12C13.6 14 16.8 15.4 16.8 20H7.2C7.2 15.4 10.4 14 10.4 12C10.4 10 7.2 8.6 7.2 4Z')],
  };
  // The two peoples in this match: their names, one of them, and the word for a single one
  const { FOLK, drawFolk } = G, folkOf = (team) => FOLK[sim.kinds[team]], The = (team) => 'The ' + folkOf(team).name;

  // ---- Saved settings
  const KEY = 'last-wizard-standing';
  let save = { name: '', level: 'normal', map: 'random', sens: 1, vol: 0.6, music: 0.5, musicOn: true };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked */ }
  if (!save.named && save.name === 'Player') save.name = '';      // the old default, never typed by anyone
  save.named = true; save.map = 'random';                                    // every visit starts on Random
  delete save.role;      // roles used to be chosen here; now they are drawn at random
  delete save.vol; delete save.music; delete save.musicOn; Object.assign(save, { vol: 0.3, music: 0.5, musicOn: true });      // how loud is for the page around the game to say
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage blocked */ } };

  // ---- Sound: everything synthesised
  let ac = null, out = null, noise = null, music = null, spot = null;      // spot: where the next sounds play from, if not the middle
  // Phones: play even when the ringer is off. iPhones silence sound made by a page itself, but not media playback.
  // Asking for a playback session is enough on a page of its own; inside another site's frame that request is
  // ignored, so an inaudible looping clip keeps the phone in media playback as well.
  const PHONE = matchMedia('(pointer: coarse)').matches || /iP(hone|ad|od)/.test(navigator.userAgent); let hush = null, loudNow = false;
  function quietClip() {
    const rate = 22050, n = rate * 2, b = new DataView(new ArrayBuffer(44 + n * 2)), text = (at, t) => { for (let i = 0; i < t.length; i++) b.setUint8(at + i, t.charCodeAt(i)); };
    text(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, (i % 97 === 0) - (i % 89 === 0), true);        // about -110 dB: nobody can hear it
    return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
  }
  function playLoud(on) {
    if (!PHONE) return; loudNow = on;
    try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) { /* not allowed here */ }
    try {
      if (on && !hush) { hush = document.createElement('audio'); hush.src = quietClip(); hush.loop = true; hush.preload = 'auto'; hush.setAttribute('playsinline', ''); hush.setAttribute('x-webkit-airplay', 'deny'); hush.disableRemotePlayback = true; }
      if (hush) { if (!on) hush.pause(); else if (hush.paused) { const q = hush.play(); if (q && q.catch) q.catch(() => {}); } }
    } catch (e) { hush = null; }
  }
  function audioOn() {
    playLoud(true);
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (!music) music = new Music(ac);
      music.setVolume(save.musicOn ? save.music : 0);
      out.gain.value = save.vol; if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch (e) { ac = null; }
  }
  function tone(f0, f1, len, v, type, delay) {
    if (!ac || v < 0.0015) return; const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(g).connect(spot || out); o.start(t); o.stop(t + len);
  }
  function hiss(freq, len, v, q) {
    if (!ac || v < 0.0015) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * 0.4, t + len); f.Q.value = q || 1;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(f).connect(g).connect(spot || out); s.start(t, Math.random() * 0.5, len);
  }
  // A bow being drawn: wood and string creak faster and higher as it tightens. It stops as soon as the archer lets go
  let creak = null; const pulls = new Map();
  function pull(id, v) {
    if (!ac || v < 0.01) return; letGo(id);
    if (!creak) { const n = ac.sampleRate; creak = ac.createBuffer(1, n, n); const d = creak.getChannelData(0); for (let t = 0.02; t < 0.97; t += (0.05 - 0.028 * t) * (0.75 + Math.random() * 0.5)) { const at = Math.floor(t * n), f = (560 + 640 * t) * (0.93 + Math.random() * 0.14), a = 0.35 + 0.65 * t; for (let i = 0; i < n * 0.05 && at + i < n; i++) { const q = i / n; d[at + i] += a * Math.exp(-q * 95) * (Math.sin(q * f * 6.283) + 0.45 * Math.sin(q * f * 2.7 * 6.283) + 0.3 * (Math.random() * 2 - 1) * Math.exp(-q * 260)); } } }
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; s.buffer = creak; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.06); s.connect(g).connect(spot || out); s.start(t); pulls.set(id, [s, g]); s.onended = () => { if (pulls.get(id) && pulls.get(id)[0] === s) pulls.delete(id); };
  }
  function letGo(id) { const q = pulls.get(id); if (!q) return; pulls.delete(id); try { q[1].gain.setTargetAtTime(0, ac.currentTime, 0.015); q[0].stop(ac.currentTime + 0.1); } catch (e) { /* already over */ } }
  // Run some sounds from the left or right, -1 to 1
  function from(pan, fn) {
    if (!ac) return; if (ac.createStereoPanner) { spot = ac.createStereoPanner(); spot.pan.value = Math.max(-0.9, Math.min(0.9, pan)); spot.connect(out); } fn(); spot = null;
  }
  // One footfall each time a walking player's legs reach full stride
  const HEAR = 15, strides = new Array(12).fill(0); let earYaw = 0;
  function footsteps() {
    if (!ac) return; const ear = watching ? watchedEyes() : me;
    sim.players.forEach((p, i) => {
      const n = Math.floor((view.av[i].walk + Math.PI / 2) / Math.PI), was = strides[i]; strides[i] = n;
      const sp = Math.hypot(p.vx, p.vz); if (n === was || !p.alive || !p.grounded || sp < 0.9 || p.cloak > 0) return;       // cloaked assassins make no sound
      const own = i === ear, dx = p.x - eye.x, dz = p.z - eye.z, d = own ? 0 : Math.hypot(dx, dz, (p.y + 1.6 - eye.y) * 1.5); if (d >= HEAR) return;
      const heavy = p.role === 'warrior' ? 1.35 : p.role === 'assassin' ? 0.7 : 1, v = 0.45 * (own ? 0.32 : 0.62 * Math.pow(1 - d / HEAR, 1.7)) * heavy * Math.min(1, 0.45 + sp / 9), r = 0.88 + Math.random() * 0.24, foot = n % 2 ? 1 : 0.93;
      const where = sim.world.level(p.x, p.y, p.z), id = sim.world.id, house = id === 'manor' && sim.world.inside(p.x, p.z), pier = id === 'harbor' && where !== 1 && (where === 2 || [0, 3, 4].includes(sim.world.shore.at(p.x, p.z))), soft = (id === 'manor' && where === 0 && !house) || (id === 'harbor' && where === 0 && Math.abs(p.z) > 45) || (id === 'temple' && where === 0 && !sim.world.inside(p.x, p.z) && !(Math.abs(p.x) < 24 && Math.abs(p.z) < 38) && !(p.x < -24 && Math.abs(p.z) < 4)) || (id === 'mountain' && where !== 1) ? id !== 'mountain' || !sim.world.peak.hollow(p.x, p.z) || p.y > 3 : where === 0 && (id === 'forest' || (id === 'village' && (Math.abs(p.x) > 27 || Math.abs(p.z) > 46 || (Math.abs(p.z) > 38 && Math.abs(p.x) > 6)))), boards = pier || (house && where !== 1 && (where === 2 || Math.abs(p.x) > 13)) || (where === 2 && (id === 'mine' || id === 'village')) || (id === 'mountain' && Math.abs(p.z) < 12 && (where === 2 || (p.x > 5 && p.x < 8 && Math.abs(p.z) < 4))), dirt = where === 1 || (id === 'mine' && where === 0);
      from(own ? 0 : (dx * Math.cos(earYaw) - dz * Math.sin(earYaw)) / Math.max(2.5, d), () => {
        if (p.swim) { hiss(820 * r, 0.2, v * 0.8, 0.6); hiss(2100 * r, 0.12, v * 0.35, 0.6); return; }                                                                    // a stroke through the water
        if (boards) { tone(205 * foot * r, 120, 0.07, v * 0.55, 'triangle'); tone(96 * r, 60, 0.09, v * 0.4); hiss(900 * r, 0.04, v * 0.3, 1); }                                // hollow planks
        else if (soft) { hiss(640 * r, 0.1, v * 0.62, 0.7); hiss(2700 * r, 0.05, v * 0.16, 0.6); tone(98 * foot, 52, 0.07, v * 0.4); }                                      // grass and leaves
        else if (dirt) { hiss(420 * r, 0.12, v * 0.6, 0.8); tone(84 * foot, 46, 0.09, v * 0.55); }                                                                      // packed earth
        else { hiss(1500 * r, 0.045, v * 0.55, 1.1); tone(150 * foot * r, 68, 0.055, v * 0.5, 'triangle'); hiss(500 * r, 0.09, v * 0.2, 0.8); }                         // flagstones
        if (p.kind === 1) { tone(1750 * r, 1150, 0.022, v * 0.2, 'triangle'); tone(1320 * r, 900, 0.02, v * 0.13, 'triangle', 0.03); }                                        // bones click
        if (p.role === 'warrior') { tone(62, 40, 0.12, v * 0.5); hiss(3400 * r, 0.05, v * 0.12, 3); }                                                                  // weight and armour
      });
    });
  }
  // Mine carts rumble over their sleepers, louder as they pass
  let clack = 0;
  function rumble(dt) {
    if (!ac || !sim.carts.length || sim.over || (clack -= dt) > 0) return; clack = 0.145;
    for (const c of sim.carts) { const dx = c.x - eye.x, dz = c.z - eye.z, d = Math.hypot(dx, dz, eye.y - 1); if (d > 17) continue; const v = 0.2 * Math.pow(1 - d / 17, 1.8), beat = (Math.floor(sim.time / 0.145) + c.id) % 4; from((dx * Math.cos(earYaw) - dz * Math.sin(earYaw)) / Math.max(2.5, d), () => { hiss(170 + Math.random() * 60, 0.2, v * 1.5, 0.7); if (beat < 2) { tone(beat ? 310 : 260, 150, 0.06, v * 0.9, 'triangle'); hiss(2300, 0.03, v * 0.35, 2); } if (Math.random() < 0.05) tone(1500 + Math.random() * 500, 1300, 0.25, v * 0.12, 'sine'); }); }
  }
  // Fetches a map's music ahead of time, once the game itself has loaded
  const hum = (id) => { if (save.musicOn && save.music > 0) setTimeout(() => Music.prime(id), 1200); };
  // Which piece should be playing, how loud, and how tense
  function conduct() {
    if (!music || (!save.musicOn && !music.id)) return; const on = mode === 'play' || mode === 'intro' || mode === 'watch' || mode === 'pause' || mode === 'wait', home = mode === 'menu' || mode === 'gallery' ? mode : null, o = on && !sim.over ? sim.occ : null;
    const id = home || (on && !sim.over ? sim.world.id : sim.over && on ? (watching || sim.winner === myTeam ? 'victory' : 'defeat') : null), whose = home || sim; if (on && !sim.over && sim.time > 12 && !music.shorts) for (const k of ['victory', 'defeat']) music.short(k).catch(() => { /* asked for again at the end */ });       // the menu and the gallery have music of their own, and every battle starts its song from the beginning
    if (!id) { if (music.id) music.stop(2.2); } else { if (music.id && music.of !== whose) music.stop(0.6); if (music.id !== id) { music.of = whose; music.play(id); } }
    music.setDuck(mode === 'pause' ? 0.45 : 1); music.tension(o ? 0.55 + 0.45 * Math.max(0, Math.min(1, 1 - o.left / o.full)) : 0);
  }
  setInterval(() => { if (ac && music && ac.state === 'running') { conduct(); music.schedule(ac.currentTime + 0.35); } }, 90);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { ac.suspend().catch(() => {}); if (loudNow) { playLoud(false); loudNow = true; } } else { if (loudNow) playLoud(true); ac.resume().catch(() => {}); } });
  // Phones may drop the sound after a call, a lock or an app switch; the next touch brings it back
  // The menu's song starts with the first touch or key, since browsers allow no sound before one
  for (const kind of ['pointerdown', 'click', 'keydown']) document.addEventListener(kind, () => { if ((ac || mode !== 'menu' || save.musicOn) && (!ac || ac.state !== 'running' || (PHONE && loudNow && hush && hush.paused))) audioOn(); }, true);

  function sound(e) {
    const p = e.id !== undefined ? sim.players[e.id] : null, mine = e.id === me, src = e.x !== undefined ? e : p;
    const v = mine ? 1 : src ? Math.pow(Math.max(0, 1 - Math.hypot(src.x - eye.x, src.z - eye.z) / 45), 2) * 0.7 : 1;
    if (e.id !== undefined && ['shoot', 'empty', 'cancel', 'push', 'kill', 'swing'].includes(e.t)) letGo(e.id); if (e.t === 'over') for (const id of [...pulls.keys()]) letGo(id);
    switch (e.t) {
      case 'swing': if (p.role === 'wizard') { hiss(900, 0.42, 0.5 * v, 0.8); tone(240, 720, 0.34, 0.2 * v, 'triangle'); tone(480, 1240, 0.3, 0.07 * v, 'sine', 0.05); break; }
        hiss(e.strong ? 480 : p.role === 'warrior' ? 700 : 1500, e.strong ? 0.38 : 0.2, (e.strong ? 0.6 : 0.35) * v); break;
      case 'shoot': if (e.kind === 'arrow') { hiss(2600, 0.12, 0.4 * v, 2); tone(220, 90, 0.12, 0.3 * v, 'triangle'); } else { tone(900, 160, 0.45, 0.3 * v, 'sawtooth'); hiss(1200, 0.4, 0.3 * v); } break;
      case 'charge': if (p.role === 'hunter') pull(e.id, 0.035 * v); else if (mine) tone(p.role === 'wizard' ? 180 : 110, p.role === 'wizard' ? 720 : 260, RULES.full[p.role] - 0.2, 0.08, 'triangle'); break;
      case 'charged': if (mine) { tone(880, 890, 0.18, 0.16); tone(1320, 1330, 0.25, 0.12, 'sine', 0.06); } break;
      case 'empty': for (const [at, k] of [[0, 1], [0.17, 0.3], [0.34, 0.1]]) { tone(66, 48, 0.46, 0.46 * k * v, 'triangle', at); tone(132, 94, 0.28, 0.17 * k * v, 'sawtooth', at); } hiss(420, 0.08, 0.22 * v, 2); break;      // the slack twang of an empty bow, with a slight echo
      case 'raise': if (p.role === 'wizard') tone(520, 1040, 0.3, 0.2 * v, 'triangle'); else hiss(900, 0.1, 0.2 * v, 2); break;
      case 'shatter': [2100, 1500, 980].forEach((f, i) => tone(f, f * 0.5, 0.4, 0.28 * v, 'square', i * 0.04)); hiss(3500, 0.5, 0.5 * v); break;
      case 'cancel': if (mine) hiss(700, 0.12, 0.2); break;
      case 'soul': if (e.id === (watching ? watchedEyes() : me)) { tone(587, 880, 0.25, 0.16, 'triangle'); tone(1175, 1180, 0.3, 0.06, 'sine', 0.08); } break;
      case 'drain': if (e.id === (watching ? watchedEyes() : me)) { tone(330, 165, 0.7, 0.2, 'triangle'); tone(247, 123, 0.9, 0.12, 'sine', 0.08); } break;
      case 'soulheal': if (e.id === (watching ? watchedEyes() : me)) [587, 740, 880, 1175].forEach((f, i) => tone(f, f, 0.4, 0.15, 'triangle', i * 0.07)); break;
      case 'clatter': [2300, 3100, 1700].forEach((f, i) => tone(f, f * 0.7, 0.12, 0.2 * v, 'triangle', i * 0.07)); hiss(3800, 0.2, 0.3 * v, 2); break;
      case 'drop': if (mine) hiss(800, 0.15, 0.2); break;
      case 'snap': [2600, 1900].forEach((f, i) => tone(f, f * 0.5, 0.25, 0.22 * v, 'square', i * 0.05)); hiss(4200, 0.25, 0.35 * v); break;
      case 'heal': if (mine) { tone(523, 526, 0.2, 0.14); tone(784, 788, 0.3, 0.14, 'sine', 0.1); } break;
      case 'pick': if (mine) { tone(700, 1250, 0.09, 0.13, 'triangle'); hiss(2600, 0.06, 0.08); } break;
      case 'arrow': if (mine) tone(1100, 1300, 0.07, 0.1, 'triangle'); break;
      case 'push': hiss(420, 0.3, 0.6 * v); tone(140, 60, 0.25, 0.35 * v); if (e.bash) { tone(310, 250, 0.16, 0.22 * v, 'square'); hiss(2600, 0.07, 0.4 * v); } break;
      case 'hit': if (mine) { tone(150, 60, 0.25, 0.6, 'square'); hiss(400, 0.2, 0.5); } else if (e.by === me) { tone(700, 420, 0.09, 0.35, 'square'); } else hiss(500, 0.15, 0.3 * v); break;
      case 'block': tone(1150, 620, 0.28, 0.35 * (e.by === me ? 1 : v), 'triangle'); hiss(3200, 0.1, 0.25 * v, 4); break;
      case 'reflect': tone(880, 1760, 0.16, 0.34 * (e.by === me || mine ? 1 : v), 'triangle'); tone(2640, 2600, 0.5, 0.16 * (mine ? 1 : v), 'sine', 0.03); hiss(3600, 0.16, 0.3 * v, 3); break;
      case 'glass': [2900, 3700, 2300, 4300, 3100, 2600].forEach((f, i) => tone(f, f * 0.86, 0.16 + i * 0.03, 0.17 * v, 'triangle', i * 0.045)); hiss(5200, 0.35, 0.55 * v, 0.8); hiss(2400, 0.12, 0.4 * v); break;
      case 'break': tone(500, 120, 0.4, 0.3 * v, 'square'); break;
      case 'fizzle': tone(1400, 380, 0.3, 0.2 * v, 'triangle'); hiss(2800, 0.22, 0.35 * v); break;
      case 'boom': if (e.second) break; hiss(260, 0.9, 0.75 * v, 0.5); hiss(1500, 0.28, 0.4 * v); tone(120, 32, 0.8, 0.8 * v); tone(720, 160, 0.35, 0.16 * v, 'triangle'); break;
      case 'bump': tone(130, 48, 0.25, 0.6 * v); hiss(700, 0.12, 0.45 * v); tone(420, 300, 0.12, 0.2 * v, 'triangle'); break;
      case 'bounce': if (e.soft) hiss(1300, 0.04, 0.12 * v); else { tone(e.hard ? 1900 : 1150, e.hard ? 1500 : 700, 0.09, 0.2 * v, 'triangle'); hiss(3200, 0.03, 0.2 * v); } break;
      case 'thud': if (e.kind === 'missile') { hiss(500, 0.4, 0.5 * v); tone(160, 50, 0.3, 0.4 * v); } else hiss(900, 0.06, 0.3 * v); break;
      case 'kill': if (e.limbo) { [784, 659, 523, 440, 330].forEach((f, i) => { tone(f, f * 1.01, 0.6, 0.15, 'triangle', 0.08 * i); tone(f * 2, f * 2.02, 0.4, 0.04, 'sine', 0.08 * i + 0.03); }); hiss(5200, 1.1, 0.1, 3); break; }
        if (e.wizard) { [392, 311, 233].forEach((f, i) => tone(f, f * 0.98, 0.7, 0.22, 'sawtooth', i * 0.18)); } else tone(300, 70, 0.4, 0.3 * v, 'sawtooth'); if (p.kind === 1) for (let i = 0; i < 5; i++) tone(1500 - i * 170, 700, 0.06, 0.16 * v, 'square', 0.03 + i * 0.06);
        else if (p.kind === 2) { hiss(4200, 0.9, 0.3 * v, 0.5); [1568, 1319, 1047, 880].forEach((f, i) => tone(f, f * 0.995, 0.5, 0.07 * v, 'sine', i * 0.09)); }                     // leaves in the wind
        else if (p.kind === 3) { tone(190, 120, 0.3, 0.2 * v, 'triangle'); for (let i = 0; i < 6; i++) tone(230 - i * 22, 70, 0.09, 0.3 * v, 'square', 0.6 + i * 0.07); }             // stone cracks and falls
        else if (p.kind === 4) { tone(520, 1150, 0.16, 0.12 * v, 'sawtooth'); hiss(520, 0.9, 0.35 * v, 0.7); } else hiss(520, 1.1, 0.4 * v, 0.7); break;
      case 'splash': hiss(620, 0.5, 0.55 * v, 0.6); hiss(1900, 0.32, 0.4 * v, 0.7); tone(150, 55, 0.22, 0.3 * v); break;
      case 'jump': if (mine) hiss(500, 0.08, 0.12); break;
      case 'cloak': if (mine) { tone(600, 200, 0.6, 0.2); hiss(1800, 0.5, 0.15); } break;
      case 'ready': if (mine) tone(660, 990, 0.15, 0.15); break;
      case 'spawn': if (mine) tone(330, 660, 0.35, 0.2, 'triangle'); break;
      case 'zone': (e.team === myTeam ? [440, 587, 740] : [740, 523, 740, 523]).forEach((f, i) => tone(f, f, 0.22, 0.22, 'square', i * 0.16)); break;
      case 'zoneclear': tone(660, 440, 0.4, 0.2, 'triangle'); break;
    }
  }

  // ---- Match setup
  let view, sim, bots = [], me = -1, myTeam, mode = 'menu', acc = 0, last = 0, endAt = 0, orbit = 0.6;
  const eye = { x: 0, y: 8, z: 0 }, look = { yaw: 0, pitch: 0 }, sway = { x: 0, y: 0 }; let bob = 0, killer = null, ending = '', verb = 'Slain', goal = '';
  const keys = {}, mouse = { l: false, r: false, lHit: false, rHit: false }; let jumpHit = false;

  // Where the next battle is fought when it isn't the map picked in the menu
  const MAPS = { forest: 'the Forest', catacombs: 'the Dungeon', castle: 'the Castle', mine: 'the Mine', village: 'the Village', mountain: 'the Mountain', manor: 'the Manor', harbor: 'the Harbor', temple: 'the Temple' }; let arena = null, nextIn = 0;
  const draw = () => { const all = Object.keys(MAPS).filter((m) => !sim || m !== sim.world.id); return all[Math.floor(Math.random() * all.length)]; };
  let next = null, picked = null, folk = null; const rivals = () => folk || (folk = drawFolk()); const upcoming = () => next || (next = draw());      // a random map is drawn ahead of time, so that it can be made ready
  // Makes the next map ready a little each frame, along with everything else that will be needed later
  function getReady(dt) {
    const busy = mode === 'play' || mode === 'watch' || mode === 'intro'; view.tend(busy ? 2 : Math.max(mode === 'end' && nextIn < 4 ? 12 : 6, dt * 400));
    const id = picked || (mode === 'end' ? arena : next); if (id && !busy && !(net && net.match) && view.ready(id) && !getWorld(id).nav) { Bot.learn(getWorld(id)); mini.floor(getWorld(id), 0); return; }
    if (picked && view.ready(picked)) { picked = null; if (mode === 'menu' && save.map !== sim.world.id) newMatch(false); }
  }
  // Everything on the page that carries a team's color
  function dressUp() { view.cast(sim); const css = document.documentElement.style; for (const t of [0, 1]) { const f = TEAM[sim.kinds[t]]; css.setProperty('--c' + t, f.ui); css.setProperty('--h' + t, f.blood); } }
  function newMatch(human, level) {
    const side = human ? Math.floor(Math.random() * 2) : undefined, kinds = rivals(); folk = null;
    const slots = ['wizard', 'wizard', 'wizard', 'warrior', 'hunter', 'assassin'], shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    const roster = [0, 1].flatMap((team) => {
      const n = shuffle(FOLK[kinds[team]].bots);
      const list = slots.map((role, i) => ({ team, name: n[i], role }));      // shuffled names, so who gets which role is down to luck
      if (human && team === side) { const i = Math.floor(Math.random() * slots.length); list[i] = { team, name: save.name, role: slots[i], human: true }; }
      return list;
    });
    sim = new Sim(roster, (Math.random() * 1e9) | 0, arena || (save.map === 'random' ? upcoming() : save.map), kinds); next = picked = null; view.setWorld(sim.world); dressUp();
    if (level === undefined && mode === 'menu' && save.map === 'random') { view.prepare(upcoming(), rivals()); hum(upcoming()); } else { if (mode === 'menu') hum(sim.world.id); for (const k of rivals()) view.outfit(k); }
    me = human ? sim.players.findIndex((p) => p.human) : -1; myTeam = side;
    bots = sim.players.filter((p) => !p.human).map((p) => new Bot(sim, p.id, level || 'normal'));
    acc = 0; endAt = 0; killer = null; $('feed').textContent = ''; $('big').className = '';
    if (human) { const p = sim.players[me]; look.yaw = p.yaw; look.pitch = 0; sim.events.length = 0; goal = `Eliminate the three ${one(1 - myTeam)} ${ofTeam(1 - myTeam, 'wizards')}`; }
    lastHud = '';
  }

  // ---- Opening cinematic. Both teams stand in line at their own base while the camera passes, then it stops on the player.
  // The match has not begun: everyone is only posed, and put back where they were when the curtain falls.
  const ORDER = [5, 0, 3, 1, 4, 2], GAP = 1.95, shot = new THREE.Vector3(); let premiere = false, film3 = null;
  const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, drum = (deep) => { if (ac) { tone(deep ? 82 : 98, 40, 0.7, 0.5); hiss(220, 0.35, 0.3); } };
  function intro() {
    const teams = watching ? [0, 1] : [1 - myTeam, myTeam], w = sim.world, scenes = teams.map((team) => ({ team, time: calm ? 3.4 : 3.8 })); if (!watching) scenes.push({ team: myTeam, star: me, time: 4.6 });
    const kept = sim.players.map((p) => ({ ...p })), spots = [];
    for (const team of [0, 1]) sim.players.filter((p) => p.team === team).forEach((p, i) => { const k = ORDER.indexOf(i), z = w.zones[team], out = team ? -1 : 1, u = (k - 2.5) * GAP, x = -out * u, d = z.z + out * (0.7 - u * u * 0.035); spots[p.id] = { x, z: d, y: w.ground(x, d), yaw: team ? 0 : Math.PI, u, out }; });
    film3 = { scenes, kept, spots, at: -1, t: 0, run: 0, tags: [], show: new Array(12).fill(0), high: sim.players.map((p, i) => (Math.round(spots[i].u / GAP + 2.5) % 2 ? 0.55 : 0)) }; mode = 'intro'; clearInput(); $('hud').hidden = true; $('pause').hidden = true; $('intro').hidden = false; $('icard').hidden = true; document.body.style.cursor = watching || free ? '' : 'none'; last = performance.now();
    $('itags').innerHTML = sim.players.map((p) => `<div class="t${p.team} ${p.id === me ? 'you' : ''}"><span>${nameOf(p)}</span><b>${icon(p.role)}${cap(p.role)}</b></div>`).join(''); film3.tags = [...$('itags').children];
  }
  function curtain() {
    if (!film3) return; sim.players.forEach((p, i) => Object.assign(p, film3.kept[i])); film3 = null; $('intro').hidden = true; $('hud').hidden = false; for (const a of view.av) a.swing = 1;
    if (watching) { mode = 'watch'; last = performance.now(); document.body.style.cursor = ''; } else if (locked || free) enter(); else { mode = 'wait'; capture(); } if (net && net.match) net.ready(); lastHud = ''; hudT = 0; say(goal);
  }
  function film(dt) {
    const F = film3; F.run += dt; F.t += dt; if (F.at < 0 || F.t >= F.scenes[F.at].time) {
      if (F.at + 1 >= F.scenes.length) { curtain(); render(0); return; } F.at++; F.t = 0; const S = F.scenes[F.at], star = S.star !== undefined, p = star && sim.players[S.star]; drum(star);
      $('iname').hidden = star; $('iname').textContent = The(S.team); $('iname').className = 't' + S.team; $('icard').hidden = !star;
      if (star) { $('icard').innerHTML = `<h2 class="t${p.team}">${icon(p.role)}You are ${p.role === 'assassin' ? 'an' : 'a'} ${cap(p.role)}</h2><p>${INFO[p.role].text}</p>`; if (ac) { tone(392, 392, 0.5, 0.16, 'triangle'); tone(587, 587, 0.8, 0.14, 'triangle'); } }
    }
    const S = F.scenes[F.at], star = S.star !== undefined, u = F.t / S.time, w = sim.world, z = w.zones[S.team], out = S.team ? -1 : 1, tall = innerHeight > innerWidth, C = {};
    // Where the camera is, in the line's own terms: along it, in front of it, and what it looks at
    let along, front, high, aim, aimY;
    if (star) { const q = F.spots[S.star], k = ease(u * 1.6); along = q.u + (calm ? 0.9 : 1.7 - 1.0 * k); front = (tall ? 5 : 4.5) - (calm ? 1 : 1.15 * k); high = 1.35; aim = q.u + (tall ? 0 : 1.15); aimY = tall ? 0.75 : 1.15; }
    else if (calm) { along = aim = tall ? (Math.min(2, Math.floor(u * 3)) - 1) * 3.6 : 0; front = tall ? 5.2 : 6.6; high = 1.9; aimY = 1.2; }      // still shots, for people who prefer less motion
    else { const k = ease(u * 0.9 + 0.05), way = F.at % 2 ? -1 : 1; along = way * (-6 + 12 * k); front = (tall ? 5.4 : 4.5) - 0.5 * Math.sin(k * Math.PI); high = 1.75 - 0.25 * Math.sin(k * Math.PI); aim = way * (-4.4 + 8.8 * k); aimY = 1.25; }
    const X = (a) => -out * a, base = w.ground(X(aim), z.z), cx = X(along), cz = z.z + out * (0.7 + front), tx = X(aim) - cx, tz = z.z + out * 0.5 - cz, flat = Math.hypot(tx, tz);
    C.x = cx; C.z = cz; C.y = Math.max(base, w.ground(cx, cz)) + high; C.yaw = Math.atan2(-tx, -tz); C.pitch = Math.atan2(base + aimY - C.y, flat); C.me = -1; C.stage = true; C.team = undefined;
    // Each one shows what they can do as the camera comes by
    sim.players.forEach((p) => {
      const q = F.spots[p.id], on = p.team === S.team, d = Math.abs(q.u - aim), pose = !on ? 0 : star ? (p.id === S.star ? ease((F.t - 0.5) / 0.9) : 0) : ease(1.35 - d * 0.62), k = star && p.id === S.star ? 1.3 : 0;
      p.x = p.px = q.x - 0; p.y = p.py = q.y; p.z = p.pz = q.z + q.out * k; p.vx = p.vy = p.vz = 0; p.grounded = true; p.protect = p.cloak = 0; const face = Math.atan2(-(C.x - p.x), -(C.z - p.z)), turn = Math.atan2(Math.sin(face - q.yaw), Math.cos(face - q.yaw)); p.yaw = p.pyaw = q.yaw + Math.max(-0.45, Math.min(0.45, turn)) * pose; p.pitch = 0;
      p.charge = p.role === 'warrior' ? 0 : pose > 0.02 ? pose : 0; p.hold = p.charge * 3; if (p.role === 'warrior') p.shielding = !star && pose > 0.45;
    });
    eye.x = C.x; eye.y = C.y; eye.z = C.z; earYaw = C.yaw; view.draw(sim, 1, dt, C);
    // Each name has one fixed place above its owner's head, every second one a little higher so that neighbours don't touch
    const W2 = innerWidth, H2 = innerHeight;
    F.tags.forEach((el, i) => {
      const p = sim.players[i], me2 = star && i === S.star, d = Math.hypot(p.x - C.x, p.z - C.z); shot.set(p.x, p.y + (TEAM[p.kind].tall[p.role === 'wizard' ? 0 : 1] - 0.15) + (star ? 0 : F.high[i]), p.z).project(view.cam);
      const see = me2 || (p.team === S.team && !star && shot.z < 1 && Math.abs(shot.x) < 1.04), size = Math.max(0.72, Math.min(1.1, 5 / d)), a = F.show[i] = F.t === 0 ? +see : F.show[i] + (see - F.show[i]) * Math.min(1, dt * 11);
      if (F.t === 0) el.classList.toggle('solo', me2);
      el.style.opacity = a; el.style.visibility = a > 0.01 ? 'visible' : 'hidden'; if (a > 0.01) el.style.transform = `translate(${((shot.x + 1) / 2 * W2).toFixed(1)}px,${((1 - shot.y) / 2 * H2).toFixed(1)}px) translate(-50%,-100%) scale(${size.toFixed(3)})`;
    });
    $('ifade').style.opacity = Math.max(1 - F.t / 0.35, (F.t - S.time + 0.3) / 0.3, 0).toFixed(2);
  }

  // ---- Pointer lock, with free-mouse steering where the browser refuses it
  const canvas = $('c'); let locked = false, free = false, everLocked = false, edge = 0, edgeY = 0;
  function capture() {
    if (free) return enter();
    const fail = () => { if (locked) return; if (everLocked || (net && net.match && !(navigator.userActivation && navigator.userActivation.isActive))) { pause(); return; } free = true; enter(); };
    try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(fail); } catch (e) { fail(); }
    setTimeout(() => { if (!locked && mode === 'wait') fail(); }, 900);
  }
  function enter() { if (premiere) { premiere = false; intro(); return; } mode = 'play'; $('pause').hidden = true; document.body.style.cursor = free ? 'crosshair' : 'none'; last = performance.now(); }
  function clearInput() { for (const k in keys) keys[k] = false; mouse.l = mouse.r = mouse.lHit = mouse.rHit = jumpHit = false; edge = edgeY = 0; }
  function pause() {
    if (mode !== 'play' && mode !== 'wait') return;
    if (sim.over && !(net && net.match)) return;
    mode = 'pause'; clearInput(); $('board').hidden = true; $('pause').hidden = false; document.body.style.cursor = ''; if (locked) document.exitPointerLock(); $('resume').focus();
  }
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (locked) { everLocked = true; if (mode === 'wait' || mode === 'pause') enter(); } else if (mode === 'intro' && !free && !watching) { curtain(); pause(); } else if (mode === 'play' && !free && !choosing) pause();
  });
  document.addEventListener('mousemove', (e) => {
    if (mode !== 'play') return;
    if (!locked && !free) return;
    const k = 0.0022 * save.sens;
    look.yaw -= e.movementX * k; look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - e.movementY * k));
    sway.x = Math.max(-0.05, Math.min(0.05, sway.x - e.movementX * 0.0004)); sway.y = Math.max(-0.05, Math.min(0.05, sway.y + e.movementY * 0.0004));
    if (free) { const f = (v, n) => v < n * 0.08 ? 1 : v > n * 0.92 ? -1 : 0; edge = f(e.clientX, innerWidth); edgeY = f(e.clientY, innerHeight); }
  });
  document.addEventListener('mousedown', (e) => {
    if (mode !== 'play' || e.target.closest('button')) return; e.preventDefault();
    if (!locked && !free && !choosing) { capture(); return; }
    if (e.button === 0) mouse.l = mouse.lHit = true; if (e.button === 2) mouse.r = mouse.rHit = true;
  });
  document.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  document.addEventListener('contextmenu', (e) => { if (mode !== 'menu') e.preventDefault(); });
  window.addEventListener('blur', () => { clearInput(); if (mode === 'play') pause(); });
  document.addEventListener('keydown', (e) => {
    if (mode === 'intro') { if (['Space', 'Enter', 'Escape'].includes(e.code) && !e.repeat) { e.preventDefault(); curtain(); } return; }
    if (mode === 'watch') { watchKey(e); return; }
    if (mode === 'gallery') { if (e.code === 'Escape') toMenu(); return; }
    if (mode === 'menu') return;
    if (e.code === 'Tab') { e.preventDefault(); if (mode === 'play') { keys.Tab = true; } return; }
    if (e.code === 'Escape' && mode === 'play') { pause(); return; }
    if (mode !== 'play') return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.code === 'Space' && !e.repeat) jumpHit = true;
    keys[e.code] = true;
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (n >= 0) choose(SOLDIERS[n]);
  });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });

  function command() {
    const c = sim.cmd[me], on = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    c.fwd = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'); c.right = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
    c.yaw = look.yaw; c.pitch = look.pitch; c.jump = !!keys.Space || jumpHit;
    c.primary = mouse.l || mouse.lHit; c.secondary = mouse.r || mouse.rHit;
    mouse.lHit = mouse.rHit = jumpHit = false;      // quick clicks between ticks still count
  }

  // ---- Watching a bot match
  let watching = false; const W = { id: 0, view: 'follow', speed: 1, dy: 0, dp: 0, yaw: 0, zoom: 1, ox: 0, oz: 0, oyaw: 0.7, opitch: -0.75, scores: false, drag: null };
  const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  function watch(auto) {
    if (auto !== true) { arena = null; readForm(); } audioOn(); newMatch(false, save.level); clearInput(); sim.events.length = 0; watching = true; lastHud = '';
    Object.assign(W, { id: 0, dy: 0, dp: 0, yaw: sim.players[0].yaw, zoom: 1, ox: 0, oz: 0, scores: false });
    $('menu').hidden = $('end').hidden = true; $('hud').hidden = false; document.body.classList.add('watching'); document.body.style.cursor = '';
    $('board').hidden = true; $('hurt').style.opacity = $('dir').style.opacity = $('cloaked').style.opacity = 0;
    setView(W.view); goal = `Watching ${team(0)} vs. ${team(1)}`; if (document.activeElement) document.activeElement.blur(); intro();
  }
  function setView(v) { W.view = v; W.dy = W.dp = 0; document.querySelectorAll('#wview button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v)); hudT = 0; }
  function stepTo(n) { W.id = (W.id + n + 12) % 12; W.dy = W.dp = 0; W.yaw = sim.players[W.id].yaw; if (W.view === 'over') setView('follow'); hudT = 0; }
  function setSpeed() { W.speed = W.speed === 1 ? 2 : W.speed === 2 ? 0.5 : 1; $('wspeed').textContent = `Speed ${W.speed}x`; }
  $('wprev').onclick = () => stepTo(-1); $('wnext').onclick = () => stepTo(1); $('wspeed').onclick = setSpeed;
  $('wscore').onclick = () => { W.scores = !W.scores; hudT = 0; };
  $('wview').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) setView(b.dataset.v); };
  canvas.addEventListener('pointerdown', (e) => { if (mode === 'watch') { W.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', (e) => {
    const d = W.drag; if (mode !== 'watch' || !d || d.id !== e.pointerId) return;
    const x = (e.clientX - d.x) * 0.006, y = (e.clientY - d.y) * 0.004; d.x = e.clientX; d.y = e.clientY;
    if (W.view === 'over') { W.oyaw += x; W.opitch = Math.max(-1.45, Math.min(-0.2, W.opitch - y)); }
    else if (W.view === 'eyes') { W.dy = Math.max(-2.4, Math.min(2.4, W.dy + x)); W.dp = Math.max(-1.4, Math.min(1.4, W.dp + y)); }
    else if (W.view === 'follow') { W.dy += x; W.dp = Math.max(-1, Math.min(0.35, W.dp - y)); }
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { W.drag = null; });
  canvas.addEventListener('wheel', (e) => { if (mode === 'watch') { e.preventDefault(); W.zoom = Math.max(0.5, Math.min(2.2, W.zoom * Math.exp(e.deltaY * 0.001))); } }, { passive: false });
  function watchKey(e) {
    if (e.code === 'Escape') toMenu(); else if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) $('wscore').click(); }
    else if (e.code === 'ArrowLeft') stepTo(-1); else if (e.code === 'ArrowRight') stepTo(1);
    else if (e.code === 'KeyV') setView({ follow: 'eyes', eyes: 'over', over: 'follow' }[W.view]);
    else keys[e.code] = true;
  }
  const watchedEyes = () => (watching && W.view === 'eyes' && sim.players[W.id].alive ? W.id : -1);
  function watchCam(a, dt) {
    const p = sim.players[W.id], x = p.px + (p.x - p.px) * a, y = p.py + (p.y - p.py) * a, z = p.pz + (p.z - p.pz) * a, id = watchedEyes();
    let c;
    if (W.view === 'over') {
      const k = (n) => (keys[n] ? 1 : 0), f = k('KeyW') - k('KeyS'), r = k('KeyD') - k('KeyA'), s = Math.sin(W.oyaw), q = Math.cos(W.oyaw);
      W.ox = Math.max(2 - sim.world.w, Math.min(sim.world.w - 2, W.ox + (-s * f + q * r) * dt * 24)); W.oz = Math.max(2 - sim.world.l, Math.min(sim.world.l - 2, W.oz + (-q * f - s * r) * dt * 24));
      const d = 46 * W.zoom * (sim.world.ceil || sim.world.up ? 1.25 : 1), h = Math.cos(W.opitch) * d;
      c = { x: W.ox + s * h, y: 2 - Math.sin(W.opitch) * d, z: W.oz + q * h, yaw: W.oyaw, pitch: W.opitch, me: -1 };
    } else {
      W.yaw = turnTo(W.yaw, p.yaw, dt * (id >= 0 ? 16 : 5));
      if (id >= 0) {
        if (p.grounded && !calm) bob += Math.hypot(p.vx, p.vz) * dt * 2.1; sway.x = sway.y = 0;
        if (!W.drag) { const k = Math.pow(0.02, dt); W.dy *= k; W.dp *= k; }       // eases back after a drag
        c = { x, y: y + EYE, z, yaw: W.yaw + W.dy, pitch: Math.max(-1.5, Math.min(1.5, p.pitch + W.dp)), me: id, team: p.team, bob, sway };
      } else {
        const yaw = W.yaw + W.dy, pitch = -0.25 + W.dp, d = 5.2 * W.zoom, h = Math.cos(pitch) * d, cy = y + 1.9;
        const tx = x + Math.sin(yaw) * h, low = sim.world.below(x, y, z), ty = Math.min(low && y < -2.5 ? G.DEEP.roof - 0.3 : sim.world.ceil ? sim.world.ceil - 0.4 : 99, Math.max(cy - Math.sin(pitch) * d, sim.world.floorAt(x, y, z) + 0.6, sim.world.deep(x, z) ? -0.9 : -99, p.fell && p.safe ? p.safe.y + 2 : -99)), tz = z + Math.cos(yaw) * h, hit = sim.world.segHit(x, cy, z, tx, ty, tz, 0.25), k = hit < 0 ? 1 : Math.max(0.12, hit - 0.04);
        c = { x: x + (tx - x) * k, y: cy + (ty - cy) * k, z: z + (tz - z) * k, yaw, pitch, me: -1 };
      }
    }
    eye.x = c.x; eye.y = c.y; eye.z = c.z; earYaw = c.yaw; view.draw(sim, a, dt, c);
  }
  // Only touches the page when something on it has changed
  const written = {}, write = (id, html) => { if (written[id] !== html) { written[id] = html; $(id).innerHTML = html; } };
  function watchHud(dt) {
    const p = sim.players[W.id], id = watchedEyes();
    bigT -= dt; if (bigT <= 0) $('big').className = '';
    document.body.classList.toggle('eyes', id >= 0); $('cloaked').style.opacity = id >= 0 && p.alive && p.cloak > 0 ? 1 : 0; hurtT = id >= 0 ? Math.max(0, hurtT - dt * 1.8) : 0; $('hurt').style.opacity = hurtT * 0.6;
    ring(id >= 0 ? p.charge : 0); souls(id >= 0 ? p : null, dt);
    if ((hudT -= dt) > 0) return; hudT = 0.1;
    score(); zoneHud(); fitHud(); fitFeed();
    write('wt', `<b class="t${p.team}">${icon(p.role)}<span>${nameOf(p)}</span></b><small>${!p.alive ? `Respawning in ${Math.ceil(p.respawn)} s` : `${cap(p.role)}, ${p.hp + (p.aura ? 1 : 0)} health${p.cloak > 0 ? ', cloaked' : ''}`}</small>`);
    $('wscore').setAttribute('aria-pressed', W.scores); $('board').hidden = !W.scores; if (W.scores) write('board', board());
  }

  // ---- HUD
  let deadFor = 0, slain = '', lastHud = '', choosing = false, bigT = 0, hurtT = 0, dirT = 0, hudT = 0;
  // Words in [[0:...]] or [[1:...]] take that team's color
  const paint = (t) => esc(t).replace(/\[\[([01]):(.+?)\]\]/g, '<span class="t$1">$2</span>'), ofTeam = (t, w) => `[[${t}:${w}]]`, team = (t) => ofTeam(t, folkOf(t).name), one = (t, up) => ofTeam(t, up ? cap(folkOf(t).one) : folkOf(t).one);
  function say(t) { $('big').innerHTML = paint(t); $('big').className = 'on'; bigT = 3; }
  const findHelp = () => `Find a ${ofTeam(myTeam, 'wizard')} or your ${ofTeam(myTeam, 'Wellspring')}`;
  function board() {
    const col = (t) => `<table><tr><th class="t${t}"><b>${folkOf(t).name}</b></th><th>Kills</th><th>Wizards</th><th>Deaths</th></tr>` + sim.players.filter((p) => p.team === t).sort((a, b) => b.wizardKills - a.wizardKills || b.kills - a.kills)
      .map((p) => `<tr class="${p.id === me ? 'me' : ''} ${p.alive ? '' : 'no'}"><td class="t${t}${mode === 'end' && votes() && votes().ids.includes(p.id) ? ' set' : ''}">${icon(p.role)}<span>${nameOf(p)}</span></td><td>${p.kills}</td><td>${p.wizardKills}</td><td>${p.deaths}</td></tr>`).join('') + '</table>';
    return `<div class="tabs">${col(0)}${col(1)}</div>`;
  }
  // The word for how someone was brought down
  const fate = (e) => (e.how === 'fall' ? 'Pushed' : e.own ? 'Countered' : e.move === 'stab' || e.move === 'jab' ? 'Stabbed' : e.move === 'kill' ? 'Assassinated' : e.how === 'arrow' ? 'Shot' : ['missile', 'blast', 'wizard'].includes(e.how) ? 'Blasted' : 'Slain');
  // Kill messages: the newest on top, level with the wizards' symbols, pushing the others down. Only three stay.
  function announce(d) {
    const f = $('feed'), was = [...f.children].map((q) => [q, q.offsetTop]); f.prepend(d); fitFeed(true);
    if (!calm && d.animate) { for (const [q, y] of was) q.animate([{ transform: `translateY(${y - q.offsetTop}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); d.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); }
    const fade = (q) => { if (q.fading) return; q.fading = true; q.classList.add('out'); setTimeout(() => { q.remove(); fitFeed(true); }, 450); };
    [...f.children].filter((q) => !q.fading).slice(3).forEach(fade); setTimeout(() => fade(d), 7000);
  }
  // Beside the top row if there is room, shrunk to fit if need be; on very narrow screens below it
  let feedKey = ''; function fitFeed(now) {
    const f = $('feed'); if (!f.children.length) { feedKey = ''; return; } const held = !$('zone').hidden, key = innerWidth + 'x' + innerHeight + held; if (!now && key === feedKey) return; feedKey = key;
    const top = +getComputedStyle($('hud')).getPropertyValue('--top') || 1, row = $('score').getBoundingClientRect(), want = 0.85 * top, fits = (innerWidth - row.right - 30) / Math.max(1, f.offsetWidth), one = f.firstElementChild.offsetHeight;
    const beside = fits > 0.5 && innerWidth >= 860, k = beside ? Math.min(want, fits) : Math.min(want, (innerWidth - 32) / Math.max(1, f.offsetWidth)); f.style.transform = `scale(${k.toFixed(3)})`; f.style.top = (beside ? Math.max(8, (row.top + row.bottom) / 2 - one * k / 2) : (held ? $('zone').getBoundingClientRect().bottom : row.bottom) + 8).toFixed(1) + 'px';
  }
  function onEvent(e) {
    if (e.t === 'kill') {
      const v = sim.players[e.id], k = sim.players[e.by], gone = e.how === 'drain', d = document.createElement('div');
      if (e.wizard) d.className = 'wz';
      const [what, art] = MOVES[e.alone ? (gone ? 'drain' : 'fall') : e.move] || MOVES.stab, sign = `<svg class="i" viewBox="0 0 24 24" role="img" aria-label="${e.alone ? '' : 'by '}${what}">${art}</svg>`, badge = (p) => `<svg class="i c t${p.team}" viewBox="0 0 24 24" role="img" aria-label="${p.role}"><path d="${ICONS[p.role]}"/></svg>`, fallen = nameOf(v) + badge(v);
      d.innerHTML = e.alone ? `${fallen}${sign}${gone ? 'faded away' : 'fell'}` : `${badge(k)}${nameOf(k)}${sign}${fallen}${e.how === 'fall' ? ' off the edge' : ''}`; if (e.limbo) d.innerHTML += '<em>will return</em>';
      announce(d);
      if (e.id === me) { killer = e.alone ? null : k; ending = gone ? paint(`Your health ran out. Souls and the enemy ${ofTeam(1 - myTeam, 'Wellspring')} keep a ${ofTeam(myTeam, 'wizard')} going`) : e.how === 'fall' ? (e.alone ? 'You fell' : '') : ''; verb = fate(e); }
      if (e.limbo) say(e.id === me ? `You're not lost. You'll return as a ${ofTeam(v.team, 'wizard')}` : `${watching ? one(v.team, true) : v.team === myTeam ? 'Our' : 'Their'} ${ofTeam(v.team, 'wizard')} fell in ${watching ? 'the' : v.team === myTeam ? 'their' : 'our'} ${ofTeam(1 - v.team, 'Wellspring')}. He will return`);
      if (e.wizard && !sim.over) { const n = sim.wizardsLeft(v.team); say(`${watching ? one(v.team, true) + ` ${ofTeam(v.team, 'wizard')} down` : v.team === myTeam ? `We lost a ${ofTeam(v.team, 'wizard')}` : `Enemy ${ofTeam(v.team, 'wizard')} down`}. ${n} left`); }
    }
    if ((e.t === 'hit' || e.t === 'block' || e.t === 'reflect') && e.by === (watching ? watchedEyes() : me) && e.id !== me) {
      const m = $('mark'); m.setAttribute('class', ''); void m.getBoundingClientRect();
      m.setAttribute('class', e.t !== 'hit' ? '' : sim.players[e.id].alive ? 'on' : 'on kill');
    }
    if (watching && (e.t === 'hit' || e.t === 'drain') && e.id === watchedEyes()) hurtT = e.t === 'hit' ? 1 : 0.35;
    if (e.t === 'hit' && e.id === me) { hurtT = 1; dirT = 1; const b = sim.players[e.by]; dirFrom = Math.atan2(-(b.x - eye.x), -(b.z - eye.z)); if (e.how === 'fall') dirT = 0; }
    if (e.t === 'drain' && e.id === me) hurtT = Math.max(hurtT, 0.35);
    if (e.t === 'bump' && e.id === me) hurtT = Math.max(hurtT, 0.25);
    if (e.t === 'spawn' && e.id === me) { const p = sim.players[me]; look.yaw = p.yaw; look.pitch = 0; mouse.l = mouse.r = false; }
    if (e.t === 'zone') { const wz = ofTeam(e.team, 'wizard'), ws = ofTeam(1 - e.team, 'Wellspring'); say(watching ? `The ${team(e.team)} are in the ${one(1 - e.team)} ${ws}` : e.team === myTeam ? `We hold their ${ws}. Protect our ${wz}` : `Enemy ${wz} in our ${ws}`); };
    if (e.t === 'zoneclear' && !sim.over) { const ws = ofTeam(1 - e.team, 'Wellspring'); say(watching ? `${ws} cleared` : e.team === myTeam ? `We lost their ${ws}` : `Our ${ws} is safe`); };
    if (e.t === 'shatter' && e.id === me) say(`Your shield shattered. ${findHelp()}`);
    if (e.t === 'soulheal' && e.id === soulId && e.id !== (watching ? watchedEyes() : me)) soulHeal = 0.7;
    if (e.t === 'soulheal' && e.id === (watching ? watchedEyes() : me)) { soulHeal = 0.7; if (e.extra && !watching) say(e.again ? 'Bonus life renewed' : 'Bonus life gained'); }
    if (e.t === 'drop' && e.id === me) say(`Missed! Your dagger broke on the ground. ${findHelp()}`);
    if (e.t === 'snap' && e.id === me) say(`Your dagger shattered. ${findHelp()}`);
    if (e.t === 'empty' && e.id === me) say(`Out of arrows. ${findHelp()}`);
    if (e.t === 'over') { endAt = sim.time + 2.4; $('big').className = ''; bigT = 0; verdict(); conduct(); }
  }
  // How the battle ended, large in the middle of the screen: in the winners' color, or dark gray with a pale edge for a defeat
  function verdict() { const el = $('finale'), won = watching || sim.winner === myTeam; el.innerHTML = watching ? `<span>${paint(`The ${team(sim.winner)} win`)}</span>` : won ? 'Victory' : 'Defeat'; el.className = (won ? '' : 'lost') + (watching ? ' seen' : ''); el.style.color = won ? TEAM[sim.kinds[sim.winner]].ui : ''; el.hidden = false; }
  let dirFrom = 0;
  function choose(role) { const p = sim && sim.players[me]; if (p && !p.alive) { if (sim.choose(me, role) && net && net.match) net.choose(role); hudT = 0; } }

  // Souls: a wizard's own, or for a soldier those of the wizard who would get one from a kill made here. They turn gold while the bonus life lasts, when three more only renew it
  let left = ''; let soulShown = '', soulHeal = 0, soulId = -1;
  function souls(p, dt) {
    soulHeal = Math.max(0, soulHeal - dt); const el = $('souls'), w = !p || !p.alive || sim.over ? null : p.role === 'wizard' ? p : sim.soulFor(p);
    el.hidden = !w; if (!w) { soulShown = ''; soulId = -1; return; }
    if (soulId !== w.id) { soulHeal = 0; soulShown = ''; soulId = w.id; }
    const gold = w.aura && w.hp >= ROLES.wizard.hp, n = soulHeal > 0 ? RULES.souls : w.souls, key = [n, gold, soulHeal > 0, w === p].join(); if (key === soulShown) return;
    const was = soulShown ? +soulShown[0] : n; soulShown = key; el.style.setProperty('--sc', gold ? '#ffffff' : TEAM[w.kind].soul); el.querySelector('b').innerHTML = w === p ? '' : nameOf(w); el.querySelector(':scope > span').textContent = gold ? 'Souls to renew bonus life' : 'Souls'; el.classList.toggle('heal', soulHeal > 0);
    el.setAttribute('aria-label', `${w === p ? '' : w.name + ': '}${n} of ${RULES.souls} souls${gold ? '. Three more renew the bonus life' : ''}`); [...el.querySelectorAll('i')].forEach((o, i) => { o.className = i < n ? (i >= was ? 'on new' : 'on') : ''; });
  }
  // The bottom of the screen is drawn at one and a half times its base size, or less on a small screen
  let bigKey = '', grew = true; const sized = window.ResizeObserver && new ResizeObserver(() => { grew = true; }); if (sized) sized.observe($('stat'));      // measuring the page is slow, so only when it has changed
  function fitHud() {
    const k = innerWidth + 'x' + innerHeight, el = $('stat'); if (k === bigKey && !grew) return; grew = !sized; if (k === bigKey && el.offsetHeight === fitHud.h) return; bigKey = k; fitHud.h = el.offsetHeight;
    $('hud').style.setProperty('--big', (0.75 * Math.max(1, Math.min(2, innerWidth / 650, innerHeight * 0.66 / Math.max(200, el.offsetHeight)))).toFixed(3));
  }
  function ring(wind) { $('ring').setAttribute('stroke-dasharray', `${wind * 100} 100`); $('ring').style.stroke = wind >= 1 ? '#ffd968' : '#fff'; $('ring').style.opacity = $('ring0').style.opacity = wind > 0 ? 1 : 0; }
  function score() {
    const m = Math.floor(sim.time / 60), s = String(Math.floor(sim.time % 60)).padStart(2, '0'); write('clock', m + ':' + s);
    const off = (t) => sim.players.filter((p) => p.team === t && p.limbo && !p.alive).length, key = [sim.wizardsLeft(0), sim.wizardsLeft(1), off(0), off(1)].join(); if (key === lastScore && $('w0').innerHTML) return; lastScore = key;
    for (const t of [0, 1]) { const n = sim.wizardsLeft(t), a = [0, 1, 2].map((i) => `<span class="${i < n - off(t) ? '' : i < n ? 'limbo' : 'out'}">${icon('wizard')}</span>`).join(''); $('w' + t).innerHTML = t ? a + folkOf(1).name : folkOf(0).name + a; $('w' + t).setAttribute('aria-label', `${folkOf(t).name}: ${n} wizards left`); }
  }
  let lastScore = '';
  function zoneHud() {
    const o = sim.occ, on = !!o; $('zone').hidden = !on; $('hud').classList.toggle('held', on); if (!on) return;
    const us = watching ? null : o.team === myTeam;
    $('zt').textContent = `${o.left.toFixed(1)} s`; $('zb').style.transform = `scaleX(${Math.min(1, o.left / (o.full || 1)).toFixed(3)})`;
    $('zs').textContent = watching ? `${folkOf(o.team).name} hold the ${folkOf(1 - o.team).one} Wellspring and can't respawn` : us ? "until we win. Our team can't respawn" : "until they win. Drive their wizards out. We respawn at their base";
  }
  // Teammates within healing range (9 m)
  let lastMates = '';
  function mates(p) {
    // Wizards first, then soldiers, each in team order, so nobody's name jumps around
    const list = p.alive ? sim.players.filter((o) => o !== p && o.team === p.team && o.alive && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < RULES.auraRadius).sort((a, b) => (a.role === 'wizard' ? 0 : 1) - (b.role === 'wizard' ? 0 : 1) || a.id - b.id) : [];
    const html = list.map((o) => `<div class="t${o.team}">${icon(o.role)}<span>${nameOf(o)}</span><p>${Array.from({ length: ROLES[o.role].hp }, (_, i) => `<i class="${i < o.hp ? 'on' : ''}"></i>`).join('')}${o.aura ? '<i class="au"></i>' : ''}</p></div>`).join('');
    if (html !== lastMates) { lastMates = html; $('mates').innerHTML = html; }
  }
  function hud(dt) {
    const p = sim.players[me], R = ROLES[p.role], hudEl = $('hud');
    bigT -= dt; if (bigT <= 0) $('big').className = '';
    hurtT = Math.max(0, hurtT - dt * 1.8); $('hurt').style.opacity = hurtT * 0.6 + (p.alive && p.hp === 1 ? 0.18 : 0);
    dirT = Math.max(0, dirT - dt); $('dir').style.opacity = Math.min(1, dirT * 2); $('dir').style.transform = `rotate(${look.yaw - dirFrom}rad)`;
    $('cloaked').style.opacity = p.cloak > 0 ? 1 : 0;
    ring(p.charge); souls(p, dt);

    if ((hudT -= dt) > 0) return; hudT = 0.06;
    hudEl.style.setProperty('--tc', TEAM[p.kind].blood);
    const ab = [];
    const wind = (idle, full) => (p.charge >= 1 ? full : p.charge > 0 ? 'charging' : idle), sec = (n) => Math.ceil(n) + ' s', tenths = (n) => (Math.ceil(n * 10 - 0.001) / 10).toFixed(1) + ' s';
    if (p.role === 'wizard') { ab.push(p.cast > 0 ? ['Magic wave', p.charge, p.charge >= 1 ? 'left click' : 'charging'] : ['Magic Missile', p.charge, wind('left click', 'full power')]); ab.push(['Magic shield', p.shieldCd ? 1 - p.shieldCd / p.shieldMax : Math.min(1, p.cast / RULES.wizardShieldTime), p.shieldCd ? sec(p.shieldCd) : p.shielding ? 'up' : p.cast > 0 ? 'forming' : 'hold right']); }
    if (p.role === 'warrior') { const wait = [1 - p.pushCd / RULES.pushRecharge, p.pushCd ? tenths(p.pushCd) : p.broken ? 'right click' : 'left click']; ab.push(p.shielding ? ['Shield bash', ...wait] : ['Swipe', p.charge, wind('hold left', 'release')]); if (p.broken) ab.push(['Shove', ...wait]); ab.push(['Shield', p.broken ? 0 : p.shieldCd ? 1 - p.shieldCd / p.shieldMax : 1, p.broken ? 'broken' : p.shieldCd ? sec(p.shieldCd) : p.shielding ? 'up' : 'hold right']); }
    if (p.role === 'hunter') { ab.push(['Arrows', p.arrows / RULES.arrows, p.arrows + ' of ' + RULES.arrows]); ab.push([p.arrows > 0 ? 'Arrow stab' : 'Shove', 1 - p.pushCd / RULES.pushRecharge, p.pushCd ? tenths(p.pushCd) : 'right click']); }
if (p.role === 'assassin') {
      const veiled = sim.veiled(p), hand = (name, cd, key) => [name, 1 - cd / RULES.pushRecharge, cd ? tenths(cd) : key];
      if (p.broken) { if (veiled) ab.push(hand('Left shove', p.pushCd, 'left click'), hand('Right shove', p.rightCd, 'right click')); else ab.push(hand('Shove', p.rightCd, 'left click')); }
      else { ab.push(['Killing stab', p.charge, wind('hold left', 'release')]); if (veiled && !(p.charge > 0)) ab.push(hand('Shove', p.pushCd, 'right click')); }
      ab.push(p.charge > 0 ? ['Cancel', 0, 'right click'] : ['Cloak', p.cloak > 0 ? p.cloak / RULES.cloakTime : p.cloakCd ? 1 - p.cloakCd / RULES.cloakRecharge : 1, p.cloak > 0 ? (p.nearWizard && p.cloak < RULES.cloakTime ? 'refilling ' : 'active ') + sec(p.cloak) : p.cloakCd ? sec(p.cloakCd / sim.cloakPace(p)) : 'right click']);
    }
    write('abil', ab.map(([n, f, t]) => `<div><i style="transform:scaleX(${f.toFixed(3)})"></i><span>${n}</span><b>${t}</b></div>`).join(''));
    score(); zoneHud(); fitHud(); fitFeed();
    // A wizard's last full segment empties as the next loss draws near, just as bonus health does
    const waning = p.role === 'wizard' && p.alive && !p.aura && !sim.over && !sim.inZone(p, 1 - p.team); if (waning) $('hp').style.setProperty('--life', p.drain / RULES.drainTime);
    const key = [p.role, p.hp, p.aura, p.nearWizard, sim.wizardsLeft(0), sim.wizardsLeft(1), p.alive, p.broken, sim.careStep(p), p.supply, p.arrows < RULES.arrows, waning, p.swim].join();
    mates(p); if (p.aura) $('hp').style.setProperty('--left', p.auraT / RULES.bonusTime);
    if (key !== lastHud) {
      lastHud = key;
      $('who').innerHTML = `<span class="t${p.team}">${icon(p.role)}</span>${cap(p.role)}`;
      $('hp').classList.toggle('many', R.hp > 4); $('hp').innerHTML = Array.from({ length: R.hp }, (_, i) => `<i class="${i < p.hp ? 'on' : ''}${waning && i === p.hp - 1 ? ' wane' : ''}"></i>`).join('') + (p.aura ? '<i class="au"></i>' : '') + (p.aura || waning ? `<b class="${p.aura ? 'au' : ''}"></b>` : ''); left = '';
      $('near').textContent = p.swim ? 'Swim to a ladder to climb out' : p.role === 'wizard' || !p.alive ? '' : p.nearWizard ? { shield: 'Wizard is mending your shield', dagger: 'Wizard is restoring your dagger', health: 'Wizard is healing you', bonus: 'Wizard is giving you bonus health' }[sim.careStep(p)] || 'Your wizard keeps you healthy' : p.supply && p.broken ? (p.role === 'assassin' ? 'Your Wellspring is restoring your dagger' : 'Your Wellspring is mending your shield') : p.supply && p.role === 'hunter' && p.arrows < RULES.arrows ? 'Your Wellspring is refilling your arrows' : p.broken ? (p.role === 'assassin' ? 'No dagger. Find a wizard or your Wellspring' : 'Shield broken. Find a wizard or your Wellspring') : '';
    }
    // Seconds until the bonus health, or a wizard's next health, is gone
    { const el = $('hp').querySelector('b'), t = el ? String(Math.max(1, Math.ceil(p.aura ? p.auraT : p.drain))) : ''; if (t !== left) { left = t; if (el) el.textContent = t; } }
    // Respawn screen
    const down = !p.alive && !sim.over && mode === 'play';
    if (down !== choosing) {
      choosing = down; $('dead').hidden = !down; $('hud').classList.toggle('down', down);
      if (down) {
        $('dt').innerHTML = ending || (killer ? `${verb} by ${nameOf(killer)}` : 'You died');         $('classes').innerHTML = SOLDIERS.map((r, i) => `<button type="button" class="card" data-r="${r}">${icon(r)}${i + 1}. ${cap(r)}<small>${INFO[r].short}</small></button>`).join('');
        if (p.role === 'wizard') choose(sim.rarest(p)); if (free) document.body.style.cursor = '';
      } else if (free) document.body.style.cursor = 'crosshair';
    }
    const over = down && !!siege(); $('dead').classList.toggle('siege', over); const back = !!p.limbo, open = !back && SOLDIERS.some((r) => r !== sim.claim(p) && sim.free(p, r));
    if (down && !over) { const t = ending || (killer ? `${verb} by ${nameOf(killer)}` : 'You died'); if (slain !== t) { slain = t; $('dt').innerHTML = t; } }
    if (!down || over) slain = '';
    if (down) {
      const pick = sim.claim(p), blocked = sim.occ && sim.occ.team === p.team;
      document.querySelectorAll('#classes .card').forEach((b) => {
        const r = b.dataset.r, sel = r === pick; b.classList.toggle('on', sel); b.disabled = !sim.free(p, r);
        const t = sel ? (open ? 'Your pick' : 'Your class') : INFO[r].short, m = b.querySelector('small'); if (m.textContent !== t) m.textContent = t;
      });
      $('classes').style.display = back ? 'none' : '';
      write('dsub', paint(back ? `You fell in their ${ofTeam(1 - p.team, 'Wellspring')}, so you are not lost. You return as a ${ofTeam(p.team, 'wizard')} with ${p.entry} health` : open ? 'Choose your soldier for the next life' : `You're the only ${cap(pick)} on your team, so you return as one`));
      { const wz = ofTeam(p.team, 'wizard'), ws = ofTeam(1 - p.team, 'Wellspring'); write('dwait', paint(back && blocked ? `You return once no ${wz} of ours is in their ${ws}` : blocked ? `Respawns are off while our ${wz} holds their ${ws}` : `${open ? 'Press 1, 2 or 3. ' : ''}Back in ${Math.ceil(p.respawn)} s`)); }
    }
    $('board').hidden = !keys.Tab; if (keys.Tab) write('board', board());
  }
  $('classes').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) choose(b.dataset.r); });

  // ---- Frame loop
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; if (!awake && !(awake = view.awake(sim))) return;
    advance(dt);
  }
  let awake = false;
  // The seconds until the next match, and its music dying away with the last of them. Infinity: nobody is waiting for a clock
  let lastCount = ''; function countdown(left) {
    const on = left < 1e6, n = on ? String(Math.max(0, Math.ceil(left))) : ''; $('ncount').hidden = !on; if (music) music.ebb(left <= 4 ? Math.max(0.1, left) : 0); if (n === lastCount) return; lastCount = n; if (!on) return;
    $('ncount').textContent = n; if (!calm && $('ncount').animate) $('ncount').animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); if (ac && left > 0 && left <= 3) tone(440, 440, 0.12, 0.12, 'triangle');
  }
  // Online, who is ready for the next match: { ids, of: how many people are playing }. Alone, one click starts it; together, everyone presses Ready
  const votes = () => (net && net.match && net.match.vote) || null;
  let lastVotes = ''; function lineup() {
    const v = votes(), key = JSON.stringify(v); countdown(net.nextIn()); if (key === lastVotes) return; lastVotes = key; const many = !!v && v.of > 1, mine = !!v && v.ids.includes(me);
    $('again').hidden = !v || me < 0; $('again').textContent = many ? 'Ready' : 'Next match'; $('again').classList.toggle('on', many && mine); if (many) $('again').setAttribute('aria-pressed', mine); else $('again').removeAttribute('aria-pressed');
    $('nready').hidden = !(many || (v && v.of && me < 0)); $('nready').textContent = many ? `${v.ids.length} of ${v.of} ready` : 'Waiting for the player to start'; $('eboard').innerHTML = board();
  }
  function onward() {
    if (!net || !net.match) { nextUp(); return; } const v = votes(); if (!v || me < 0) return; const on = v.of < 2 || !v.ids.includes(me);
    net.vote(on); net.match.vote = { of: v.of, ids: on ? [...new Set([...v.ids, me])] : v.ids.filter((i) => i !== me) }; lineup();      // shown at once; the server's word follows
  }
  function advance(dt) {
    getReady(dt); if (!$('finale').hidden && (!sim.over || !['play', 'watch', 'pause', 'wait'].includes(mode))) $('finale').hidden = true;
    if (net && net.match) { online(dt); return; }
    if (mode === 'gallery') { gallery.step(dt); footsteps(); return; }
    if (mode === 'intro') { film(dt); return; }
    if (mode === 'pause' || mode === 'wait') { render(0); return; }
    if (mode === 'end') { nextIn -= dt; if (nextIn <= 0) { nextUp(); return; } countdown(nextIn); }      // while watching, the next match starts by itself
    const playing = mode === 'play', live = playing || mode === 'watch';
    if (playing && free) { look.yaw += edge * dt * 2.4 * save.sens; look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + edgeY * dt * 1.2)); }
    acc += dt * (mode === 'watch' ? W.speed : 1);
    while (acc >= TICK) {
      acc -= TICK;
      if (playing) command();
      for (const b of bots) b.update(TICK);
      sim.step();
      for (const e of sim.events) { view.event(e, sim, watching ? watchedEyes() : me); if (live) { onEvent(e); sound(e); } else if (e.t === 'over') endAt = sim.time + 4; }
      sim.events.length = 0;
    }
    render(dt);
    if (live) { footsteps(); rumble(dt); }
    if (playing) hud(dt); else if (mode === 'watch') watchHud(dt);
    if (sim.over && sim.time > endAt) { if (live) finish(); else if (mode === 'menu') newMatch(false); }
  }
  // An online match: the server runs it, and net.match is this browser's own copy
  function enterOnline(m, info) {
    gallery.close(); film3 = null; premiere = false; $('intro').hidden = true; sim = m.sim; me = m.me; myTeam = me >= 0 ? sim.players[me].team : undefined; bots = []; watching = me < 0; view.setWorld(sim.world); dressUp(); acc = 0; endAt = 0; killer = null; ending = ''; choosing = false; lastHud = ''; $('feed').textContent = ''; $('big').className = '';
    clearInput(); $('menu').hidden = $('end').hidden = $('pause').hidden = $('dead').hidden = $('board').hidden = true; $('hud').classList.remove('down'); document.body.classList.remove('eyes'); document.body.classList.toggle('watching', watching); $('hud').hidden = false; if (document.activeElement) document.activeElement.blur(); audioOn();
    if (watching) { Object.assign(W, { id: 0, dy: 0, dp: 0, yaw: sim.players[0].yaw, zoom: 1, ox: 0, oz: 0, scores: false, speed: 1 }); $('hurt').style.opacity = $('dir').style.opacity = $('cloaked').style.opacity = 0; setView(W.view); goal = `Watching ${team(0)} vs. ${team(1)}`; }
    else { const p = sim.players[me]; look.yaw = p.yaw; look.pitch = 0; goal = `You are ${p.role === 'assassin' ? 'an' : 'a'} ${p.role === 'wizard' ? ofTeam(p.team, 'Wizard') : cap(p.role)}`; }
    if (info.phase === 'intro') { intro(); if (!watching && !free && !locked) try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} } else if (watching) { mode = 'watch'; document.body.style.cursor = ''; say(goal); } else { mode = 'wait'; capture(); say(goal); }
    last = performance.now();
  }
  function online(dt) {
    const M = net.match; if (mode === 'intro') { film(dt); return; } const playing = mode === 'play' && !sim.over, live = mode !== 'end';
    if (playing && free) { look.yaw += edge * dt * 2.4 * save.sens; look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + edgeY * dt * 1.2)); }
    if (me >= 0) { acc += dt * M.pace; while (acc >= TICK) { acc -= TICK; if (playing) command(); else { const c = sim.cmd[me]; c.fwd = c.right = 0; c.jump = c.primary = c.secondary = false; c.yaw = look.yaw; c.pitch = look.pitch; } M.tick(sim.cmd[me]); } } else acc = 0;
    for (const e of M.frame(dt)) { view.event(e, sim, watching ? watchedEyes() : me); if (live) { onEvent(e); sound(e); } }
    M.ease(1); render(dt); M.ease(-1);
    if (live) { footsteps(); rumble(dt); } if (mode === 'play') hud(dt); else if (mode === 'watch') watchHud(dt);
    if (sim.over && live && !endAt) endAt = sim.time + 7.6; if (sim.over && live && sim.time > endAt) finish();
  }
  const api = { begin() { last = performance.now(); requestAnimationFrame(frame); }, volumes(m, v) { save.music = m; save.musicOn = m > 0; save.vol = v; if (music) music.setVolume(m); if (out) out.gain.value = v; }, enter: enterOnline, leave: () => toMenu(), say: (t) => say(t), name: () => { readForm(); return save.name; }, level: () => save.level, map: () => save.map, audio: audioOn, prepare: (id) => { if (MAPS[id]) { view.prepare(id); hum(id); } }, maps: MAPS, get mode() { return mode; } };
  let circle = 0.6;
  const siege = () => mode === 'play' && !sim.over && sim.occ && sim.occ.team === myTeam && !sim.players[me].alive && deadFor > 1.6;
  const mini = new MiniMap($('mini'));
  // The world, and on top of it the small map: for whoever's eyes we look through
  function render(dt) { picture(dt); if (!$('hud').hidden && sim) mini.draw(sim, view, watching ? watchedEyes() : me, earYaw, acc / TICK, dt); }
  function picture(dt) {
    deadFor = me >= 0 && !sim.players[me].alive ? deadFor + dt : 0;
    const a = acc / TICK;
    if (watching) watchCam(a, dt);
    else if (me >= 0) {
      const p = sim.players[me], sp = Math.hypot(p.vx, p.vz); earYaw = look.yaw;
      eye.x = p.px + (p.x - p.px) * a; eye.y = p.py + (p.y - p.py) * a + EYE; eye.z = p.pz + (p.z - p.pz) * a;
      if (p.alive) {
        if (p.grounded && !calm) bob += sp * dt * 2.1;
        sway.x *= Math.pow(0.001, dt); sway.y *= Math.pow(0.001, dt);
        view.draw(sim, a, dt, { x: eye.x, y: eye.y + (calm ? 0 : Math.sin(bob * 2) * 0.025 * Math.min(1, sp / 5)), z: eye.z, yaw: look.yaw, pitch: look.pitch, me, team: myTeam, bob, sway });
      } else if (siege()) {                        // our wizard holds their zone, so nobody respawns: watch it from above
        const z = sim.world.zones[1 - myTeam], roof = sim.world.ceil; if (!calm) circle += dt * 0.16; const r = roof ? 11 : 10, c = { x: z.x + Math.sin(circle) * r, z: z.z + Math.cos(circle) * r }, y = sim.world.ground(z.x, z.z) + (roof ? 14.5 : 11.5);
        eye.x = z.x; eye.y = y - 5; eye.z = z.z; earYaw = circle; view.draw(sim, a, dt, { x: c.x, y, z: c.z, yaw: circle, pitch: -Math.atan2(y - 1 - sim.world.ground(z.x, z.z) + 1.6, r), me: -1, team: myTeam });
      } else {          // pull back and look down at the scene
        const rag = p.fell ? null : view.av[me].rag; if (p.fell && p.safe) { eye.x = p.safe.x; eye.y = p.safe.y + EYE + 1; eye.z = p.safe.z; }      // look down from where they went over
        if (rag && rag.centre) { eye.x = rag.centre.x; eye.y = rag.centre.y + 0.9; eye.z = rag.centre.z; }      // stay with the body
        const f = G.forward(look.yaw), up = p.y < -2.5 ? 0.3 : 1.6, hit = sim.world.segHit(eye.x, eye.y, eye.z, eye.x - f.x * 4, eye.y + up, eye.z - f.z * 4, 0.2), k = hit < 0 ? 1 : Math.max(0, hit - 0.05);
        view.draw(sim, a, dt, { x: eye.x - f.x * 4 * k, y: eye.y + up * k, z: eye.z - f.z * 4 * k, yaw: look.yaw, pitch: p.fell ? -0.75 : Math.min(look.pitch, -0.25), me: -1, team: myTeam });
      }
    } else {
      if (!calm) orbit += dt * 0.05;
      const w = innerWidth > 700 ? 0.35 : 0, big = sim.world.ceil > 0, high = sim.world.id === 'mountain', keep = high || ['castle', 'village', 'manor', 'harbor', 'temple'].includes(sim.world.id);
      view.draw(sim, a, dt, { x: Math.sin(orbit) * (big ? 30 : high ? 24 : keep ? 34 : 28), y: big ? 34 : high ? 27 : keep ? 29 : 25, z: Math.cos(orbit) * (big ? 42 : high ? 40 : keep ? 48 : 40), yaw: orbit + w, pitch: big ? -0.72 : -0.55, me: -1 });
    }
  }
  function finish() {
    if (net) { mode = 'end'; if (locked) document.exitPointerLock(); document.body.style.cursor = ''; clearInput(); $('hud').hidden = $('dead').hidden = $('pause').hidden = true; choosing = false; $('finale').hidden = true; $('end').hidden = false; $('eboard').innerHTML = board(); return; }
    mode = 'end'; if (locked) document.exitPointerLock(); document.body.style.cursor = ''; clearInput(); $('hud').hidden = true; $('dead').hidden = true; choosing = false; $('hud').classList.remove('down'); $('end').hidden = false; arena = draw(); if (net && net.match) arena = net.match.next || arena; view.prepare(arena, net && net.match ? null : rivals()); hum(arena); $('nmap').textContent = `Next match: ${MAPS[arena]}${net && net.match ? '' : `, ${rivals().map((k) => FOLK[k].name).join(' vs. ')}`}`; $('eboard').innerHTML = board(); lastCount = lastVotes = '-';
    if (net && net.match) lineup(); else { $('nready').hidden = true; $('again').textContent = 'Next match'; $('again').classList.remove('on'); $('again').removeAttribute('aria-pressed'); $('again').hidden = false; nextIn = watching ? 10 : Infinity; countdown(nextIn); $('again').focus(); }
    if (watching) { $('et').innerHTML = paint(`The ${team(sim.winner)} win`); $('et').className = ''; $('et').style.color = TEAM[sim.kinds[sim.winner]].ui; $('esub').innerHTML = paint(sim.how === 'zone' ? `They held the ${one(1 - sim.winner)} ${ofTeam(1 - sim.winner, 'Wellspring')} to win in ${$('clock').textContent}.` : `It took them ${$('clock').textContent} to bring down all three wizards.`); return; }
    const won = sim.winner === myTeam, p = sim.players[me];
    $('et').textContent = won ? 'Victory' : 'Defeat'; $('et').className = won ? '' : 'lost'; $('et').style.color = won ? TEAM[sim.kinds[myTeam]].ui : '';
    $('esub').innerHTML = paint(`The ${team(sim.winner)} win in ${$('clock').textContent} by ${sim.how === 'zone' ? 'holding the enemy Wellspring' : 'bringing down all three wizards'}. You had ${p.kills} ${p.kills === 1 ? 'kill' : 'kills'}, ${p.wizardKills} of them wizards.`);
  }

  // ---- Menu
  const form = document.querySelector('#menu form');
  $('name').value = save.name; form.level.value = save.level; form.map.value = save.map; $('sens').value = save.sens; $('vol').value = save.vol; $('mvol').value = save.music;
  form.addEventListener('change', (e) => { if (e.target.name === 'map') { save.map = form.map.value; store(); next = picked = null; if (save.map === 'random') newMatch(false); else if (save.map !== sim.world.id) { picked = save.map; view.prepare(picked); hum(picked); } } });
  $('iskip').textContent = matchMedia('(pointer: coarse)').matches ? 'Tap to skip' : 'Click or press Space to skip';
  $('touch').hidden = !matchMedia('(hover: none) and (pointer: coarse)').matches;
  $('keys').innerHTML = [['W A S D', 'Move'], ['Mouse', 'Look'], ['Space', 'Jump'], ['Left click', 'Attack. Hold to charge'], ['Right click', 'Shield, shove or cloak'], ['Tab', 'Scoreboard'], ['Esc', 'Pause']].map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('');
  function readForm() { save.name = $('name').value.trim(); save.level = form.level.value; save.map = form.map.value; store(); }
  function nextUp() { if (watching) watch(true); else start(true); }
  // Nobody fights without a name
  function named() { const ok = !!$('name').value.trim(); $('play').disabled = !ok; $('ntip').hidden = ok; if (net && net.named) net.named(ok); return ok; }
  $('name').addEventListener('input', named);
  function start(auto) {
    if (auto !== true) { if (!named()) { $('name').focus(); return; } arena = null; readForm(); } document.body.classList.remove('watching', 'eyes'); audioOn(); watching = false; newMatch(true, save.level); clearInput(); $('menu').hidden = $('end').hidden = true; $('hud').hidden = true; mode = 'wait'; premiere = true;
    if (document.activeElement) document.activeElement.blur();
    if (auto !== true) { capture(); return; }
    // No click started this one, so the browser may not hand over the mouse yet. The opening plays either way and asks again after it.
    premiere = false; intro(); if (!free && !locked) try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {}
  }
  // The gallery: a stage of its own, run by gallery.js
  let gallery = { close() {} };
  const makeGallery = () => window.Gallery({ view, sound, icon, color: (k) => TEAM[k].ui, leave: () => toMenu(), use: (s, id) => { sim = s; me = id; bots = []; watching = false; strides.fill(0); for (const k of [...pulls.keys()]) letGo(k); }, eye: (c) => { eye.x = c.x; eye.y = c.y; eye.z = c.z; earYaw = c.yaw; } });
  function toGallery() { if (!gallery.open) return; audioOn(); readForm(); mode = 'gallery'; $('menu').hidden = true; gallery.open(); last = performance.now(); }
  function toMenu() { if (net) return; gallery.close(); if (net && net.match) net.leave(); $('again').hidden = false; arena = null; film3 = null; premiere = false; $('intro').hidden = true; setTimeout(() => { if (mode === 'menu' && !save.musicOn) playLoud(false); }, 900); mode = 'menu'; watching = false; document.body.classList.remove('watching', 'eyes'); $('board').hidden = true; $('pause').hidden = $('end').hidden = $('hud').hidden = true; $('dead').hidden = true; choosing = false; $('hud').classList.remove('down'); $('menu').hidden = false; document.body.style.cursor = ''; newMatch(false); }
  $('intro').addEventListener('pointerdown', () => { if (mode === 'intro' && film3.run > 0.4) curtain(); }); document.addEventListener('mousedown', () => { if (mode === 'intro' && locked && film3.run > 0.4) curtain(); });
  named();
  form.addEventListener('submit', (e) => { e.preventDefault(); start(); });
  $('again').onclick = onward; $('watch').onclick = () => watch(); $('gopen').onclick = toGallery; $('gopen').onpointerenter = () => { if (save.musicOn) Music.prime('gallery'); }; $('wleave').onclick = toMenu; $('tomenu').onclick = $('quit').onclick = toMenu;
  $('resume').onclick = () => { audioOn(); capture(); };
  $('sens').oninput = () => { save.sens = +$('sens').value; store(); }; $('mvol').oninput = () => { save.music = +$('mvol').value; save.musicOn = save.music > 0; if (music) music.setVolume(save.music); showMusic(); store(); };
  function showMusic() { $('wmusic').setAttribute('aria-pressed', save.musicOn); $('wmusic').textContent = save.musicOn ? 'Music on' : 'Music off'; $('tune').setAttribute('aria-pressed', save.musicOn); $('tune').title = save.musicOn ? 'Turn the music off' : 'Turn the music on'; }
  $('wmusic').onclick = $('tune').onclick = () => { save.musicOn = !save.musicOn; if (save.musicOn && save.music < 0.05) { save.music = 0.5; $('mvol').value = 0.5; } audioOn(); showMusic(); store(); }; showMusic();
  $('vol').oninput = () => { save.vol = +$('vol').value; if (out) out.gain.value = save.vol; store(); };

  function boot() {
    try { view = new View(canvas); } catch (e) { document.querySelector('.goal').textContent = 'This browser could not start 3D graphics (WebGL). Try another browser or turn on hardware acceleration.'; $('play').disabled = true; console.error(e); return; }
    view.onLand = (at) => { if (mode === 'play' || mode === 'watch') sound({ t: 'clatter', x: at.x, z: at.z }); };
    view.stock(); last = performance.now();
    window.GAME = { get gallery() { return gallery; }, get music() { return music; }, get ac() { return ac; }, get sim() { return sim; }, get me() { return me; }, get mode() { return mode; }, get free() { return free; }, view, look, advance, keys };
    net.attach(api);
  }
  (document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('700 46px "Alegreya Sans"'), document.fonts.load('italic 700 46px "Alegreya Sans"'), document.fonts.load('800 40px "Grenze Gotisch"')]), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}) : Promise.resolve()).then(boot);
})();
