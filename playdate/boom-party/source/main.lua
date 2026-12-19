-- Boom Party on a Playdate, in the same rooms as everyone on a computer. The server runs the match; this sends what is held
-- and draws what it is told (shared/server/playdate.ts). Screens: the form to join a room, its lobby, and the match.

import "CoreLibs/graphics"
import "CoreLibs/keyboard"
import "ws"
import "board"

local gfx <const> = playdate.graphics
local snd <const> = playdate.sound

playdate.display.setRefreshRate(30)
math.randomseed(playdate.getSecondsSinceEpoch())

-- Where the rooms are. Local is a server on this computer, for the Simulator.
local SERVERS <const> = {
	Online = { host = "games.lukebouch.com", port = 443, ssl = true },
	Local = { host = "localhost", port = 3000, ssl = false },
}

-- What is kept between launches: who you are, the last room, and the token that gets your seat back after a dropout.
local saved = playdate.datastore.read() or {}
local function newToken()
	local t = {}
	for i = 1, 24 do t[i] = string.format("%x", math.random(0, 15)) end
	return "pd-" .. table.concat(t)
end
saved.name = saved.name or "Playdate"
saved.code = saved.code or ""
saved.token = saved.token or newToken()
saved.server = SERVERS[saved.server or ""] and saved.server or (playdate.isSimulator and "Local" or "Online")
local function keep() playdate.datastore.write(saved) end
keep()

-- "form", "connecting", "room" or "lost".
local screen = "form"
local field = 3 -- 1 name, 2 room code, 3 Join
local editing = nil -- the field the keyboard is open for
local message = nil -- why the last try failed
local socket = nil
local wantOpen = false -- opened from update(), never from a callback, as the Playdate may ask permission first
local me, code, room, frame = 0, "", nil, nil
local people = {} -- names by id
local leaving = false
-- Controls go only when they change, at most 10 times a second, and every half second besides so the server knows they still
-- hold: it holds them down for every tick itself. Sending them every frame was more than the Playdate's Wi-Fi kept up with.
local sentKey, lastSent = "", 0
local SOONEST <const>, AGAIN <const> = 100, 500 -- ms
-- What the Stats option shows: frames in, messages out, and the time reading and drawing take.
local showStats = true -- on while we find out why a device freezes; off in the menu
local stats = { frames = 0, sent = 0, fps = 0, sps = 0, poll = 0, draw = 0, second = 0 }
local lastFrameAt = 0
local lastRetry, reconnecting, server = nil, false, nil
local STALL <const>, JOIN_TIMEOUT <const> = 2000, 15000

-- Sounds: a few plain blips, as the music stays on the computers.
local boomSynth = snd.synth.new(snd.kWaveNoise)
boomSynth:setADSR(0, 0.25, 0, 0.1)
local blip = snd.synth.new(snd.kWaveSquare)
blip:setADSR(0, 0.05, 0, 0.02)
local tone = snd.synth.new(snd.kWaveTriangle)
tone:setADSR(0, 0.3, 0.2, 0.2)
local function sounds(events)
	for _, e in ipairs(events) do
		local k = e[1]
		if k == 0 then boomSynth:playNote(90, 0.7, 0.25)
		elseif k == 1 then tone:playNote(e[2] == me and 110 or 220, 0.5, 0.35)
		elseif k == 2 then blip:playNote(880, 0.3, 0.04)
		elseif k == 3 then blip:playNote(330, 0.4, 0.03)
		elseif k == 4 then blip:playNote(520, 0.3, 0.05)
		end
	end
end

local function send(t)
	if socket and socket:send(json.encode(t)) then stats.sent += 1 end
end

local function onMessage(text)
	local ok, m = pcall(json.decode, text)
	if not ok or type(m) ~= "table" then return end
	if m.t == "joined" then
		me, code = m.id, m.code
		saved.token, saved.code = m.token, m.code
		keep()
		screen = "room"
	elseif m.t == "room" then
		local was = room
		room = m
		people = {}
		for _, p in ipairs(m.players) do people[p[1]] = p[2] end
		if m.phase == "match" and (not was or was.phase ~= "match") then
			frame = nil
			Board.reset()
			lastFrameAt = playdate.getCurrentTimeMilliseconds()
		end
	elseif m.t == "f" then
		sounds(Board.take(m))
		frame = m
		stats.frames += 1
		lastFrameAt = playdate.getCurrentTimeMilliseconds()
	elseif m.t == "error" then
		message = m.text
		if screen ~= "room" then
			screen = "form"
			if socket then socket:shut() end
		end
	end
