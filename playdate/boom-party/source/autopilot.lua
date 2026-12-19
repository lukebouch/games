-- In the Simulator only, `autoplay` after the game on the command line plays by itself: it starts a match, drives your tank
-- with a robot's brain, starts again when the match is over, and saves what the screen shows to /tmp/playdate-boom-party/ now
-- and then, with how long frames took. For trying the game without hands.

Autopilot = { tick = function() end, after = function() end, wrap = function(update) return update end }

-- `autoplay crowd` plays the heaviest match there is: 7 hard robots on a huge map.
local on, crowd = false, false
for _, a in ipairs(playdate.argv or {}) do
	if a == "autoplay" then on = true end
	if a == "crowd" then crowd = true end
end
if not playdate.isSimulator or not on then return end

local gfx <const> = playdate.graphics
local DIR <const> = "/tmp/playdate-boom-party/"
Autopilot.active = true
local frames, shots, matches = 0, 0, 0
local held, justPressed, aim = {}, {}, nil
local crew, crewOf = nil, nil
local slowest, began = 0, 0
-- The most each part took in one frame, in ms, since the last report.
local parts = {}
local function timed(name, t, k)
	local f = t[k]
	t[k] = function(...)
		local t0 = playdate.getElapsedTime()
		local a, b = f(...)
		parts[name] = (parts[name] or 0) + (playdate.getElapsedTime() - t0) * 1000
		return a, b
	end
end
playdate.resetElapsedTime()
timed("tick", Match, "tick"); timed("think", Crew, "think"); timed("look", Crew, "look"); timed("point", Crew, "point")
timed("draw", Board, "draw"); timed("music", Music, "update")
local worst = {}

Controls.pressed = function(b) return justPressed[b] == true end
Controls.held = function(b) return held[b] == true end
Controls.aim = function() return aim end

function Autopilot.tick()
	frames += 1
	began = playdate.getCurrentTimeMilliseconds()
	justPressed, held = {}, {}
	local screen, match, settings = State()
	if crowd then settings.robots, settings.size, settings.skill, settings.lives = 7, 3, 2, 3 end
	if screen == "setup" then
		if frames % 30 == 0 then justPressed[playdate.kButtonA] = true end
		return
	end
	if match.phase == "over" then
		if match.result and frames % 30 == 0 then justPressed[playdate.kButtonA] = true end
		return
	end
	if crewOf ~= match then crew, crewOf = Crew.new(match), match; matches += 1 end
	local me = match:find(Match.ME)
	local c = crew:control(me)
	held = {
		[playdate.kButtonRight] = c.dx > 0, [playdate.kButtonLeft] = c.dx < 0, [playdate.kButtonDown] = c.dy > 0, [playdate.kButtonUp] = c.dy < 0,
		[playdate.kButtonA] = c.a, [playdate.kButtonB] = c.f,
	}
	aim = c.aim
end

-- Anything that goes wrong is written down, as the Simulator only shows it on its screen.
function Autopilot.wrap(update)
	return function()
		local ok, err = xpcall(update, debug.traceback)
		if not ok then
			playdate.simulator.writeToFile(gfx.getDisplayImage(), DIR .. "error.png")
			print("autopilot error: " .. tostring(err))
			error(err)
		end
	end
end

-- What the screen shows, every 2 seconds, up to 60 of them.
function Autopilot.after()
	slowest = math.max(slowest, playdate.getCurrentTimeMilliseconds() - began)
	for k, v in pairs(parts) do worst[k] = math.max(worst[k] or 0, v) end
	parts = {}
	if frames % 60 ~= 0 or shots >= 60 then return end
	shots += 1
	playdate.simulator.writeToFile(gfx.getDisplayImage(), string.format("%sscreen-%02d.png", DIR, shots))
	local screen, match = State()
	local alive = 0
	if match then for _, p in ipairs(match.players) do if p.life == "alive" then alive += 1 end end end
	print(string.format("autopilot %d: match %d %s %s alive %d slowest %dms", shots, matches, screen, match and match.phase or "-", alive, slowest))
	local w = {}
	for k, v in pairs(worst) do w[#w + 1] = string.format("%s %.1f", k, v) end
	table.sort(w)
	print("  worst ms: " .. table.concat(w, ", "))
	slowest, worst = 0, {}
end
