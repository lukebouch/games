-- Boom Party's soundtrack and sound effects, as the browser plays them (web/shared/music.ts, web/shared/client/audio.ts and
-- web/games/boom-party/sounds.ts), from the notes in songs.lua.
-- Optimized for Playdate's 168 MHz ARM Cortex-M7:
--   * Zero-allocation byte-stream playback directly from Songs strings (no section decoding or table cache bloat)
--   * Lightweight Playdate audio graph (2 music channels + 1 FX channel, single 1-pole HPF on percussion, no delayline)
--   * Single-layer voices, linear envelopes, no vibrato LFOs, tight voice pools (~14 synths max instead of 70+)

import "songs"

local snd <const> = playdate.sound
local byte <const> = string.byte
local min, max, floor, ceil, log <const> = math.min, math.max, math.floor, math.ceil, math.log
local INV_LOG2 <const> = 1 / log(2)

Music = {}
Sfx = {}

local LEAD <const> = 0.05 -- seconds from asking for music to its starting, so its first notes aren't late
local AHEAD <const> = 0.28 -- how far ahead notes are put on the clock (covers 4-frame update interval cleanly)
local STALE <const> = 0.08 -- notes due longer ago than this, after a slow frame, are left out rather than played late
local MUSIC <const>, EFFECTS <const> = 0.9, 1.1 -- loudness of each, as a Playdate has nothing to keep them in check

-- Characters back to numbers, and precomputed MIDI->Hz table.
local ABC = {}
for i = 1, #Songs.ABC do ABC[byte(Songs.ABC, i)] = i - 1 end
local HZ = {}
for n = 0, 127 do HZ[n] = 440 * 2 ^ ((n - 69) / 12) end
local SECTION <const>, BAR <const> = Songs.SECTION, Songs.BAR
local DURS <const>, GAINS <const> = Songs.DURS, Songs.GAINS

local function log2(x) return log(x) * INV_LOG2 end

-- Lightweight audio graph: MUS (dry), PERC (1 cheap 1-pole HPF for hats/snare/crash), FX (dry).
local MUS <const> = snd.channel.new()
local percFilter = snd.onepolefilter.new()
percFilter:setParameter(0.7) -- high-pass
local PERC <const> = snd.channel.new()
PERC:addEffect(percFilter)
local FX <const> = snd.channel.new()
local MUSICAL <const> = { MUS, PERC }

-- Waveform IDs and per-pool polyphony caps (strictly bounded for Cortex-M7 CPU).
local W_P12 <const>, W_P25 <const>, W_P50 <const>, W_TRI <const>, W_SINE <const>, W_SAW <const>, W_NOISE <const> = 1, 2, 3, 4, 5, 6, 7
local WAVE_DEF <const> = {
	[W_P12] = { snd.kWaveSquare, 0.125 },
	[W_P25] = { snd.kWaveSquare, 0.25 },
	[W_P50] = { snd.kWaveSquare, 0.5 },
	[W_TRI] = { snd.kWaveTriangle },
	[W_SINE] = { snd.kWaveSine },
	[W_SAW] = { snd.kWaveSawtooth },
	[W_NOISE] = { snd.kWaveNoise },
}

-- Channel IDs: 1 = MUS, 2 = PERC, 3 = FX.
local CH_MUS <const>, CH_PERC <const>, CH_FX <const> = 1, 2, 3
local CH_OBJ <const> = { MUS, PERC, FX }
local CH_CAP <const> = { 2, 2, 3 } -- max synths per (channel, wave) pool

local pools = { {}, {}, {} }
for ch = 1, 3 do
	for w = 1, 7 do pools[ch][w] = {} end
end

local function take(wId, chId, now, done)
	local pool = pools[chId][wId]
	local best
	local n = #pool
	for i = 1, n do
		local v = pool[i]
		if v.done < now then best = v; break end
		if not best or v.done < best.done then best = v end
	end
	if not best or (best.done >= now and n < CH_CAP[chId]) then
		local def = WAVE_DEF[wId]
		local s = snd.synth.new(def[1])
		if def[2] then s:setParameter(1, def[2]) end
		CH_OBJ[chId]:addSource(s)
		best = { synth = s, done = 0, hasMod = false }
		pool[n + 1] = best
	end
	best.done = done
	return best
end