end

local function connect(back)
	if not back then server, lastRetry = SERVERS[saved.server], nil end
	if socket then socket:shut() end -- keep the seat, never send "leave" on a retry
	room, frame, sentKey, lastSent = nil, nil, "", 0
	message = nil
	screen = "connecting"
	reconnecting = back == true
	leaving = false
	socket = WS.new(server.host, server.port, server.ssl, "/playdate", {
		onOpen = function()
			send({ t = "join", name = saved.name, code = saved.code, token = saved.token, back = reconnecting })
		end,
		onMessage = onMessage,
		onClose = function(why)
			if leaving then return end
			if screen == "room" or reconnecting then screen = "lost" else screen = "form" end
			message = why
		end,
	})
	wantOpen = true
end

local function leave()
	wantOpen = false
	leaving = true
	send({ t = "leave" })
	if socket then socket:close() end
	socket, room, frame = nil, nil, nil
	screen = "form"
end

-- The system menu: leave the room, or choose the server.
local menu = playdate.getSystemMenu()
menu:addMenuItem("Leave room", function() if screen == "room" or screen == "lost" then leave() end end)
menu:addCheckmarkMenuItem("Stats", showStats, function(on) showStats = on end)
menu:addOptionsMenuItem("Server", { "Online", "Local" }, saved.server, function(v) saved.server = v; keep() end)

-- Typing a name or room code on the Playdate's keyboard.
function playdate.keyboard.textChangedCallback()
	local k = playdate.keyboard
	if editing == 2 then
		local t = k.text:upper():gsub("[^A-Z0-9]", ""):sub(1, 3)
		if t ~= k.text then k.text = t end
	elseif #k.text > 14 then
		k.text = k.text:sub(1, 14)
	end
end
function playdate.keyboard.keyboardWillHideCallback(ok)
	if ok then
		local t = playdate.keyboard.text
		if editing == 1 then
			t = t:gsub("^%s+", ""):gsub("%s+$", "")
			if t ~= "" then saved.name = t end
		elseif editing == 2 then
			saved.code = t
		end
		keep()
	end
	editing = nil
end

-- Screens ------------------------------------------------------------------------------------------------------------

-- Text as it is, not *bold* or _italic_.
function plain(text) return (text:gsub("%*", "**"):gsub("_", "__")) end

local function title()
	gfx.drawTextAligned("*BOOM PARTY*", 200, 14, kTextAlignment.center)
	gfx.drawTextAligned("on Playdate", 200, 34, kTextAlignment.center)
end

local function drawForm()
	gfx.clear(gfx.kColorWhite)
	title()
	local rows = {
		{ "Name", saved.name },
		{ "Room", saved.code ~= "" and saved.code or "(new room)" },
		{ "Join room", nil },
	}
	for i, r in ipairs(rows) do
		local y = 70 + (i - 1) * 32
		if i == field then
			gfx.fillRoundRect(40, y - 4, 320, 26, 4)
			gfx.setImageDrawMode(gfx.kDrawModeFillWhite)
		end
		if r[2] then
			gfx.drawText(r[1], 56, y)
			gfx.drawTextAligned(plain(r[2]), 344, y, kTextAlignment.right)
		else
			gfx.drawTextAligned("*" .. r[1] .. "*", 200, y, kTextAlignment.center)
		end
		gfx.setImageDrawMode(gfx.kDrawModeCopy)
	end
	if message then gfx.drawTextInRect(message, 20, 172, 360, 44, nil, nil, kTextAlignment.center) end
	gfx.drawTextAligned("Server: " .. saved.server .. " (change it in the menu)", 200, 220, kTextAlignment.center)
end

