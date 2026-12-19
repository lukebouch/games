-- Draws a Boom Party match from the server's frames (games/boom-party/playdate.ts), in black and white. The board fills the
-- left of the screen with a lane around it where ghosts ride; the right is a panel of who is left and the time.

local gfx <const> = playdate.graphics

Board = {}

local PANEL <const> = 96 -- the panel's width
local FLOOR <const>, BOX <const>, FIXED <const> = 0, 1, 2
local ALIVE <const>, DYING <const>, GHOST <const> = 0, 1, 2
local FLAME <const> = 350 -- ms a blast is drawn

-- One pattern for each of the 8 seats' colors, as no two tanks can be told apart by color here. Set bits are white.
Board.PATTERNS = {
	[0] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF }, -- white
	{ 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00 }, -- black
	{ 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55 }, -- checks
	{ 0xFF, 0x00, 0xFF, 0x00, 0xFF, 0x00, 0xFF, 0x00 }, -- across
	{ 0xCC, 0xCC, 0xCC, 0xCC, 0xCC, 0xCC, 0xCC, 0xCC }, -- down
	{ 0x77, 0xBB, 0xDD, 0xEE, 0x77, 0xBB, 0xDD, 0xEE }, -- slanted
	{ 0xFF, 0xDD, 0xFF, 0x77, 0xFF, 0xDD, 0xFF, 0x77 }, -- spots
	{ 0x00, 0x22, 0x00, 0x88, 0x00, 0x22, 0x00, 0x88 }, -- dark
}
local BRICK <const> = { 0x88, 0xFF, 0x22, 0xFF, 0x88, 0xFF, 0x22, 0xFF }

local smallFont = gfx.font.new("fonts/Roobert-10-Bold")
Board.smallFont = smallFont
local bigFont = gfx.font.new("fonts/Roobert-24-Medium")

-- What the board knows between frames: the map and its picture, robots' names, and blasts still burning.
local map, mw, mh, picture = nil, 0, 0, nil
local cs, ox, oy = 8, 0, 0
local robots = {}
local flames = {}

function Board.reset()
	map, picture, robots, flames = nil, nil, {}, {}
end

