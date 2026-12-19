-- Boom Party on a Playdate, played alone against robots with no network: the Playdate runs the whole match itself (match.lua,
-- robot.lua, from web/games/boom-party/). Screens: the settings, and the match.

import "CoreLibs/graphics"
import "music"
import "rules"
import "match"
import "board"

local gfx <const> = playdate.graphics
local R <const> = Rules

playdate.display.setRefreshRate(30)
math.randomseed(playdate.getSecondsSinceEpoch())
local TICKS <const> = 2 -- match ticks a frame: the rules run at 60 a second, as on the server

-- Kept between launches: the settings, and whether music plays.
local saved = playdate.datastore.read() or {}
local settings = R.defaults()
for _, d in ipairs(R.SETTINGS) do
	for _, o in ipairs(d.options) do
		if saved.settings and saved.settings[d.key] == o[1] then settings[d.key] = o[1] end
	end
end
if saved.music == nil then saved.music = true end
local function keep() saved.settings = settings; playdate.datastore.write(saved) end

local COLOR <const> = 1 -- yours: black, the boldest of the patterns
local screen = "setup" -- or "match"
local row = #R.SETTINGS + 1 -- the settings screen starts on Start
local top = 1 -- the first setting shown
local match = nil

Music.setOn(saved.music)
Music.lobby()

local function start()
	keep()
	match = Match.new(settings, COLOR)
	Board.reset()
	Board.take(match, {})
	Music.countIn(3)
	screen = "match"
end
local function quit()
	match, screen = nil, "setup"
	Music.lobby()
end

local menu = playdate.getSystemMenu()
menu:addMenuItem("Settings", function() if screen == "match" then quit() end end)
local showFPS = false
menu:addCheckmarkMenuItem("FPS", false, function(on) showFPS = on end)
menu:addCheckmarkMenuItem("Music", saved.music, function(on)
	saved.music = on
	Music.setOn(on)
	keep()
end)

-- What is pressed and held, and the crank: the Playdate's own, unless the autopilot plays (autopilot.lua).
Controls = {
	pressed = playdate.buttonJustPressed,
	held = playdate.buttonIsPressed,
	-- Where the turret points, or nil with the crank folded away: then it points the way the tank faces. Up is up the screen.
	aim = function()
		if playdate.isCrankDocked() then return nil end
		return math.rad(playdate.getCrankPosition() - 90)
	end,
}
local function pressed(b) return Controls.pressed(b) end
import "autopilot"

-- Settings ------------------------------------------------------------------------------------------------------------

local ROWS <const> = 9 -- settings shown at once
local function optionIndex(d)
	for i, o in ipairs(d.options) do if o[1] == settings[d.key] then return i end end
	return 1
end