local function drawWaiting(text, hint)
	gfx.clear(gfx.kColorWhite)
	title()
	gfx.drawTextInRect(text, 20, 100, 360, 60, nil, nil, kTextAlignment.center)
	if hint then gfx.drawTextAligned(hint, 200, 210, kTextAlignment.center) end
end

local function drawLobby()
	gfx.clear(gfx.kColorWhite)
	gfx.drawText("*Room " .. code .. "*", 12, 8)
	gfx.drawTextAligned(room.name ~= "" and room.name or "No game chosen", 388, 8, kTextAlignment.right)
	gfx.drawLine(0, 30, 400, 30)
	local y = 38
	for i, p in ipairs(room.players) do
		if i > 8 then break end
		Board.swatch(22, y + 9, 7, p[3])
		local label = plain(p[2]) .. (p[1] == me and " (you)" or "") .. (p[4] and "" or " (away)")
		gfx.drawText(label, 36, y)
		y = y + 20
	end
	if #room.players > 8 then gfx.drawText("and " .. (#room.players - 8) .. " more", 36, y) end
	-- What happens next, and who does it.
	local line
	if room.phase == "match" then
		line = room.ok and "Joining the match…" or (room.name .. " is on. It isn't on Playdate, so you're sitting it out.")
		if room.host then line = line .. "\nⒷ End it" end
	elseif room.phase == "ended" then
		line = (room.result or "") .. "\n" .. (room.host and "Ⓐ Play again   Ⓑ Back to the lobby" or "Waiting for the host…")
	elseif room.host then
		line = room.ok and "Ⓐ Start Boom Party" or (room.name ~= "" and ("Ⓐ Switch from " .. room.name .. " to Boom Party") or "Ⓐ Start Boom Party")
	else
		line = room.ok and "Waiting for the host to start…" or (room.name ~= "" and (room.name .. " isn't on Playdate yet. Ask the host for Boom Party.") or "Waiting for the host to choose Boom Party…")
	end
	gfx.drawLine(0, 196, 400, 196)
	gfx.drawTextInRect(line, 10, 200, 380, 40, nil, nil, kTextAlignment.center)
end

-- Input ----------------------------------------------------------------------------------------------------------------

-- What is pressed and held, and the crank: the Playdate's own, unless the autopilot plays (autopilot.lua).
Controls = {
	pressed = playdate.buttonJustPressed,
	held = playdate.buttonIsPressed,
	crank = function() if not playdate.isCrankDocked() then return math.floor(playdate.getCrankPosition() + 0.5) end end,
}
local function pressed(b) return Controls.pressed(b) end
import "autopilot"
showStats = showStats or Autopilot.active == true

local function formInput()
	if pressed(playdate.kButtonUp) then field = math.max(1, field - 1) end
	if pressed(playdate.kButtonDown) then field = math.min(3, field + 1) end
	if pressed(playdate.kButtonA) then
		if field == 3 then connect()
		else
			editing = field
			playdate.keyboard.show(field == 1 and saved.name or saved.code)
		end
	end
end

local function roomInput()
	local playing = room.phase == "match" and room.ok and room.seated and frame
	if room.host then
		if pressed(playdate.kButtonA) and room.phase ~= "match" then send({ t = "start" }) end
		if pressed(playdate.kButtonB) and (room.phase == "ended" or (room.phase == "match" and not playing)) then send({ t = "setup" }) end
	end
	if not playing or frame.ph ~= 1 then sentKey = ""; return end
	local B = Controls.held
	local dx = (B(playdate.kButtonRight) and 1 or 0) - (B(playdate.kButtonLeft) and 1 or 0)
	local dy = (B(playdate.kButtonDown) and 1 or 0) - (B(playdate.kButtonUp) and 1 or 0)
	local a, b = B(playdate.kButtonA), B(playdate.kButtonB)
	-- A press goes at once, even if let go again before the next frame. The crank counts in steps of 3 degrees.
	local tap = pressed(playdate.kButtonA) or pressed(playdate.kButtonB)
	a, b = a or pressed(playdate.kButtonA), b or pressed(playdate.kButtonB)
	local c = Controls.crank()
	if c then c = c // 3 * 3 end
	local key = dx .. "," .. dy .. "," .. tostring(a) .. "," .. tostring(b) .. "," .. tostring(c)
	local now = playdate.getCurrentTimeMilliseconds()
	local due = key ~= sentKey and (tap or now - lastSent >= SOONEST)
	if not due and now - lastSent < AGAIN then return end
	if not tap and socket:busy() then return end -- what was sent before is still going out: try again next frame
	send({ t = "i", dx = dx, dy = dy, a = a, b = b, c = c })
	sentKey, lastSent = key, now