-- A note from `from` Hz, optionally sliding to `to`, at sound time `t` for `len` seconds.
local function tone(wId, chId, from, to, t, len, vol, hold, now)
	if len < 0.02 then len = 0.02 end
	local v = take(wId, chId, now, t + len + 0.04)
	local s = v.synth
	if hold then s:setADSR(0.004, 0, 1, 0.05) else s:setADSR(0.004, len, 0, 0) end
	if to and to ~= from then
		local sl = v.slide
		if not sl then
			sl = snd.envelope.new(0, 0, 1, 0)
			sl:setRetrigger(true)
			v.slide = sl
		end
		sl:setAttack(len)
		sl:setScale(log2(to / from))
		s:setFrequencyMod(sl)
		v.hasMod = true
	elseif v.hasMod then
		s:setFrequencyMod(nil)
		v.hasMod = false
	end
	s:playNote(from, vol < 1 and vol or 1, hold and max(0.005, len - 0.03) or len, t)
end

local function hiss(chId, t, len, vol, now, pitch)
	local v = take(W_NOISE, chId, now, t + len + 0.02)
	local s = v.synth
	if v.hasMod then s:setFrequencyMod(nil); v.hasMod = false end
	s:setADSR(0, len, 0, 0)
	s:playNote(pitch or 4000, vol < 1 and vol or 1, len, t)
end

-- Single-synth voices mapped by integer index from Songs.VOICES (zero string compares per note).
local V_LEAD <const>, V_HARM <const>, V_ARP <const>, V_BASS <const>, V_BELL <const> = 1, 2, 3, 4, 5
local V_TWANG <const>, V_HORN <const>, V_STAB <const>, V_SUB <const>, V_KICK <const> = 6, 7, 8, 9, 10
local V_SNARE <const>, V_HAT <const>, V_TOM <const>, V_CRASH <const>, V_RISER <const> = 11, 12, 13, 14, 15
local NAME_TO_VID <const> = {
	lead = V_LEAD, harm = V_HARM, arp = V_ARP, bass = V_BASS, bell = V_BELL,
	twang = V_TWANG, horn = V_HORN, stab = V_STAB, sub = V_SUB, kick = V_KICK,
	snare = V_SNARE, hat = V_HAT, tom = V_TOM, crash = V_CRASH, riser = V_RISER,
}
local VOICE_ID = {}
for i = 1, #Songs.VOICES do VOICE_ID[i] = NAME_TO_VID[Songs.VOICES[i]] or 0 end

local function play(vid, n, d, g, t, step, now)
	local len = d * step
	local f = HZ[n] or 440
	local G = g * MUSIC
	if vid == V_LEAD then tone(W_P25, CH_MUS, f, nil, t, len, G * 0.3, true, now)
	elseif vid == V_HARM then tone(W_P50, CH_MUS, f, nil, t, len, G * 0.22, true, now)
	elseif vid == V_ARP then tone(W_P12, CH_MUS, f, nil, t, len, G * 0.3, false, now)
	elseif vid == V_BASS then tone(W_TRI, CH_MUS, f, nil, t, len, G * 0.72, true, now)
	elseif vid == V_BELL then tone(W_SINE, CH_MUS, f, nil, t, len + 0.2, G * 0.42, false, now)
	elseif vid == V_TWANG then tone(W_SAW, CH_MUS, f, nil, t, len + 0.1, G * 0.3, false, now)
	elseif vid == V_HORN then tone(W_SAW, CH_MUS, f, nil, t, len, G * 0.3, true, now)
	elseif vid == V_STAB then tone(W_P25, CH_MUS, f, nil, t, min(len, 0.12), G * 0.3, false, now)
	elseif vid == V_SUB then tone(W_SINE, CH_MUS, f, nil, t, len, G * 0.72, true, now)
	elseif vid == V_KICK then tone(W_TRI, CH_MUS, 170, 38, t, 0.15, G * 0.95, false, now)
	elseif vid == V_SNARE then hiss(CH_PERC, t, 0.12, G * 0.45, now, 3200)
	elseif vid == V_HAT then hiss(CH_PERC, t, 0.02 + 0.04 * d, G * 0.24, now, 8000)
	elseif vid == V_TOM then tone(W_TRI, CH_MUS, f, f / 3, t, 0.15, G * 0.8, false, now)
	elseif vid == V_CRASH then hiss(CH_PERC, t, min(len, 0.5), G * 0.3, now, 8000)
	elseif vid == V_RISER then tone(W_P12, CH_MUS, f, f * 8, t, len, G * 0.1, true, now)
	end
end

-- Which kept section a section of a song that goes on and on is.
local function kept(m, index)
	local n = #m.sections
	if index < n then return index end
	return m.loop + (index - m.loop) % (n - m.loop)
end

