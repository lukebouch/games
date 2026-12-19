-- Boom Party's soundtrack and sound effects, as the browser plays them (web/shared/music.ts, web/shared/client/audio.ts and
-- web/games/boom-party/sounds.ts), from the notes in songs.lua. Notes are put on the sound engine's own clock a little ahead,
-- so they keep time however long a frame takes. Call Music.update() every frame.

import "songs"

local snd <const> = playdate.sound

Music = {}
Sfx = {}

local LEAD <const> = 0.05 -- seconds from asking for music to its starting, so its first notes aren't late
local AHEAD <const> = 0.2 -- how far ahead notes are put on the clock
local STALE <const> = 0.08 -- notes due longer ago than this, after a slow frame, are left out rather than played late
local MOST <const> = 10 -- synths a pool may grow to
local MUSIC <const>, EFFECTS <const> = 0.9, 1.1 -- loudness of each, as a Playdate has nothing to keep them in check

-- Characters back to numbers.
local ABC = {}
for i = 1, #Songs.ABC do ABC[Songs.ABC:byte(i)] = i - 1 end
local SECTION <const>, BAR <const> = Songs.SECTION, Songs.BAR

local function hz(n) return 440 * 2 ^ ((n - 69) / 12) end
local function log2(x) return math.log(x) / math.log(2) end

-- Where sounds go: the music, dry and with its short echo, noise through filters, and effects.
local function channel(effect)
	local c = snd.channel.new()
	if effect then c:addEffect(effect) end
	return c
end
local function filter(kind, f)
	local x = snd.twopolefilter.new(kind)
	x:setFrequency(f)
	x:setResonance(0.1)
	return x
end
local room = snd.delayline.new(0.19)
room:setFeedback(0.3)
room:setMix(0.22)
local DRY <const>, WET <const> = channel(), channel(room)
local HAT <const>, SNARE <const>, CRASH <const> = channel(filter(snd.kFilterHighPass, 7000)), channel(filter(snd.kFilterHighPass, 1200)), channel(filter(snd.kFilterHighPass, 4000))
local MUSICAL <const> = { DRY, WET, HAT, SNARE, CRASH }
local FX <const>, CRUNCH <const> = channel(), channel(filter(snd.kFilterLowPass, 900))