local function drawSetup()
	gfx.clear(gfx.kColorWhite)
	gfx.setFont(Board.bigFont)
	gfx.drawTextAligned("BOOM PARTY", 200, 6, kTextAlignment.center)
	gfx.setFont(Board.smallFont)
	gfx.drawTextAligned("Bomb through the bricks and trap the robots. Last tank standing wins.", 200, 40, kTextAlignment.center)
	gfx.setFont(gfx.getSystemFont())
	if row <= #R.SETTINGS then
		if row < top then top = row end
		if row >= top + ROWS then top = row - ROWS + 1 end
	end
	local y = 58
	for i = top, math.min(#R.SETTINGS, top + ROWS - 1) do
		local d = R.SETTINGS[i]
		if i == row then
			gfx.fillRoundRect(30, y - 1, 340, 18, 3)
			gfx.setImageDrawMode(gfx.kDrawModeFillWhite)
		end
		gfx.drawText(d.label, 42, y)
		local label = d.options[optionIndex(d)][2]
		gfx.drawTextAligned(i == row and ("◀ " .. label .. " ▶") or label, 358, y, kTextAlignment.right)
		gfx.setImageDrawMode(gfx.kDrawModeCopy)
		y += 18
	end
	-- More above or below.
	gfx.setFont(Board.smallFont)
	if top > 1 then gfx.drawText("▲", 14, 60) end
	if top + ROWS - 1 < #R.SETTINGS then gfx.drawText("▼", 14, y - 16) end
	gfx.setFont(gfx.getSystemFont())
	y = 224 - 8
	if row == #R.SETTINGS + 1 then
		gfx.fillRoundRect(130, y - 3, 140, 24, 4)
		gfx.setImageDrawMode(gfx.kDrawModeFillWhite)
	end
	gfx.drawTextAligned("*Ⓐ Start*", 200, y, kTextAlignment.center)
	gfx.setImageDrawMode(gfx.kDrawModeCopy)
end

local function setupInput()
	if pressed(playdate.kButtonUp) then row = math.max(1, row - 1) end
	if pressed(playdate.kButtonDown) then row = math.min(#R.SETTINGS + 1, row + 1) end
	local d = R.SETTINGS[row]
	if d then
		local step = (pressed(playdate.kButtonRight) and 1 or 0) - (pressed(playdate.kButtonLeft) and 1 or 0)
		if step ~= 0 then
			local i = (optionIndex(d) - 1 + step) % #d.options + 1
			settings[d.key] = d.options[i][1]
			keep()
		end
	end
	if pressed(playdate.kButtonA) then start() end
end

-- Match ----------------------------------------------------------------------------------------------------------------

local function sounds(events)
	for _, e in ipairs(events) do
		local k = e.e
		if k == "boom" then Sfx.boom(#e.boxes)
		elseif k == "dead" then if e.id == Match.ME then Sfx.myDeath() else Sfx.dead() end
		elseif k == "shot" then Sfx.shot()
		elseif k == "drop" then Sfx.drop()
		elseif k == "lob" then Sfx.lob()
		elseif k == "bounce" then Sfx.bounce()
		elseif k == "music" then Music.shift(e.mode)
		elseif k == "over" then Music.finish(e.winner ~= 0 and "champ" or "draw")
		end
	end
end

-- What you hold, as the match takes it. A press counts even if it was let go again within the frame.
local function control()
	local B = Controls.held
	local dx = (B(playdate.kButtonRight) and 1 or 0) - (B(playdate.kButtonLeft) and 1 or 0)
	local dy = (B(playdate.kButtonDown) and 1 or 0) - (B(playdate.kButtonUp) and 1 or 0)
	local a = B(playdate.kButtonA) or pressed(playdate.kButtonA)
	local f = B(playdate.kButtonB) or pressed(playdate.kButtonB)
	return { dx = dx, dy = dy, a = a, f = f, aim = Controls.aim() }
end

local function matchFrame()
	local done = match.phase == "over" and match.result
	if done then
		if pressed(playdate.kButtonA) then start(); return
		elseif pressed(playdate.kButtonB) then match, screen = nil, "setup"; return end
	else
		local c = control()
		match.frame += 1
		for _ = 1, TICKS do match:tick(c) end
	end
	local events = match:take()
	sounds(events)
	Board.take(match, events)
	Board.draw(match)
	if done then
		gfx.setColor(gfx.kColorWhite)
		gfx.fillRect(0, 214, 304, 26)
		gfx.setColor(gfx.kColorBlack)
		gfx.drawTextAligned("Ⓐ Play again   Ⓑ Settings", 152, 218, kTextAlignment.center)
	end
end

-- For the autopilot.
function State() return screen, match, settings end
Start = start

function playdate.update()
	Autopilot.tick()
	if screen == "setup" then
		setupInput()
		if screen == "setup" then drawSetup() end
	end
	if screen == "match" then matchFrame() end
	Music.update()
	if showFPS then playdate.drawFPS(0, 0) end
	Autopilot.after()
end
playdate.update = Autopilot.wrap(playdate.update)
