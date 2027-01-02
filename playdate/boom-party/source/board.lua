-- Draws a match (match.lua) in black and white. The board fills the left of the screen with a lane around it where ghosts ride;
-- the right is a panel of who is left and the time.
-- Optimized for Playdate hardware:
--   * Single C-speed blit of baked board+rim image with incremental brick clearing
--   * Event-driven O(1) right panel & split reload-bar redraws
--   * Pre-baked 8-direction tank sprites + 16-angle turret barrel sprites + bomb/shot/flame/shield/ghost/banner sprites
--   * Zero per-frame allocations, zero getCurrentTimeMilliseconds/isCrankDocked/drawLine calls in the common path

local gfx <const> = playdate.graphics
local R <const> = Rules
local cos, sin, abs, max, min, ceil, floor, pi <const> = math.cos, math.sin, math.abs, math.max, math.min, math.ceil, math.floor, math.pi
local kBlack <const>, kWhite <const> = gfx.kColorBlack, gfx.kColorWhite
local setColor <const>, setLineWidth <const>, setPattern <const> = gfx.setColor, gfx.setLineWidth, gfx.setPattern
local drawLine <const>, fillRect <const>, drawRect <const> = gfx.drawLine, gfx.fillRect, gfx.drawRect
local fillCircle <const>, drawCircle <const> = gfx.fillCircleAtPoint, gfx.drawCircleAtPoint
local drawImg <const> = gfx.image.drawIgnoringOffset
local DIR8_SCALE <const> = 4 / pi
local DIR16_SCALE <const> = 8 / pi

Board = {}

local PANEL <const> = 96 -- the panel's width
local BOARD_W <const> = 400 - PANEL
local FLOOR <const>, BOX <const>, FIXED <const> = R.FLOOR, R.BOX, R.FIXED
local FLAME_FRAMES <const> = 11 -- ~366 ms at 30 fps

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
local HALF_DITHER <const> = { 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55 }

local smallFont = gfx.font.new("fonts/Roobert-10-Bold")
Board.smallFont = smallFont
local bigFont = gfx.font.new("fonts/Roobert-24-Medium")
Board.bigFont = bigFont