local function layout()
	cs = math.min(16, (240) // (mh + 2), (400 - PANEL) // (mw + 2))
	ox = ((400 - PANEL) - (mw + 2) * cs) // 2 + cs
	oy = (240 - (mh + 2) * cs) // 2 + cs
end

-- The map as one picture, drawn again only when a brick breaks.
local function paintMap()
	picture = gfx.image.new(mw * cs, mh * cs, gfx.kColorWhite)
	gfx.pushContext(picture)
	for y = 0, mh - 1 do
		for x = 0, mw - 1 do
			local v = map:byte(y * mw + x + 1) - 48
			local px, py = x * cs, y * cs
			if v == BOX then
				gfx.setPattern(BRICK)
				gfx.fillRect(px, py, cs, cs)
				gfx.setColor(gfx.kColorBlack)
				gfx.drawRect(px, py, cs, cs)
			elseif v == FIXED then
				gfx.setColor(gfx.kColorBlack)
				gfx.fillRect(px, py, cs, cs)
				gfx.setColor(gfx.kColorWhite)
				gfx.drawRect(px + 2, py + 2, cs - 4, cs - 4)
			elseif (x + y) % 2 == 0 and cs >= 10 then
				gfx.setColor(gfx.kColorBlack)
				gfx.drawPixel(px + cs // 2, py + cs // 2) -- a dot in every other square, to count squares by
			end
		end
	end
	gfx.popContext()
end

-- Takes a frame: keeps a new map, and starts any blasts. Returns its events, for sounds.
function Board.take(f)
	if f.m then
		map, mw, mh = f.m, f.mw, f.mh
		if f.r then robots = f.r end
		layout()
		paintMap()
	end
	local now = playdate.getCurrentTimeMilliseconds()
	for _, e in ipairs(f.e or {}) do
		if e[1] == 0 then
			for i = 2, #e do flames[#flames + 1] = { cell = e[i], until_ = now + FLAME } end
		end
	end
	return f.e or {}
end

local function toScreen(x100, y100) return ox + x100 * cs / 100, oy + y100 * cs / 100 end
local function cellCenter(cell) return ox + (cell % mw + 0.5) * cs, oy + (cell // mw + 0.5) * cs end

function Board.nameOf(id, people)
	if id < 0 then return robots[tostring(id)] or "Robot" end
	return people[id] or "?"
end

local function swatch(x, y, r, color)
	gfx.setPattern(Board.PATTERNS[color % 8])
	gfx.fillCircleAtPoint(x, y, r)
	gfx.setColor(gfx.kColorBlack)
	gfx.drawCircleAtPoint(x, y, r)
end
Board.swatch = swatch

local function tank(p, me, turrets, blink)
	local id, color, x, y, angle, life, aim, shield = p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[9]
	local sx, sy = toScreen(x, y)
	local r = math.max(3, cs * 0.4)
	gfx.setLineWidth(1)
	if life == GHOST then
		-- A hollow ghost with eyes, out in the lane around the board.
		gfx.setColor(gfx.kColorWhite)
		gfx.fillCircleAtPoint(sx, sy, r)
		gfx.setColor(gfx.kColorBlack)
		gfx.setDitherPattern(0.5, gfx.image.kDitherTypeBayer2x2)
		gfx.drawCircleAtPoint(sx, sy, r)
		gfx.setColor(gfx.kColorBlack)
		gfx.fillRect(sx - r * 0.45, sy - 1, 2, 2)
		gfx.fillRect(sx + r * 0.45 - 2, sy - 1, 2, 2)
		local charge = p[11]
		if id == me and charge > 0 then
			gfx.fillRect(sx - r, sy + r + 2, (2 * r) * math.min(1, charge / 10), 2)
		end
		return
	end
	if life == DYING then
		if not blink then return end
		gfx.setColor(gfx.kColorBlack)
		gfx.setLineWidth(2)
		gfx.drawLine(sx - r, sy - r, sx + r, sy + r)
		gfx.drawLine(sx - r, sy + r, sx + r, sy - r)
		gfx.setLineWidth(1)
		return
	end
	if life ~= ALIVE then return end
	-- Treads, then the body in its seat's pattern.
	local a = math.rad(angle)
	local ca, sa = math.cos(a), math.sin(a)
	gfx.setColor(gfx.kColorBlack)
	for _, side in ipairs({ -1, 1 }) do
		local tx, ty = sx - sa * side * r * 0.8, sy + ca * side * r * 0.8
		gfx.setLineWidth(math.max(2, cs // 5))
		gfx.drawLine(tx - ca * r * 0.8, ty - sa * r * 0.8, tx + ca * r * 0.8, ty + sa * r * 0.8)
	end
	gfx.setLineWidth(1)
	swatch(sx, sy, r * 0.8, color)
	-- The gun: where the turret aims, or with turrets off a nub the way it faces.
	local g = turrets and math.rad(aim) or a
	local len = turrets and r * 1.3 or r
	gfx.setColor(gfx.kColorWhite)
	gfx.setLineWidth(math.max(3, cs // 4))
	gfx.drawLine(sx, sy, sx + math.cos(g) * len, sy + math.sin(g) * len)
	gfx.setColor(gfx.kColorBlack)
	gfx.setLineWidth(math.max(1, cs // 8))
	gfx.drawLine(sx, sy, sx + math.cos(g) * len, sy + math.sin(g) * len)
	gfx.setLineWidth(1)
	if id == me then
		gfx.setColor(gfx.kColorBlack)
		gfx.drawCircleAtPoint(sx, sy, r + 2)
	end
	if shield > 0 and (shield > 6 or blink) then
		gfx.setDitherPattern(0.5, gfx.image.kDitherTypeBayer2x2)
		gfx.drawCircleAtPoint(sx, sy, r + 4)
		gfx.setColor(gfx.kColorBlack)
	end
end

-- Seconds as m:ss.
local function clock(s) return string.format("%d:%02d", s // 60, s % 60) end

-- `people` are names by id; `me` is this Playdate's player.
function Board.draw(f, me, people, code)
	gfx.clear(gfx.kColorWhite)
	if not map then
		gfx.drawTextAligned("Starting…", 200, 110, kTextAlignment.center)
		return
	end
	local now = playdate.getCurrentTimeMilliseconds()
	local blink = (now // 120) % 2 == 0
	-- The lane where ghosts ride, then the board.
	gfx.setDitherPattern(0.85, gfx.image.kDitherTypeBayer4x4)
	gfx.fillRect(ox - cs, oy - cs, (mw + 2) * cs, (mh + 2) * cs)
	gfx.setColor(gfx.kColorBlack)
	picture:draw(ox, oy)
	gfx.drawRect(ox - 1, oy - 1, mw * cs + 2, mh * cs + 2)

	-- Blasts.
	local left = {}
	for _, fl in ipairs(flames) do
		if fl.until_ > now then
			left[#left + 1] = fl
			local x, y = ox + (fl.cell % mw) * cs, oy + (fl.cell // mw) * cs
			gfx.setColor(gfx.kColorBlack)
			gfx.fillRect(x, y, cs, cs)
			gfx.setColor(gfx.kColorWhite)
			local k = blink and cs // 4 or cs // 3
			gfx.fillRect(x + k, y + k, cs - 2 * k, cs - 2 * k)
		end
	end
	flames = left

	-- Bombs: black, or white while the fuse flashes. A ghost's has a ring.
	for _, b in ipairs(f.b) do
		local x, y = cellCenter(b[1])
		local r = math.max(2, cs * 0.3)
		gfx.setColor(b[3] == 1 and gfx.kColorWhite or gfx.kColorBlack)
		gfx.fillCircleAtPoint(x, y, r)
		gfx.setColor(gfx.kColorBlack)
		gfx.drawCircleAtPoint(x, y, r)
		gfx.drawLine(x + r * 0.5, y - r * 0.8, x + r, y - r * 1.4) -- the fuse
		if b[4] == 1 then gfx.drawCircleAtPoint(x, y, r + 2) end
	end
	-- Ghosts' bombs in flight, high in the middle, with a shadow where they will land.
	for _, l in ipairs(f.o) do
		local fx, fy = toScreen(l[1], l[2])
		local tx, ty = cellCenter(l[3])
		local t = l[4] / 100
		gfx.setColor(gfx.kColorBlack)
		gfx.drawCircleAtPoint(tx, ty, math.max(2, cs * 0.25))
		local x, y = fx + (tx - fx) * t, fy + (ty - fy) * t - math.sin(math.pi * t) * cs * 2
		gfx.fillCircleAtPoint(x, y, math.max(2, cs * 0.25))
	end
	for _, p in ipairs(f.p) do tank(p, me, f.tu == 1, blink) end
	-- Shots: black with a white edge, so they show on anything.
	for _, s in ipairs(f.s) do
		local x, y = toScreen(s[1], s[2])
		gfx.setColor(gfx.kColorWhite)
		gfx.fillCircleAtPoint(x, y, 3)
		gfx.setColor(gfx.kColorBlack)
		gfx.fillCircleAtPoint(x, y, 2)
	end

	Board.panel(f, me, people, code)

	-- The countdown, then who won.
	if f.ph == 0 then
		Board.banner(tostring(math.max(1, f.l)))
	elseif f.ph == 2 then
		Board.banner(f.w ~= 0 and (plain(Board.nameOf(f.w, people)) .. " wins!") or "Draw!")
	end
end

function Board.banner(text)
	gfx.setFont(bigFont)
	local w, h = gfx.getTextSize(text)
	local cx = (400 - PANEL) // 2
	gfx.setColor(gfx.kColorWhite)
	gfx.fillRoundRect(cx - w // 2 - 10, 120 - h // 2 - 6, w + 20, h + 12, 6)
	gfx.setColor(gfx.kColorBlack)
	gfx.drawRoundRect(cx - w // 2 - 10, 120 - h // 2 - 6, w + 20, h + 12, 6)
	gfx.drawTextAligned(text, cx, 120 - h // 2, kTextAlignment.center)
	gfx.setFont(gfx.getSystemFont())
end

-- The time, everyone in the match, and how this Playdate's own tank is doing.
function Board.panel(f, me, people, code)
	local x0 = 400 - PANEL
	gfx.setColor(gfx.kColorWhite)
	gfx.fillRect(x0, 0, PANEL, 240)
	gfx.setColor(gfx.kColorBlack)
	gfx.drawLine(x0, 0, x0, 240)
	gfx.setFont(smallFont)
	gfx.drawText("Room " .. (code or ""), x0 + 6, 4)
	gfx.setFont(bigFont)
	gfx.drawText(clock(math.max(0, f.l)), x0 + 6, 18)
	gfx.setFont(smallFont)
	local y = 52
	local mine
	for _, p in ipairs(f.p) do
		if p[6] ~= 3 then
			local life = p[6]
			swatch(x0 + 10, y + 7, 5, p[2])
			local name = Board.nameOf(p[1], people)
			if #name > 8 then name = name:sub(1, 7) .. "…" end
			if p[1] == me then name = "*" .. name end
			gfx.drawText(plain(name), x0 + 19, y)
			local state = life == ALIVE and tostring(p[8]) or (life == GHOST and "~" or "x")
			gfx.drawTextAligned(state, 400 - 4, y, kTextAlignment.right)
			y = y + 16
		end
		if p[1] == me then mine = p end
	end
	-- Your turret's reload, and how to aim it.
	if mine and f.tu == 1 and mine[6] == ALIVE then
		local w = PANEL - 12
		gfx.drawRect(x0 + 6, 214, w, 6)
		gfx.fillRect(x0 + 6, 214, w * (1 - math.min(15, mine[10]) / 15), 6)
		if playdate.isCrankDocked() then gfx.drawText("Crank to aim", x0 + 6, 222) end
	elseif mine and mine[6] == GHOST then
		gfx.drawText(mine[12] > 0 and "Wait…" or "Hold A to lob", x0 + 6, 222)
	end
	gfx.setFont(gfx.getSystemFont())
end