end

local function drawStats()
	local now = playdate.getCurrentTimeMilliseconds()
	if now - stats.second >= 1000 then
		stats.fps, stats.sps, stats.frames, stats.sent, stats.second = stats.frames, stats.sent, 0, 0, now
	end
	-- `got` is every byte read, in KB; `unread` what has come but isn't a whole message yet.
	local waiting = socket and socket:pending() or 0
	local got, unread = socket and (socket.got or 0) // 1024 or 0, socket and #socket.buf or 0
	gfx.setColor(gfx.kColorWhite)
	gfx.fillRect(0, 0, 226, 44)
	gfx.setColor(gfx.kColorBlack)
	gfx.setFont(Board.smallFont)
	gfx.drawText(string.format("in %d/s   out %d/s   waiting %d", stats.fps, stats.sps, waiting), 4, 1)
	gfx.drawText(string.format("read %dms   draw %dms", stats.poll, stats.draw), 4, 15)
	gfx.drawText(string.format("got %dK   unread %d", got, unread), 4, 29)
	gfx.setFont(gfx.getSystemFont())
end

-- For the autopilot.
function State() return screen, room, frame end
function Join(server, name, roomCode)
	saved.server, saved.name, saved.code = server, name, roomCode
	connect()
end

function playdate.update()
	Autopilot.tick()
	if wantOpen then wantOpen = false; socket:open() end
	local t0 = playdate.getCurrentTimeMilliseconds()
	if socket then socket:poll() end
	local t1 = playdate.getCurrentTimeMilliseconds()
	stats.poll = t1 - t0
	-- A working upload doesn't mean we're receiving. Include the first room and first frame in the timeouts.
	if (screen == "connecting" or (screen == "room" and not room)) and t1 - socket.since >= JOIN_TIMEOUT then
		socket:fail("No answer from " .. server.host .. ". Try again.")
	elseif screen == "room" and room and room.phase == "match" and room.ok and t1 - lastFrameAt >= STALL then
		if lastRetry and t1 - lastRetry < 15000 then
			socket:fail("Match updates stopped again.")
		else
			lastRetry = t1
			connect(true)
		end
	end
	local typing = playdate.keyboard.isVisible()
	if screen == "form" then
		if not typing then formInput() end
		drawForm()
	elseif screen == "connecting" then
		drawWaiting(reconnecting and ("Reconnecting to " .. code .. "…") or ("Connecting to " .. server.host .. "…"), "Ⓑ Cancel")
		if pressed(playdate.kButtonB) then leave() end
	elseif screen == "lost" then
		drawWaiting(message or "Lost the connection.", "Ⓐ Reconnect   Ⓑ Leave")
		if pressed(playdate.kButtonA) then lastRetry = nil; connect(true)
		elseif pressed(playdate.kButtonB) then leave() end
	elseif screen == "room" and room then
		roomInput()
		if (room.phase == "match" or room.phase == "ended") and room.ok and frame then
			Board.draw(frame, me, people, code)
			if room.phase == "ended" then
				Board.banner(room.result or "Over")
				gfx.setColor(gfx.kColorWhite)
				gfx.fillRect(0, 214, 304, 26)
				gfx.setColor(gfx.kColorBlack)
				gfx.drawTextAligned(room.host and "Ⓐ Again  Ⓑ Lobby" or "Waiting for the host…", 152, 218, kTextAlignment.center)
			end
		else
			drawLobby()
		end
	elseif screen == "room" then
		drawWaiting("Joining " .. code .. "…")
	end
	stats.draw = playdate.getCurrentTimeMilliseconds() - t1
	if showStats and screen == "room" and room and room.phase == "match" and room.ok then drawStats() end
	Autopilot.after()
end
playdate.update = Autopilot.wrap(playdate.update)