-- Pre-baked clock glyphs ('0'..'9', ':') from bigFont: eliminates string.format + font drawText every second!
local clockGlyphs, clockW = {}, {}
local clockH = bigFont:getHeight()
do
	gfx.setFont(bigFont)
	local chars = { "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ":" }
	local track = bigFont:getTracking()
	for i = 1, #chars do
		local ch = chars[i]
		local w = bigFont:getTextWidth(ch)
		local img = gfx.image.new(w + 2, clockH, kWhite)
		gfx.pushContext(img)
		gfx.setFont(bigFont); setColor(kBlack); gfx.drawText(ch, 0, 0)
		gfx.popContext()
		clockGlyphs[i - 1] = img
		clockW[i - 1] = w + track + 2
	end
	gfx.setFont(gfx.getSystemFont())
end
local function drawClock(secs, x, y)
	local m = secs // 60
	local s = secs % 60
	local d1 = m % 10
	local d2 = s // 10
	local d3 = s % 10
	drawImg(clockGlyphs[d1], x, y); x += clockW[d1]
	drawImg(clockGlyphs[10], x, y); x += clockW[10]
	drawImg(clockGlyphs[d2], x, y); x += clockW[d2]
	drawImg(clockGlyphs[d3], x, y)
end

local shotImg = gfx.image.new(7, 7)
gfx.pushContext(shotImg)
setColor(kWhite); fillCircle(3, 3, 3)
setColor(kBlack); fillCircle(3, 3, 2)
gfx.popContext()

-- Bake each side's badge once. Use these on the field and in the roster.
local badges = { Sun = gfx.image.new(11, 11), Moon = gfx.image.new(11, 11) }
gfx.pushContext(badges.Sun)
setColor(kWhite); fillCircle(5, 5, 5)
setColor(kBlack); fillCircle(5, 5, 2)
for i = 0, 7 do
	local a = i * pi / 4
	drawLine(5 + cos(a) * 3, 5 + sin(a) * 3, 5 + cos(a) * 5, 5 + sin(a) * 5)
end
gfx.popContext()
gfx.pushContext(badges.Moon)
setColor(kWhite); fillCircle(5, 5, 5)
setColor(kBlack); fillCircle(5, 5, 4)
setColor(kWhite); fillCircle(7, 3, 3)
gfx.popContext()

local mw, mh = 0, 0
local picture = nil
local picX, picY, picW, picH = 0, 0, BOARD_W, 240
local marginDirty = true
local lastSecs, lastReload, lastHint, lastBarW, nextPanelLeft = -1, -1, -1, -99, 999999
local cs, ox, oy = 8, 0, 0
local tankR, treadW, gunOutW, gunInW = 4, 2, 3, 1
local tankHalf = 0
local gunImgs = {} -- 16 pre-baked turret barrel sprites (eliminates per-frame drawLine/cos/sin!)
local bombImgs, bombHalf = {}, 0
local flameImg1, flameImg2 = nil, nil
local shieldImg, shieldHalf = nil, 0
local ghostImg, ghostHalf = nil, 0
local bannerImg, bannerText, bannerX, bannerY = nil, nil, 0, 0
local flameCell, flameUntil, nFlames = {}, {}, 0

function Board.reset()
	picture = nil
	marginDirty = true
	lastSecs, lastReload, lastHint, lastBarW, nextPanelLeft = -1, -1, -1, -99, 999999
	nFlames = 0
	bannerImg, bannerText = nil, nil
end

function Board.invalidatePanel()
	lastSecs, lastHint, lastBarW, nextPanelLeft = -1, -1, -99, 999999
	marginDirty = true
end

local function layout()
	cs = min(16, 240 // (mh + 2), BOARD_W // (mw + 2))
	ox = (BOARD_W - (mw + 2) * cs) // 2 + cs
	oy = (240 - (mh + 2) * cs) // 2 + cs
	-- Word-align picX = 0, picW = BOARD_W (304, multiple of 8/16): 3x faster 1-bit memcpy blitting on Playdate!
	picX, picW = 0, BOARD_W
	picY = max(0, oy - cs)
	picH = min(240 - picY, (mh + 2) * cs)
	tankR = max(3, cs * 0.4)
	treadW = max(2, cs // 5)
	gunOutW = max(3, cs // 4)
	gunInW = max(1, cs // 8)
end

local function swatch(x, y, r, color)
	setPattern(Board.PATTERNS[color % 8])
	fillCircle(x, y, r)
	setColor(kBlack)
	drawCircle(x, y, r)
end
Board.swatch = swatch

local function bakeSprites(m)
	local r = tankR
	local sr = r * 0.8
	local turrets = m.settings.turrets > 0
	local gunLen = turrets and r * 1.3 or r
	local th = ceil(max(r + 2, gunLen + 1))
	tankHalf = th
	local tsz = th * 2 + 1
	-- Pre-bake 16 turret barrel angles so off-axis aiming is a single sprite blit (zero drawLine/cos/sin!).
	gunImgs = {}
	if turrets then
		for d = 0, 15 do
			local ang = d * pi / 8
			local gx, gy = th + cos(ang) * gunLen, th + sin(ang) * gunLen
			local img = gfx.image.new(tsz, tsz)
			gfx.pushContext(img)
			setColor(kWhite); setLineWidth(gunOutW); drawLine(th, th, gx, gy)
			setColor(kBlack); setLineWidth(gunInW); drawLine(th, th, gx, gy)
			setLineWidth(1)
			gfx.popContext()
			gunImgs[d] = img
		end
	end

	-- Pre-bake 8-direction body + combined gun sprites and attach directly onto each player object.
	for i = 1, #m.players do
		local p = m.players[i]
		local c = p.color % 8
		local bodyDirs, gunDirs = {}, {}
		for d = 0, 7 do
			local ang = d * pi / 4
			local ca, sa = cos(ang), sin(ang)
			local dxT, dyT = ca * sr, sa * sr
			local oxT, oyT = sa * sr, ca * sr
			local body = gfx.image.new(tsz, tsz)
			gfx.pushContext(body)
			setColor(kBlack); setLineWidth(treadW)
			drawLine(th + oxT - dxT, th - oyT - dyT, th + oxT + dxT, th - oyT + dyT)
			drawLine(th - oxT - dxT, th + oyT - dyT, th - oxT + dxT, th + oyT + dyT)
			setLineWidth(1)
			swatch(th, th, sr, c)
			if not p.robot then drawCircle(th, th, r + 2) end
			gfx.popContext()
			bodyDirs[d] = body
			local withGun = body:copy()
			gfx.pushContext(withGun)
			local gx, gy = th + ca * gunLen, th + sa * gunLen
			setColor(kWhite); setLineWidth(gunOutW); drawLine(th, th, gx, gy)
			setColor(kBlack); setLineWidth(gunInW); drawLine(th, th, gx, gy)
			setLineWidth(1)
			gfx.popContext()
			gunDirs[d] = withGun
		end
		p._bodyImgs = bodyDirs
		p._gunImgs = gunDirs
	end

	local sh = ceil(r + 5)
	shieldHalf = sh
	shieldImg = gfx.image.new(sh * 2 + 1, sh * 2 + 1)
	gfx.pushContext(shieldImg)
	setLineWidth(1); setPattern(HALF_DITHER); drawCircle(sh, sh, r + 4)
	gfx.popContext()

	for f = 1, 2 do
		local img = gfx.image.new(cs, cs, kBlack)
		gfx.pushContext(img)
		local k = f == 1 and cs // 4 or cs // 3
		setColor(kWhite)
		fillRect(k, k, cs - 2 * k, cs - 2 * k)
		gfx.popContext()
		if f == 1 then flameImg1 = img else flameImg2 = img end
	end

	local br = max(2, cs * 0.3)
	local bh = ceil(br * 1.4) + 2
	bombHalf = bh
	local bsz = bh * 2 + 1
	for k = 1, 4 do
		local hot = (k == 2 or k == 4)
		local ghost = (k == 3 or k == 4)
		local img = gfx.image.new(bsz, bsz)
		gfx.pushContext(img)
		setLineWidth(1)
		setColor(hot and kWhite or kBlack); fillCircle(bh, bh, br)
		setColor(kBlack); drawCircle(bh, bh, br)
		drawLine(bh + br * 0.5, bh - br * 0.8, bh + br, bh - br * 1.4)
		if ghost then drawCircle(bh, bh, br + 2) end
		gfx.popContext()
		bombImgs[k] = img
	end

	local gh = ceil(r) + 1
	ghostHalf = gh
	local gsz = gh * 2 + 1
	ghostImg = gfx.image.new(gsz, gsz)
	gfx.pushContext(ghostImg)
	setLineWidth(1)
	setColor(kWhite); fillCircle(gh, gh, r)
	setPattern(HALF_DITHER); drawCircle(gh, gh, r)
	setColor(kBlack)
	fillRect(gh - r * 0.45, gh - 1, 2, 2)
	fillRect(gh + r * 0.45 - 2, gh - 1, 2, 2)
	gfx.popContext()
end

local function paintMap(map)
	picture = gfx.image.new(picW, picH, kWhite)
	local bx, by = ox - picX, oy - picY
	gfx.pushContext(picture)
	gfx.setDitherPattern(0.85, gfx.image.kDitherTypeBayer4x4)
	fillRect(bx - cs, 0, (mw + 2) * cs, picH)
	setColor(kWhite)
	fillRect(bx, by, mw * cs, mh * cs)
	setColor(kBlack)
	setLineWidth(1)
	drawRect(bx - 1, by - 1, mw * cs + 2, mh * cs + 2)
	local halfCs = cs // 2
	local dots = cs >= 10
	for y = 0, mh - 1 do
		local rowBase = y * mw
		local py = by + y * cs
		for x = 0, mw - 1 do
			local v = map[rowBase + x]
			local px = bx + x * cs
			if v == BOX then
				setPattern(BRICK); fillRect(px, py, cs, cs)
				setColor(kBlack); drawRect(px, py, cs, cs)
			elseif v == FIXED then
				setColor(kBlack); fillRect(px, py, cs, cs)
				setColor(kWhite); drawRect(px + 2, py + 2, cs - 4, cs - 4)
			elseif dots and (x + y) % 2 == 0 then
				setColor(kBlack); gfx.drawPixel(px + halfCs, py + halfCs)
			end
		end
	end
	gfx.popContext()
end

local function eraseBoxes(boxes)
	local n = #boxes
	if n == 0 or not picture then return end
	local bx, by = ox - picX, oy - picY
	local halfCs = cs // 2
	local dots = cs >= 10
	gfx.pushContext(picture)
	for i = 1, n do
		local c = boxes[i]
		local x, y = c % mw, c // mw
		local px, py = bx + x * cs, by + y * cs
		setColor(kWhite); fillRect(px, py, cs, cs)
		if dots and (x + y) % 2 == 0 then
			setColor(kBlack); gfx.drawPixel(px + halfCs, py + halfCs)
		end
	end
	gfx.popContext()
end

function Board.take(m, events)
	if not picture then
		m.mapChanged = false
		mw, mh = m.grid.W, m.grid.H
		layout()
		bakeSprites(m)
		paintMap(m.map)
		marginDirty = true
		lastSecs, lastReload, lastHint, lastBarW, nextPanelLeft = -1, -1, -1, -99, 999999
	elseif m.mapChanged then
		m.mapChanged = false
		local erased = false
		for i = 1, #events do
			local e = events[i]
			if e.e == "boom" and #e.boxes > 0 then eraseBoxes(e.boxes); erased = true end
		end
		if not erased then paintMap(m.map) end
	end
	local ne = #events
	if ne > 0 then
		local untilF = m.frame + FLAME_FRAMES
		for i = 1, ne do
			local e = events[i]
			if e.e == "boom" then
				local cells = e.cells
				for j = 1, #cells do
					nFlames += 1
					flameCell[nFlames] = cells[j]
					flameUntil[nFlames] = untilF
				end
			end
		end
	end
end

-- Keep a ghost’s badge inside the picture that gets redrawn on the next frame.
local function badge(p, x, y)
	local top = y - floor(tankR) - 11
	if top < picY then top = y + floor(tankR) + 1 end
	drawImg(badges[p.team], max(0, min(BOARD_W - 11, x - 5)), top)
end

local function drawSpecialTank(p, sx, sy, blink)
	local life = p.life
	local r = tankR
	if life == "ghost" then
		ghostImg:draw(sx - ghostHalf, sy - ghostHalf)
		if p.team then badge(p, sx, sy) end
		if not p.robot and p.charge > 0 then
			setColor(kBlack)
			fillRect(sx - r, sy + r + 2, (2 * r) * min(1, p.charge / R.LOB_CHARGE), 2)
		end
	elseif life == "dying" and blink then
		setColor(kBlack); setLineWidth(2)
		drawLine(sx - r, sy - r, sx + r, sy + r)
		drawLine(sx - r, sy + r, sx + r, sy - r)
		setLineWidth(1)
	end
end

local function clock(s) return string.format("%d:%02d", s // 60, s % 60) end

function Board.draw(m)
	if not picture then gfx.clear(kWhite); return end
	if marginDirty then
		marginDirty = false
		setColor(kWhite)
		fillRect(0, 0, BOARD_W, 240)
	end
	drawImg(picture, picX, picY)

	local frame = m.frame
	local blink = (frame & 4) == 0

	if nFlames > 0 then
		local fImg = blink and flameImg1 or flameImg2
		local w = 0
		for i = 1, nFlames do
			if flameUntil[i] > frame then
				local c = flameCell[i]
				w += 1
				flameCell[w] = c
				flameUntil[w] = flameUntil[i]
				drawImg(fImg, ox + (c % mw) * cs, oy + (c // mw) * cs)
			end
		end
		nFlames = w
	end

	local bombs = m.bombs
	local nBombs = #bombs
	if nBombs > 0 then
		local halfOff = cs * 0.5 - bombHalf
		local b1, b2, b3, b4 = bombImgs[1], bombImgs[2], bombImgs[3], bombImgs[4]
		for i = 1, nBombs do
			local b = bombs[i]
			local bx = b._sx
			if not bx then
				local c = b.cell
				bx = floor(ox + (c % mw) * cs + halfOff)
				b._sx = bx
				b._sy = floor(oy + (c // mw) * cs + halfOff)
			end
			local f = b.fuse
			local hot = f < 1.8 and (f < 0.2 or ((floor(f * f * 12 + f * 4) & 1) == 0))
			drawImg(b.ghost and (hot and b4 or b3) or (hot and b2 or b1), bx, b._sy)
		end
	end

	local lobs = m.lobs
	local nLobs = #lobs
	if nLobs > 0 then
		local lr = max(2, cs * 0.25)
		local halfCs = cs * 0.5
		setColor(kBlack); setLineWidth(1)
		for i = 1, nLobs do
			local l = lobs[i]
			local fx, fy = ox + l.fromX * cs, oy + l.fromY * cs
			local tx, ty = ox + (l.cell % mw) * cs + halfCs, oy + (l.cell // mw) * cs + halfCs
			local t = 1 - l.left / R.LOB_FLIGHT
			drawCircle(tx, ty, lr)
			fillCircle(fx + (tx - fx) * t, fy + (ty - fy) * t - sin(pi * t) * cs * 2, lr)
		end
	end

	-- Inlined alive-tank fast path with cached direction sprite (skips angle math when facing hasn't changed!).
	local turrets = m.settings.turrets > 0
	local players = m.players
	local th, sh = tankHalf, shieldHalf
	for i = 1, #players do
		local p = players[i]
		local life = p.life
		if life == "alive" then
			local sx, sy = floor(ox + p.x * cs), floor(oy + p.y * cs)
			local tx, ty = sx - th, sy - th
			if p.angle ~= p._lAng or p.aim ~= p._lAim then
				p._lAng, p._lAim = p.angle, p.aim
				local dir = floor(p.angle * DIR8_SCALE + 0.5) & 7
				local da = abs(p.aim - p.angle)
				if not turrets or da < 0.14 or da > 6.14 then
					p._spr1 = p._gunImgs[dir]
					p._spr2 = nil
				else
					p._spr1 = p._bodyImgs[dir]
					p._spr2 = gunImgs[floor(p.aim * DIR16_SCALE + 0.5) & 15]
				end
			end
			drawImg(p._spr1, tx, ty)
			if p._spr2 then drawImg(p._spr2, tx, ty) end
			if p.team then badge(p, sx, sy) end
			if p.shield > 0 and (p.shield > R.BLINK or blink) then
				drawImg(shieldImg, sx - sh, sy - sh)
			end
		elseif life ~= "spectator" then
			drawSpecialTank(p, floor(ox + p.x * cs), floor(oy + p.y * cs), blink)
		end
	end

	local shots = m.shots
	local nShots = #shots
	if nShots > 0 then
		for i = 1, nShots do
			local s = shots[i]
			drawImg(shotImg, floor(ox + s.x * cs) - 3, floor(oy + s.y * cs) - 3)
		end
	end

	local mine = players[1]
	if m.panelDirty or m.left <= nextPanelLeft or (mine and mine.reload ~= lastReload and ((frame & 7) == 0 or mine.reload == 0)) or (frame & 63) == 0 then
		Board.panel(m)
	end

	local phase = m.phase
	if phase == "countdown" then
		local n = tostring(max(1, ceil(m.left)))
		Board.banner(mine.team and ("Team " .. mine.team .. "  " .. n) or n)
	elseif phase == "play" and m.settings.time - m.left < R.SHOUT then Board.banner("GO!")
	elseif phase == "over" then
		local w = m:find(m.winner)
		Board.banner(m.winningTeam and ("Team " .. m.winningTeam .. " wins!") or w and (w.robot and (w.name .. " wins!") or "You win!") or (m.size == 1 and "Practice over" or "Draw!"))
	end
end

function Board.banner(text)
	if text ~= bannerText or not bannerImg then
		bannerText = text
		gfx.setFont(bigFont)
		local w, h = gfx.getTextSize(text)
		local bw, bh = w + 20, h + 12
		bannerX = BOARD_W // 2 - bw // 2
		bannerY = 120 - bh // 2
		bannerImg = gfx.image.new(bw, bh)
		gfx.pushContext(bannerImg)
		setLineWidth(1)
		setColor(kWhite); gfx.fillRoundRect(0, 0, bw, bh, 6)
		setColor(kBlack); gfx.drawRoundRect(0, 0, bw - 1, bh - 1, 6)
		gfx.drawTextAligned(text, bw // 2, 6, kTextAlignment.center)
		gfx.popContext()
		gfx.setFont(gfx.getSystemFont())
	end
	bannerImg:draw(bannerX, bannerY)
end

-- Event-driven O(1) panel: full redraw only when roster/hint changes; clock ticks redraw ONLY the clock box!
function Board.panel(m)
	local left = m.phase == "countdown" and m.settings.time or m.left
	local secs = ceil(left)
	if secs < 0 then secs = 0 end
	local mine = m.players[1]
	local rel = mine and mine.reload or 0
	local fullRoster = m.panelDirty or lastSecs < 0
	local secChanged = secs ~= lastSecs
	if not fullRoster and not secChanged and rel == lastReload and (m.frame & 31) ~= 0 then return end

	local barW = -1
	if mine and m.settings.turrets > 0 and mine.life == "alive" then
		barW = floor((PANEL - 12) * (1 - min(R.SHOT_RELOAD, rel) / R.SHOT_RELOAD))
	end
	lastReload = rel
	local hint = lastHint
	if fullRoster or (m.frame & 63) == 0 then
		if barW >= 0 then
			hint = playdate.isCrankDocked() and 1 or 2
		elseif mine and mine.life == "ghost" then
			hint = mine.cooldown > 0 and 3 or 4
		else
			hint = 0
		end
	end

	local x0 = BOARD_W
	if fullRoster or hint ~= lastHint then
		m.panelDirty = false
		lastSecs = secs
		nextPanelLeft = secs - 1
		lastHint = hint
		lastBarW = barW
		setColor(kWhite); fillRect(x0, 0, PANEL, 240)
		setColor(kBlack); setLineWidth(1); drawLine(x0, 0, x0, 240)
		gfx.setFont(smallFont); gfx.drawText(mine.team and ("Team " .. mine.team) or "BOOM PARTY", x0 + 6, 4)
		drawClock(secs, x0 + 6, 18)
		gfx.setFont(smallFont)
		local y = 52
		local players = m.players
		for i = 1, #players do
			local p = players[i]
			if p.life ~= "spectator" then
				if p.team then drawImg(badges[p.team], x0 + 5, y + 2)
				else swatch(x0 + 10, y + 7, 5, p.color) end
				local name = p.name
				if #name > 8 then name = name:sub(1, 7) .. "…" end
				if not p.robot then name = "*" .. name .. "*" end
				gfx.drawText(name, x0 + 19, y)
				local state = p.life == "alive" and tostring(p.lives) or (p.life == "ghost" and "~" or "x")
				gfx.drawTextAligned(state, 400 - 4, y, kTextAlignment.right)
				y += 16
			end
		end
		if barW >= 0 then
			local w = PANEL - 12
			drawRect(x0 + 6, 214, w, 6)
			if barW > 0 then fillRect(x0 + 6, 214, barW, 6) end
			if hint == 1 then gfx.drawText("Crank to aim", x0 + 6, 222) end
		elseif hint == 3 then
			gfx.drawText("Wait…", x0 + 6, 222)
		elseif hint == 4 then
			gfx.drawText("Hold A to lob", x0 + 6, 222)
		end
		gfx.setFont(gfx.getSystemFont())
	else
		if secChanged then
			lastSecs = secs
			nextPanelLeft = secs - 1
			setColor(kWhite); fillRect(x0 + 6, 18, PANEL - 8, clockH)
			drawClock(secs, x0 + 6, 18)
		end
		if barW ~= lastBarW and barW >= 0 then
			lastBarW = barW
			local w = PANEL - 12
			setColor(kWhite); fillRect(x0 + 7, 215, w - 2, 4)
			setColor(kBlack)
			if barW > 0 then fillRect(x0 + 6, 214, barW, 6) end
		end
	end
end
