/* Background music: a song for each map, one for the menu, and two that take turns in the gallery.
 * A song's last notes ring out over its own beginning, so it never stops. It swells a little while a zone is held.
 * The gallery's songs fade out instead (that is part of the recordings), and after a short rest the other one starts. */
(function (root) {
  'use strict';
  // len: how many seconds a song runs, back: when it starts again, over its own last notes. All are equally loud; battles play theirs more quietly than the menu
  const BATTLE = 0.265, MENU = 0.402, SWELL = 0.5, RATE = 32000;       // RATE: what the songs are recorded at. Unpacked at this rate they take up a third less room
  const SONGS = {}; for (const [id, len, back] of [['menu', 183.04, 181.29], ['forest', 186.97, 184.48], ['catacombs', 197.76, 194.54], ['castle', 159.21, 157.87], ['mine', 152.83, 151.21], ['village', 148.92, 148.16], ['mountain', 174.57, 172.13], ['manor', 179.9, 178.74], ['harbor', 184.62, 183.13], ['temple', 185.81, 183.55]]) SONGS[id] = { len, back, vol: id === 'menu' ? MENU : BATTLE };
  SONGS.gallery = { turns: [['gallery1', 101.68], ['gallery2', 83.13]], rest: 0.6, vol: MENU };
  for (const id of ['victory', 'defeat']) SONGS[id] = { once: true, vol: MENU };      // played a single time when a battle ends
  const files = (id) => (SONGS[id].turns ? SONGS[id].turns.map((t) => t[0]) : [id]);
  const still = {}; let unpacked = null;       // songs being fetched, or fetched and not yet unpacked; and the one at hand
  const fetched = (id) => still[id] || (still[id] = (async () => { const r = await fetch((root.ASSETS||((p)=>p))('tunes/' + id + '.mp3')); if (!r.ok) throw new Error(id); return r.arrayBuffer(); })().catch((e) => { delete still[id]; throw e; }));
  const decode = (ac, data) => new Promise((ok, no) => { const q = ac.decodeAudioData(data, ok, no); if (q && q.catch) q.catch(no); });

  class Music {
    constructor(ac, dest) {
      this.ac = ac; this.id = null; this.volume = 0.5; this.duck = 1; this.tense = 0; this.want = 0; this.next = 0; this.ready = false; this.reels = []; this.reel = null; this.turn = 0;
      this.master = ac.createGain(); this.master.gain.value = 0; this.master.connect(dest || ac.destination); this.tape = ac.createGain(); this.tape.connect(this.master);
    }
    level() { return this.id && this.ready ? this.volume * this.volume * this.duck * SONGS[this.id].vol : 0; }
    fade(sec) { const g = this.master.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(this.level(), t, Math.max(0.01, (sec || 0.4) / 3)); }
    setVolume(v) { this.volume = v; this.fade(0.2); }
    setDuck(k) { if (k !== this.duck) { this.duck = k; this.fade(0.5); } }
    tension(k) { this.want = Math.max(0, Math.min(1, k)); }
    play(id) {
      if (this.id === id) return this.fade(); this.hush(0.4); this.id = id = SONGS[id] ? id : 'menu'; this.tense = this.want = 0; this.turn = 0; this.ready = false; this.fade(0.2);
      return this.thread(id).then(() => { if (this.id !== id || this.ready) return; this.ready = true; this.ebbing = false; this.tape.gain.cancelScheduledValues(0); this.tape.gain.value = 1; this.next = this.ac.currentTime + (SONGS[id].once ? 0.03 : 0.25); this.fade(SONGS[id].once ? 0.05 : 0.3); this.schedule(this.next + 0.1); })
        .catch(() => { if (this.id === id && !this.ready) setTimeout(() => { if (this.id === id && !this.ready) { this.id = null; } }, 15000); });      // no connection: try again later
    }
    // Lets the music die away over this many seconds; ebb(0) brings it back
    ebb(sec) { if (!sec === !this.ebbing) return; this.ebbing = !!sec; const g = this.tape.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(sec ? 0 : 1, t + (sec || 0.5)); }
    stop(sec) { this.id = null; this.hush(sec || 1); this.fade(sec || 1); }
    // Fetches a song ahead of time
    static prime(id) { if (SONGS[id] && id !== unpacked) for (const f of files(id)) fetched(f).catch(() => { /* asked for again when it is needed */ }); }
    // Unpacks what is to be played. Only that is kept: a song takes some 50 MB. Where two take turns, the second follows while the first is already playing
    async thread(id) {
      if (SONGS[id].once) { const b = await this.short(id); if (this.id === id) this.reel = { id, bufs: [b] }; return; }
      if (this.reel && this.reel.id === id) return; const reel = { id, bufs: [] }, all = files(id);
      const one = async (i) => {
        const data = await fetched(all[i]); if (this.id !== id) return; let buf;
        try { const O = root.OfflineAudioContext || root.webkitOfflineAudioContext; buf = await decode(new O(2, 1, RATE), data.slice(0)); } catch (e) { buf = await decode(this.ac, data.slice(0)); }
        if (this.id === id) { reel.bufs[i] = buf; this.reel = reel; delete still[all[i]]; }
      };
      await one(0); if (this.id !== id) return; unpacked = id; const more = (i) => { if (i < all.length && this.id === id) one(i).then(() => more(i + 1), () => setTimeout(() => more(i), 5000)); }; more(1);
    }
    // The short pieces stay unpacked, so that they start on the spot
    short(id) { const all = this.shorts = this.shorts || {}; return all[id] || (all[id] = (async () => { const data = await fetched(id); try { const O = root.OfflineAudioContext || root.webkitOfflineAudioContext; return await decode(new O(2, 1, RATE), data.slice(0)); } catch (e) { return decode(this.ac, data.slice(0)); } })().catch((e) => { delete all[id]; throw e; })); }
    hush(sec) { const t = this.ac.currentTime; for (const r of this.reels) { r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, sec / 4); try { r.s.stop(t + sec * 1.6); } catch (e) { /* already over */ } } this.reels = []; }
    spin(t, buf) {
      const s = this.ac.createBufferSource(), g = this.ac.createGain(), r = { s, g }; s.buffer = buf; s.connect(g).connect(this.tape); s.start(t); this.reels.push(r); s.onended = () => { s.disconnect(); g.disconnect(); this.reels = this.reels.filter((q) => q !== r); };
    }
    swell(now) { if (Math.abs(this.want - this.tense) > 0.01) { this.tense = this.want; this.tape.gain.setTargetAtTime(1 + SWELL * this.want, now, 0.7); } }
    // Queues the song's next round before this one is over
    schedule(until) {
      if (!this.id || !this.ready) return; const now = this.ac.currentTime; this.swell(now); if (this.next < now - 1) this.next = now + 0.1;
      if (this.next >= until + 1.5) return; const S = SONGS[this.id]; if (S.once && this.turn) return; const i = S.turns ? this.turn % S.turns.length : 0, buf = this.reel.bufs[i]; if (!buf) { this.next = Math.max(this.next, now + 0.2); return; }
      this.spin(this.next, buf); this.turn++; this.next += S.once ? 0 : S.turns ? S.turns[i][1] + S.rest : S.back;
    }
  }
  root.Music = Music; root.MUSIC = SONGS;
})(typeof window !== 'undefined' ? window : globalThis);