-- Synths by waveform and channel, used in turn. One is taken only once its last note is over, else another is made.
local WAVES <const> = {
	p12 = { snd.kWaveSquare, 0.125 }, p25 = { snd.kWaveSquare, 0.25 }, p50 = { snd.kWaveSquare, 0.5 },
	tri = { snd.kWaveTriangle }, sine = { snd.kWaveSine }, saw = { snd.kWaveSawtooth }, noise = { snd.kWaveNoise },
}
local pools = {}
local function take(wave, out, now, done)
	local key = wave .. tostring(out)
	local pool = pools[key]
	if not pool then pool = {}; pools[key] = pool end
	local best
	for _, v in ipairs(pool) do
		if v.done < now then best = v; break end
		if not best or v.done < best.done then best = v end
	end
	if not best or (best.done >= now and #pool < MOST) then
		local w = WAVES[wave]
		local s = snd.synth.new(w[1])
		if w[2] then s:setParameter(1, w[2]) end
		s:setEnvelopeCurvature(1)
		out:addSource(s)
		best = { synth = s, done = 0 }
		pool[#pool + 1] = best
	end
	best.done = done
	return best
end

-- A note from `from` Hz, sliding to `to` if given, at sound time `t` for `len` seconds. Held notes stay loud until near their
-- end; others die away all through. Vibrato only on long notes, as in the browser.
local function tone(wave, out, from, to, t, len, vol, hold, vibrato, now)
	len = math.max(0.02, len)
	local v = take(wave, out, now, t + len + 0.05)
	local s = v.synth
	if hold then s:setADSR(0.004, 0, 1, 0.03) else s:setADSR(0.004, len, 0, 0) end
	if to and to ~= from then
		-- The pitch moves evenly in octaves, as an exponential ramp in Hz does.
		v.slide = v.slide or snd.envelope.new(0, 0, 1, 0)
		v.slide:setRetrigger(true)
		v.slide:setAttack(len)
		v.slide:setScale(log2(to / from))
		s:setFrequencyMod(v.slide)
	elseif vibrato and len > 0.25 then
		if not v.wobble then
			v.wobble = snd.lfo.new(snd.kLFOSine)
			v.wobble:setRate(6)
			v.wobble:setDepth(14 / 1200)
			v.wobble:setRetrigger(true)
		end
		v.wobble:setDelay(0, len)
		s:setFrequencyMod(v.wobble)
	else
		s:setFrequencyMod(nil)
	end
	s:playNote(from, math.min(1, vol), hold and math.max(0.005, len - 0.03) or len, t)
end
local function hiss(out, t, len, vol, now, pitch)
	local v = take("noise", out, now, t + len + 0.02)
	v.synth:setFrequencyMod(nil)
	v.synth:setADSR(0, len, 0, 0)
	v.synth:playNote(pitch or 4000, math.min(1, vol), len, t)
end

-- web/shared/client/audio.ts play(), voice for voice. Two detuned saws are one here, and the guitar amps aren't needed.
local function play(voice, n, d, g, t, step, now)
	local len, f, G = d * step, hz(n), g * MUSIC
	if voice == "lead" then tone("p25", WET, f, nil, t, len, G * 0.3, true, true, now)
	elseif voice == "harm" then tone("p50", DRY, f, nil, t, len, G * 0.22, true, false, now)
	elseif voice == "arp" then tone("p12", WET, f, nil, t, len, G * 0.3, false, false, now)
	elseif voice == "bass" then tone("tri", DRY, f, nil, t, len, G * 0.7, true, false, now); tone("p50", DRY, f, nil, t, len, G * 0.1, false, false, now)
	elseif voice == "bell" then tone("sine", WET, f, nil, t, len + 0.25, G * 0.4, false, false, now); tone("sine", DRY, f * 4, nil, t, 0.09, G * 0.12, false, false, now)
	elseif voice == "twang" then tone("saw", WET, f * 1.015, f, t, len + 0.12, G * 0.3, false, false, now)
	elseif voice == "horn" then tone("saw", DRY, f, nil, t, len, G * 0.3, true, true, now)
	elseif voice == "stab" then tone("p25", DRY, f, nil, t, math.min(len, 0.12), G * 0.3, false, false, now)
	elseif voice == "sub" then tone("sine", DRY, f, nil, t, len, G * 0.7, true, false, now); tone("saw", DRY, f, nil, t, len, G * 0.14, true, false, now)
	elseif voice == "kick" then tone("tri", DRY, 170, 38, t, 0.16, G * 0.95, false, false, now)
	elseif voice == "snare" then hiss(SNARE, t, 0.13, G * 0.35, now); tone("tri", DRY, f * 1.5, 80, t, 0.08, G * 0.4, false, false, now)
	elseif voice == "hat" then hiss(HAT, t, 0.02 + 0.04 * d, G * 0.22, now, 8000)
	elseif voice == "tom" then tone("tri", DRY, f, f / 3, t, 0.16, G * 0.8, false, false, now)
	elseif voice == "crash" then hiss(CRASH, t, len, G * 0.3, now, 8000)
	elseif voice == "riser" then tone("p12", DRY, f, f * 8, t, len, G * 0.1, true, false, now)
	end
end

-- Sections are read into notes when first played: for each step, a list of { voice, note, length, loudness }.
local read = {}
local function section(text)
	local steps = read[text]
	if steps then return steps end
	steps = {}
	local i = 1
	while i <= #text do
		local count, list = ABC[text:byte(i)], {}
		i += 1
		for _ = 1, count do
			local v, n, d, g = text:byte(i, i + 3)
			list[#list + 1] = { Songs.VOICES[ABC[v] + 1], ABC[n] + 20, Songs.DURS[ABC[d] + 1], Songs.GAINS[ABC[g] + 1] }
			i += 4
		end
		steps[#steps + 1] = list
	end
	read[text] = steps
	return steps
end
-- Which kept section a section of a song that goes on and on is.
local function kept(m, index)
	local n = #m.sections
	if index < n then return index end
	return m.loop + (index - m.loop) % (n - m.loop)
end
local function notesAt(m, step)
	if m.length then return step < m.length and section(m.sections[1])[step + 1] or nil end
	return section(m.sections[kept(m, step // SECTION) + 1])[step % SECTION + 1]
end

-- Cues, as the server keeps them (web/shared/server/music.ts): a mode of a song from sound time `start`, from step `from`.
local cues = {}
local current, k = nil, 0 -- the cue notes are being put on the clock from, and its next step
local last = nil -- the last song, so the next is another
local on, duckUntil = true, 0

local function stepTime(c, j) return c.start + (j + (j % 2 == 1 and c.m.swing or 0)) * c.m.step end
local function cue(song, mode, m, start, from)
	local c = { song = song, mode = mode, m = m, start = start, from = from or 0 }
	-- Like the server, a new cue takes the place of any due after it.
	local keep = {}
	for _, q in ipairs(cues) do if q.start < start then keep[#keep + 1] = q end end
	keep[#keep + 1] = c
	cues = keep
	return c
end
local function playing(now)
	local c
	for _, q in ipairs(cues) do if q.start <= now then c = q end end
	return c
end
local function restart(list)
	cues, current, k = list or {}, nil, 0
end

function Music.update()
	local now = snd.getCurrentTime()
	local level = (on and 1 or 0) * (now < duckUntil and 0.45 or 1)
	for _, c in ipairs(MUSICAL) do
		if c:getVolume() ~= level then c:setVolume(level) end
	end
	if not current then
		if not cues[1] then return end
		current, k = cues[1], 0
	end
	local horizon = now + AHEAD
	while current do
		local after
		for i, q in ipairs(cues) do if q == current then after = cues[i + 1] end end
		local t = stepTime(current, k)
		local over = current.m.length and current.from + k >= current.m.length
		if after and (after.start <= t or over) then
			if after.start >= horizon then break end
			current = after
			-- One that should have started a while ago, after a slow frame, starts where it would be by now.
			k = math.max(0, math.ceil((now - STALE - after.start) / after.m.step))
		elseif over or t >= horizon then
			break
		else
			if on and t >= now - STALE then
				local list = notesAt(current.m, current.from + k)
				if list then
					for _, x in ipairs(list) do play(x[1], x[2], x[3], x[4], math.max(t, now), current.m.step, now) end
				end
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
	local bars = math.max(0, math.ceil((now + LEAD - c.start) / c.m.step / BAR - 1e-9))
	cue(c.song, mode, Songs.songs[c.song][mode], c.start + bars * BAR * c.m.step, c.from + bars * BAR)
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
	local c = playing(snd.getCurrentTime())
	if c and c.mode == "lobby" and #cues == 1 then return end
	restart()
	cue(nil, "lobby", lobbyMusic(), snd.getCurrentTime() + LEAD)
end

function Music.stop()
	restart()
	for key, pool in pairs(pools) do
		for _, v in ipairs(pool) do
			if v.synth:isPlaying() then v.synth:stop() end
		end
	end
end

--- Off is silent, but the music goes on underneath, so turning it back on comes in where it would be.
function Music.setOn(flag) on = flag == true end
function Music.isOn() return on end

--- Pulls the music back for a moment, under a blast.
function Music.duck() duckUntil = snd.getCurrentTime() + 0.35 end

local NONE <const> = { 69, 73, 76 } -- with no music, A major, as the browser goes near enough
--- MIDI note `i` of the chord playing now, from 0, counting up the chord and octaves (web/shared/music.ts chordTone).
function Music.tone(i)
	local now = snd.getCurrentTime()
	local c, base = playing(now), NONE
	if c then
		local step = c.from + math.max(0, math.floor((now - c.start) / c.m.step))
		local bar = 0
		if not c.m.length then
			local b = step // BAR
			local per = SECTION // BAR
			bar = kept(c.m, b // per) * per + b % per
		end
		local chords = c.m.chords
		base = {}
		for j = 1, 3 do base[j] = ABC[chords:byte(bar * 3 + j)] + 20 end
	end
	return base[i % 3 + 1] + 12 * (i // 3)
end

-- Sound effects: web/games/boom-party/sounds.ts, in tune with the music. Sizes of a blast are how many bricks it broke.
local fxOn = true
function Sfx.setOn(flag) fxOn = flag == true; FX:setVolume(fxOn and 1 or 0); CRUNCH:setVolume(fxOn and 1 or 0) end
local function n(i) return hz(Music.tone(i)) end
local function fx(wave, from, to, dt, len, vol, hold, vibrato)
	local now = snd.getCurrentTime()
	tone(wave, FX, from, to, now + dt, len, vol * EFFECTS, hold, vibrato, now)
end

function Sfx.drop()
	fx("p25", n(4), nil, 0, 0.06, 0.22)
	fx("p25", n(2), n(0), 0.05, 0.1, 0.22)
end
function Sfx.shot() fx("p25", n(9) * 2, n(1), 0, 0.12, 0.2) end
function Sfx.bounce() fx("p12", n(8), nil, 0, 0.04, 0.09) end
function Sfx.boom(size)
	size = size or 0
	local now = snd.getCurrentTime()
	hiss(CRUNCH, now, 0.6 + size * 0.03, 0.5 * EFFECTS, now, 600)
	fx("tri", 190, 28, 0, 0.5, 0.9)
	fx("p50", 110, 30, 0, 0.25, 0.2)
	for i = 0, math.min(5, size) - 1 do fx("p12", n(6 - i), nil, 0.12 + i * 0.045, 0.05, 0.1) end
	Music.duck()
end
function Sfx.dead()
	for i = 0, 5 do fx("p25", n(8 - i), nil, i * 0.07, 0.08, 0.2) end
end
function Sfx.myDeath()
	for i = 0, 8 do fx("p50", n(9) / 2 ^ (i / 6), nil, i * 0.06, 0.07, 0.26) end
	fx("tri", 220, 40, 0.54, 0.7, 0.5)
end
function Sfx.lob() fx("p12", n(7) * 2, n(1), 0, 0.85, 0.16, true) end