-- Stream notes for `step` directly from the compressed string in `m.sections` (zero table allocations!).
local function playStep(c, step, tPlay, now)
	local m = c.m
	local secIdx, stepInSec
	if m.length then
		if step >= m.length then return end
		secIdx, stepInSec = 1, step
	else
		secIdx = kept(m, step // SECTION) + 1
		stepInSec = step % SECTION
	end
	local text = m.sections[secIdx]
	local pos
	if c.curSec == secIdx and c.curStep == stepInSec then
		pos = c.curPos
	else
		-- Seek forward from start of section (only happens on section wrap or cue jump).
		pos = 1
		for _ = 1, stepInSec do
			pos += 1 + ABC[byte(text, pos)] * 4
		end
	end
	local count = ABC[byte(text, pos)]
	pos += 1
	local stepSec = m.step
	for _ = 1, count do
		local v, n, d, g = byte(text, pos, pos + 3)
		pos += 4
		play(VOICE_ID[ABC[v] + 1], ABC[n] + 20, DURS[ABC[d] + 1], GAINS[ABC[g] + 1], tPlay, stepSec, now)
	end
	c.curSec = secIdx
	c.curStep = stepInSec + 1
	c.curPos = pos
end

-- Cues, as the server keeps them (web/shared/server/music.ts): a mode of a song from sound time `start`, from step `from`.
local cues = {}
local current, k = nil, 0 -- the cue notes are being put on the clock from, and its next step
local last = nil -- the last song, so the next is another
local on, duckUntil = true, 0
local lastLevel = -1

local function stepTime(c, j) return c.start + (j + (j % 2 == 1 and c.m.swing or 0)) * c.m.step end
local function cue(song, mode, m, start, from)
	local c = { song = song, mode = mode, m = m, start = start, from = from or 0, curSec = 0, curStep = -1, curPos = 1 }
	-- Like the server, a new cue takes the place of any due after it.
	local w = 0
	for i = 1, #cues do
		if cues[i].start < start then w += 1; cues[w] = cues[i] end
	end
	for i = w + 1, #cues do cues[i] = nil end
	cues[w + 1] = c
	return c
end
local function playing(now)
	local c
	for i = 1, #cues do
		local q = cues[i]
		if q.start <= now then c = q end
	end
	return c
end
local function restart()
	for i = 1, #cues do cues[i] = nil end
	current, k = nil, 0
	musicDirty = true
end

local musicDirty = true
local musicTick = 0

function Music.update()
	if not musicDirty then
		musicTick += 1
		if musicTick < 4 then return end
	end
	musicTick = 0
	musicDirty = false
	local now = snd.getCurrentTime()
	local level = (on and 1 or 0) * (now < duckUntil and 0.45 or 1)
	if level ~= lastLevel then
		lastLevel = level
		for i = 1, #MUSICAL do MUSICAL[i]:setVolume(level) end
	end
	if not current then
		if not cues[1] then return end
		current, k = cues[1], 0
	end
	local horizon = now + AHEAD
	while current do
		local after
		for i = 1, #cues do if cues[i] == current then after = cues[i + 1]; break end end
		local t = stepTime(current, k)
		local over = current.m.length and current.from + k >= current.m.length
		if after and (after.start <= t or over) then
			if after.start >= horizon then break end
			current = after
			-- One that should have started a while ago, after a slow frame, starts where it would be by now.
			k = max(0, ceil((now - STALE - after.start) / after.m.step))
		elseif over or t >= horizon then
			break
		else
			if on and t >= now - STALE then
				playStep(current, current.from + k, t > now and t or now, now)
			end
			k += 1
		end
	end
	-- Cues that are over are forgotten.
	while cues[1] and cues[1] ~= current do table.remove(cues, 1) end
end

-- A new song, never the last one twice running.
local function pick()
	local n = #Songs.songs
	local s = math.random(1, n)
	if last and n > 1 and s == last then s = s % n + 1 end
	last = s
	return s
end

--- The countdown now, then the battle `seconds` later in the same song (web/kit/match/music.ts countIn).
function Music.countIn(seconds)
	local s, now = pick(), snd.getCurrentTime()
	local song = Songs.songs[s]
	restart()
	local c = cue(s, "countdown", song.countdown, now + LEAD)
	cue(s, "battle", song.battle, c.start + seconds)
end

--- Carries on with the battle in "duel" or "hurry" from its next bar line. False if no battle or duel is playing.
function Music.shift(mode)
	local now = snd.getCurrentTime()
	local c = playing(now)
	if not c or (c.mode ~= "battle" and c.mode ~= "duel") then return false end
	local bars = max(0, ceil((now + LEAD - c.start) / c.m.step / BAR - 1e-9))
	cue(c.song, mode, Songs.songs[c.song][mode], c.start + bars * BAR * c.m.step, c.from + bars * BAR)
	musicDirty = true
	return true
end

local function lobbyMusic() return Songs.lobbies[math.random(1, #Songs.lobbies)] end

--- "champ", "win" or "draw" now, then the lobby's music 4 seconds on (web/kit/match/music.ts endMusic).
function Music.finish(mode)
	local now = snd.getCurrentTime()
	local s = last or pick()
	restart()
	local c = cue(s, mode, Songs.songs[s][mode], now + LEAD)
	cue(nil, "lobby", lobbyMusic(), c.start + 4)
end

--- The lobby's music, unless it is on already.
function Music.lobby()
	local now = snd.getCurrentTime()
	local c = playing(now)
	if c and c.mode == "lobby" and #cues == 1 then return end
	restart()
	cue(nil, "lobby", lobbyMusic(), now + LEAD)
end

function Music.stop()
	restart()
	for ch = 1, 2 do
		for w = 1, 7 do
			local pool = pools[ch][w]
			for i = 1, #pool do
				local s = pool[i].synth
				if s:isPlaying() then s:stop() end
			end
		end
	end
end

--- Off is silent, but the music goes on underneath, so turning it back on comes in where it would be.
function Music.setOn(flag)
	on = flag == true
	musicDirty = true
	percFilter:setMix(on and 1 or 0)
	if not on then
		for ch = 1, 2 do
			for w = 1, 7 do
				local pool = pools[ch][w]
				for i = 1, #pool do
					local s = pool[i].synth
					if s:isPlaying() then s:stop() end
				end
			end
		end
	end
end
function Music.isOn() return on end

--- Pulls the music back for a moment, under a blast.
function Music.duck() duckUntil = snd.getCurrentTime() + 0.35; musicDirty = true end

local NONE <const> = { 69, 73, 76 } -- with no music, A major, as the browser goes near enough
--- MIDI note `i` of the chord playing now, from 0, counting up the chord and octaves (web/shared/music.ts chordTone).
function Music.tone(i)
	local now = snd.getCurrentTime()
	local c = playing(now)
	local root
	if c then
		local step = c.from + max(0, floor((now - c.start) / c.m.step))
		local bar = 0
		if not c.m.length then
			local b = step // BAR
			local per = SECTION // BAR
			bar = kept(c.m, b // per) * per + b % per
		end
		root = ABC[byte(c.m.chords, bar * 3 + (i % 3) + 1)] + 20
	else
		root = NONE[i % 3 + 1]
	end
	return root + 12 * (i // 3)
end

-- Sound effects: web/games/boom-party/sounds.ts, in tune with the music. Sizes of a blast are how many bricks it broke.
local fxOn = true
function Sfx.setOn(flag) fxOn = flag == true; FX:setVolume(fxOn and 1 or 0) end
local function n(i) return HZ[Music.tone(i)] or 440 end
local function fx(wId, from, to, dt, len, vol, hold)
	if not fxOn then return end
	local now = snd.getCurrentTime()
	tone(wId, CH_FX, from, to, now + dt, len, vol * EFFECTS, hold, now)
end

function Sfx.drop()
	fx(W_P25, n(4), nil, 0, 0.06, 0.22)
	fx(W_P25, n(2), n(0), 0.05, 0.1, 0.22)
end
function Sfx.shot() fx(W_P25, n(9) * 2, n(1), 0, 0.12, 0.2) end
function Sfx.bounce() fx(W_P12, n(8), nil, 0, 0.04, 0.09) end
function Sfx.boom(size)
	if not fxOn then return end
	size = size or 0
	local now = snd.getCurrentTime()
	hiss(CH_FX, now, 0.45 + min(size, 6) * 0.025, 0.45 * EFFECTS, now, 600)
	fx(W_TRI, 190, 28, 0, 0.45, 0.9)
	for i = 0, min(2, size) - 1 do fx(W_P12, n(6 - i), nil, 0.12 + i * 0.05, 0.05, 0.1) end
	Music.duck()
end
function Sfx.dead()
	for i = 0, 3 do fx(W_P25, n(8 - i), nil, i * 0.07, 0.08, 0.2) end
end
function Sfx.myDeath()
	for i = 0, 5 do fx(W_P50, n(9) / 2 ^ (i / 6), nil, i * 0.06, 0.07, 0.26) end
	fx(W_TRI, 220, 40, 0.4, 0.6, 0.5)
end
function Sfx.lob() fx(W_P12, n(7) * 2, n(1), 0, 0.85, 0.16, true) end
