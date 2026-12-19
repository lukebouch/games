-- In the Simulator only, `autoplay CODE` after the game on the command line plays by itself: it joins room CODE on a server on
-- this computer, starts Boom Party if it is the host, drives about dropping bombs and turning the crank, and saves what the
-- screen shows to /tmp/playdate-boom-party/ now and then. For trying the game against the server without hands.

Autopilot = { tick = function() end, after = function() end, wrap = function(update) return update end }

local args = {}
for _, a in ipairs(playdate.argv or {}) do
	if #args > 0 or a == "autoplay" then args[#args + 1] = a end
end
if not playdate.isSimulator or #args == 0 then return end
local argv = args

local gfx <const> = playdate.graphics
local DIR <const> = "/tmp/playdate-boom-party/"
Autopilot.active = true
local frames, shots, joined = 0, 0, false
local held, justPressed, crank = {}, {}, 0
local dx, dy = 0, 0

Controls.pressed = function(b) return justPressed[b] == true end
Controls.held = function(b) return held[b] == true end
Controls.crank = function() return crank end

function Autopilot.tick()
	frames += 1
	justPressed = {}
	if not joined then
		joined = true
		Join("Local", argv[3] or "Autopilot", argv[2] or "")
		return
	end
	local screen, room, frame = State()
	if screen ~= "room" or not room then return end
	if room.host and room.phase ~= "match" and frames % 60 == 0 then justPressed[playdate.kButtonA] = true end
	-- A new way to drive every second, a bomb every few, and the turret sweeping round.
	if frames % 30 == 0 then
		local ways = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }
		local w = ways[math.random(1, 4)]
		dx, dy = w[1], w[2]
	end
	held = {
		[playdate.kButtonRight] = dx > 0, [playdate.kButtonLeft] = dx < 0, [playdate.kButtonDown] = dy > 0, [playdate.kButtonUp] = dy < 0,
		[playdate.kButtonA] = frames % 90 < 3, [playdate.kButtonB] = frames % 45 == 0,
	}
	crank = (crank + 6) % 360
end

-- Anything that goes wrong is written down, as the Simulator only shows it on its screen.
function Autopilot.wrap(update)
	return function()
		local ok, err = xpcall(update, debug.traceback)
		if not ok then
			playdate.simulator.writeToFile(gfx.getDisplayImage(), DIR .. "error.png")
			local f = playdate.file.open("error.txt", playdate.file.kFileWrite)
			f:write(tostring(err))
			f:close()
			error(err)
		end
	end
end

-- What the screen shows, every 2 seconds, up to 40 of them.
function Autopilot.after()
	if frames % 60 ~= 0 or shots >= 40 then return end
	shots += 1
	playdate.simulator.writeToFile(gfx.getDisplayImage(), string.format("%sscreen-%02d.png", DIR, shots))
	local screen, room, frame = State()
	print(string.format("autopilot %d: %s %s %s", shots, screen, room and room.phase or "-", frame and #frame.p or "-"))
end
