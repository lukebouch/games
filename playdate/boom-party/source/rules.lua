-- Boom Party's rules, from web/games/boom-party/rules.ts, for a match the Playdate runs itself. Squares are numbered from 0, row by
-- row, as there. The Playdate's numbers are 32-bit, so what is a hair's breadth there (1e-9) is EPS here.

Rules = {}
local R <const> = Rules

R.TICK = 1 / 30
local SHOT_STEP <const> = 1 / 60
R.FLOOR, R.BOX, R.FIXED = 0, 1, 2
R.GHOST_SPEED, R.HALF = 6, 0.36
R.SPEED_UP, R.SLOW_DOWN = 0.15, 0.08
R.LOB_FLIGHT, R.LOB_FUSE, R.LOB_BLAST, R.LOB_CHARGE = 0.9, 1.2, 1, 1
R.FLAME = 0.2
R.DIG = 2
R.SHOT_SPEED, R.SHOT_RADIUS, R.SHOT_BOUNCES, R.SHOT_RELOAD = 12, 0.09, 2, 1.5
R.BARREL = 0.45
R.TANK_RADIUS = 0.4
R.BOMB_RADIUS = 0.3
R.SHOT_ARM = 1
R.SHIELD = 2
R.BLINK = 0.6
R.SHOUT = 0.8
R.RIM = 1
R.MAX_PLAYERS = 8
local EPS <const> = 1e-4
local INV_SQRT2 <const> = 0.7071067811865476

local TICK <const>, FLOOR <const>, BOX <const>, FIXED <const> = R.TICK, R.FLOOR, R.BOX, R.FIXED
local HALF <const>, SHOT_RADIUS <const>, DIG <const> = R.HALF, R.SHOT_RADIUS, R.DIG
local floor, abs, min, max, sqrt, ceil <const> = math.floor, math.abs, math.min, math.max, math.sqrt, math.ceil
local atan, cos, sin, huge <const> = math.atan, math.cos, math.sin, math.huge

R.SIZES = { { 19, 15 }, { 25, 19 }, { 31, 23 }, { 37, 29 } }
-- What can be changed before a match, in the order the settings screen lists them. Robots is how many play against you.
R.SETTINGS = {
	{ key = "robots", label = "Robots", value = 3, options = { { 0, "None, practice" }, { 1, "1" }, { 2, "2" }, { 3, "3" }, { 5, "5" }, { 7, "7" } } },
	{ key = "skill", label = "Robots are", value = 1, options = { { 0, "Easy" }, { 1, "Normal" }, { 2, "Hard" } } },
	{ key = "teams", label = "Sides", value = 0, options = { { 0, "Free for all" }, { 1, "Sun and Moon" } } },
	{ key = "lives", label = "Lives", value = 1, options = { { 1, "1" }, { 2, "2" }, { 3, "3" }, { 5, "5" }, { 10, "10" } } },
	{ key = "friendly", label = "Friendly fire", value = 1, options = { { 0, "Off" }, { 1, "On" } } },
	{ key = "size", label = "Map size", value = 0, options = { { 0, "Small" }, { 1, "Medium" }, { 2, "Large" }, { 3, "Huge" } } },
	{ key = "boxes", label = "Brick walls", value = 0.36, options = { { 0, "None" }, { 0.3, "Few" }, { 0.36, "Normal" }, { 0.55, "Lots" } } },
	{ key = "steel", label = "Steel blocks", value = 0.16, options = { { 0, "None" }, { 0.095, "Normal" }, { 0.16, "Lots" } } },
	{ key = "time", label = "Time limit", value = 180, options = { { 60, "1 min" }, { 120, "2 min" }, { 180, "3 min" }, { 300, "5 min" } } },
	{ key = "speed", label = "Tank speed", value = 6, options = { { 3.7, "Slow" }, { 4.8, "Normal" }, { 6, "Fast" }, { 7.5, "Turbo" } } },
	{ key = "bombs", label = "Bombs each", value = 5, options = { { 0, "Off, shooting only" }, { 1, "1" }, { 2, "2" }, { 3, "3" }, { 5, "5" }, { 10, "10" } } },
	{ key = "blast", label = "Blast reach", value = 2, options = { { 1, "1 square" }, { 2, "2 squares" }, { 3, "3 squares" }, { 4, "4 squares" } } },
	{ key = "turrets", label = "Turrets", value = 1, options = { { 0, "Off" }, { 1, "On" } } },
	{ key = "fuse", label = "Bomb fuse", value = 2.6, options = { { 2, "Short" }, { 2.6, "Normal" }, { 3.5, "Long" } } },
	{ key = "lobs", label = "Ghost bombs", value = 6, options = { { 0, "No ghosts" }, { 10, "Rare" }, { 6, "Normal" }, { 3, "Frequent" } } },
}
function R.defaults()
	local s = {}
	for _, d in ipairs(R.SETTINGS) do s[d.key] = d.value end
	return s
end
-- The settings a match really uses. Without bombs, nothing can break bricks and guns are the only weapon.
function R.inEffect(s)
	local out = {}
	for k, v in pairs(s) do out[k] = v end
	if s.bombs == 0 then out.boxes, out.lobs, out.turrets = 0, 0, 1 end
	return out
end
R.ROBOTS = { "Sprocket", "Fizzle", "Cinder", "Rivet", "Tinder", "Gasket", "Sparky", "Clunk" }

-- What a bomb's picture makes of its fuse: whether it flashes, and how many of its 8 bars are lit.
function R.fuseLook(fuse, full)
	local left, lit = fuse / full, 0
	while lit < 8 and lit < left * 8 do lit += 1 end
	return sin((fuse * fuse * -6 + fuse * 2) * 4) > 0.2 or fuse < 0.2, lit
end

local function clamp(v, a, b) return v < a and a or (v > b and b or v) end
local function sign(v) return v > 0 and 1 or (v < 0 and -1 or 0) end
R.clamp, R.sign = clamp, sign
local function hypot(x, y) return sqrt(x * x + y * y) end
R.hypot = hypot

-- Everything that depends on the size of the map.
function R.makeGrid(W, H)
	local N <const> = W * H
	local W1 <const> = W - 1
	local LAST_ROW <const> = W * (H - 1)
	local g = { W = W, H = H, N = N }
	local function cellOf(x, y) return floor(y) * W + floor(x) end
	local function center(c) return c % W + 0.5, c // W + 0.5 end
	g.cellOf, g.center = cellOf, center

	-- Up to four squares beside c, into `out`, and how many.
	local function neighbors(c, out)
		local x, n = c % W, 0
		if x > 0 then n += 1; out[n] = c - 1 end
		if x < W1 then n += 1; out[n] = c + 1 end
		if c >= W then n += 1; out[n] = c - W end
		if c < LAST_ROW then n += 1; out[n] = c + W end
		return n
	end
	g.neighbors = neighbors

	-- Reusable flat dense arrays for zero-allocation floods & blasts (1-indexed by c + 1).
	local fVis, fDist, fQueue = {}, {}, {}
	local bSeen, bBoxes = {}, {}
	for i = 1, N do fVis[i], fDist[i], fQueue[i], bSeen[i] = 0, 0, 0, 0 end
	local fStamp, bStamp = 0, 0

	-- Zero-allocation floor flood. Returns (vis, dist, queue, count, stamp) where vis/dist are indexed by c + 1.
	function g.floodFloorFast(map, start, limit)
		limit = limit or huge
		fStamp += 1
		local st = fStamp
		fVis[start + 1] = st
		fDist[start + 1] = 0
		fQueue[1] = start
		local head, tail = 1, 1
		while head <= tail do
			local c = fQueue[head]
			head += 1
			local d = fDist[c + 1]
			if d < limit then
				local nd = d + 1
				local x = c % W
				if x > 0 then
					local n = c - 1
					if fVis[n + 1] ~= st and map[n] == FLOOR then
						fVis[n + 1] = st; fDist[n + 1] = nd; tail += 1; fQueue[tail] = n
					end
				end
				if x < W1 then
					local n = c + 1
					if fVis[n + 1] ~= st and map[n] == FLOOR then
						fVis[n + 1] = st; fDist[n + 1] = nd; tail += 1; fQueue[tail] = n
					end
				end
				if c >= W then
					local n = c - W
					if fVis[n + 1] ~= st and map[n] == FLOOR then
						fVis[n + 1] = st; fDist[n + 1] = nd; tail += 1; fQueue[tail] = n
					end
				end
				if c < LAST_ROW then
					local n = c + W
					if fVis[n + 1] ~= st and map[n] == FLOOR then
						fVis[n + 1] = st; fDist[n + 1] = nd; tail += 1; fQueue[tail] = n
					end
				end
			end
		end
		return fVis, fDist, fQueue, tail, st
	end

	-- Zero-allocation blast: returns (cellsQueue, nCells, boxesBuf, nBoxes). Valid until the next blastFast/floodFloorFast call.
	function g.blastFast(map, cell, range)
		local _, dist, queue, tail = g.floodFloorFast(map, cell, range)
		bStamp += 1
		local bst = bStamp
		local nb = 0
		for i = 1, tail do
			local c = queue[i]
			if dist[c + 1] < DIG then
				local x = c % W
				if x > 0 then
					local n = c - 1
					if map[n] == BOX and bSeen[n + 1] ~= bst then bSeen[n + 1] = bst; nb += 1; bBoxes[nb] = n end
				end
				if x < W1 then
					local n = c + 1
					if map[n] == BOX and bSeen[n + 1] ~= bst then bSeen[n + 1] = bst; nb += 1; bBoxes[nb] = n end
				end
				if c >= W then
					local n = c - W
					if map[n] == BOX and bSeen[n + 1] ~= bst then bSeen[n + 1] = bst; nb += 1; bBoxes[nb] = n end
				end
				if c < LAST_ROW then
					local n = c + W
					if map[n] == BOX and bSeen[n + 1] ~= bst then bSeen[n + 1] = bst; nb += 1; bBoxes[nb] = n end
				end
			end
		end
		return queue, tail, bBoxes, nb
	end

	-- Compatibility wrappers that return fresh tables when callers need to keep them (e.g. flame cells on detonation).
	function g.floodFloor(map, start, limit)
		local _, fdist, queue, tail = g.floodFloorFast(map, start, limit)
		local dist, order = {}, {}
		for i = 1, tail do
			local c = queue[i]
			order[i] = c
			dist[c] = fdist[c + 1]
		end
		return dist, order
	end

	function g.blast(map, cell, range)
		local queue, tail, boxesBuf, nb = g.blastFast(map, cell, range)
		local cells, boxes = {}, {}
		for i = 1, tail do cells[i] = queue[i] end
		for i = 1, nb do boxes[i] = boxesBuf[i] end
		return cells, boxes
	end

	function g.overlaps(px, py, c, half)
		half = half or HALF
		local qx, qy = c % W + 0.5, c // W + 0.5
		local lim = 0.5 + half - EPS
		return abs(px - qx) < lim and abs(py - qy) < lim
	end

	-- What stops a tank: the edge, walls, and bombs it isn't standing on (O(1) via bombAt[c + 1]!).
	local function tankSolid(map, bombAt, id, x, y)
		if x < 0 or y < 0 or x >= W or y >= H then return true end
		local c = floor(y) * W + floor(x)
		if map[c] ~= FLOOR then return true end
		local bm = bombAt[c + 1]
		if bm and (not bm.hasPass or not bm.pass[id]) then return true end
		return false
	end
	-- Fast inlined AABB check: O(1) per unique cell via bombAt (zero loops over bombs!).
	local function blocked(map, bombAt, id, x, y)
		local x0, x1 = x - HALF, x + HALF
		local y0, y1 = y - HALF, y + HALF
		if x0 < 0 or y0 < 0 or x1 >= W or y1 >= H then return true end
		local cx0, cx1 = floor(x0), floor(x1)
		local cy0, cy1 = floor(y0), floor(y1)
		local r0 = cy0 * W
		local c00 = r0 + cx0
		if map[c00] ~= FLOOR then return true end
		local bm = bombAt[c00 + 1]
		if bm and (not bm.hasPass or not bm.pass[id]) then return true end
		if cx1 ~= cx0 then
			local c01 = r0 + cx1
			if map[c01] ~= FLOOR then return true end
			bm = bombAt[c01 + 1]
			if bm and (not bm.hasPass or not bm.pass[id]) then return true end
		end
		if cy1 ~= cy0 then
			local r1 = cy1 * W
			local c10 = r1 + cx0
			if map[c10] ~= FLOOR then return true end
			bm = bombAt[c10 + 1]
			if bm and (not bm.hasPass or not bm.pass[id]) then return true end
			if cx1 ~= cx0 then
				local c11 = r1 + cx1
				if map[c11] ~= FLOOR then return true end
				bm = bombAt[c11 + 1]
				if bm and (not bm.hasPass or not bm.pass[id]) then return true end
			end
		end
		return false
	end
	local function slide(from, step)
		local gap = floor(from) + 0.5 - from
		if gap > 0 then return from + (gap < step and gap or step)
		elseif gap < 0 then return from - (-gap < step and -gap or step)
		else return from end
	end
	-- A blocked move goes as far as it can, so tanks stop flush against what is in the way.
	local function upTo(from, to)
		local edge = to > from and floor(to + HALF) - HALF - EPS or floor(to - HALF) + 1 + HALF + EPS
		if to > from then return edge > from and edge or from end
		return edge < from and edge or from
	end

	-- Moves a tank or anything shaped like one: b has x, y, angle and go. `bombAt` is cell+1 -> bomb map.
	function g.moveTank(b, dx, dy, id, map, bombAt, speed)
		if dx ~= 0 or dy ~= 0 then
			-- Fast path: avoid atan/cos when steering in the exact same direction as last tick.
			if dx ~= b._dx or dy ~= b._dy or b.angle ~= b._ang then
				local angle = atan(dy, dx)
				if cos(angle - b.angle) < -0.5 then b.go = 0 end
				b.angle = angle
				b._dx, b._dy, b._ang = dx, dy, angle
			end
			local ng = b.go + TICK / R.SPEED_UP
			b.go = ng < 1 and ng or 1
		else
			-- With nothing held it rolls on the way it faces for a moment.
			local ng = b.go - TICK / R.SLOW_DOWN
			if ng <= 0 then b.go = 0; return end
			b.go = ng
			if b.angle == b._ang and b._dx then
				dx, dy = b._dx, b._dy
			else
				dx, dy = floor(cos(b.angle) + 0.5), floor(sin(b.angle) + 0.5)
			end
		end
		local baseStep = speed * b.go * TICK
		-- Fast path for cardinal movement: O(1) leading-edge check via bombAt!
		if dy == 0 then
			local nx = b.x + dx * baseStep
			local lx = dx > 0 and (nx + HALF) or (nx - HALF)
			local hit = lx < 0 or lx >= W
			if not hit then
				local lcx = floor(lx)
				local cy0, cy1 = floor(b.y - HALF), floor(b.y + HALF)
				local c0 = cy0 * W + lcx
				if map[c0] ~= FLOOR then
					hit = true
				else
					local bm = bombAt[c0 + 1]
					if bm and (not bm.hasPass or not bm.pass[id]) then
						hit = true
					elseif cy1 ~= cy0 then
						local c1 = cy1 * W + lcx
						if map[c1] ~= FLOOR then
							hit = true
						else
							bm = bombAt[c1 + 1]
							if bm and (not bm.hasPass or not bm.pass[id]) then hit = true end
						end
					end
				end
			end
			if not hit then b.x = nx
			elseif not tankSolid(map, bombAt, id, b.x + dx, b.y) and not blocked(map, bombAt, id, b.x, slide(b.y, baseStep)) then b.y = slide(b.y, baseStep)
			elseif not blocked(map, bombAt, id, upTo(b.x, nx), b.y) then b.x = upTo(b.x, nx) end
			return
		elseif dx == 0 then
			local ny = b.y + dy * baseStep
			local ly = dy > 0 and (ny + HALF) or (ny - HALF)
			local hit = ly < 0 or ly >= H
			if not hit then
				local lcy = floor(ly) * W
				local cx0, cx1 = floor(b.x - HALF), floor(b.x + HALF)
				local c0 = lcy + cx0
				if map[c0] ~= FLOOR then
					hit = true
				else
					local bm = bombAt[c0 + 1]
					if bm and (not bm.hasPass or not bm.pass[id]) then
						hit = true
					elseif cx1 ~= cx0 then
						local c1 = lcy + cx1
						if map[c1] ~= FLOOR then
							hit = true
						else
							bm = bombAt[c1 + 1]
							if bm and (not bm.hasPass or not bm.pass[id]) then hit = true end
						end
					end
				end
			end
			if not hit then b.y = ny
			elseif not tankSolid(map, bombAt, id, b.x, b.y + dy) and not blocked(map, bombAt, id, slide(b.x, baseStep), b.y) then b.x = slide(b.x, baseStep)
			elseif not blocked(map, bombAt, id, b.x, upTo(b.y, ny)) then b.y = upTo(b.y, ny) end
			return
		end
		local step = baseStep * INV_SQRT2
		if blocked(map, bombAt, id, b.x + dx * step, b.y) ~= blocked(map, bombAt, id, b.x, b.y + dy * step) then
			step = baseStep
		end
		local nx = b.x + dx * step
		if not blocked(map, bombAt, id, nx, b.y) then b.x = nx
		elseif not blocked(map, bombAt, id, upTo(b.x, nx), b.y) then b.x = upTo(b.x, nx) end
		local ny = b.y + dy * step
		if not blocked(map, bombAt, id, b.x, ny) then b.y = ny
		elseif not blocked(map, bombAt, id, b.x, upTo(b.y, ny)) then b.y = upTo(b.y, ny) end
	end

	-- Moves a shot, bouncing it off walls. Returns how many it hit; below 0 bounces left it is spent.
	function g.moveShot(s, dt, map)
		-- One axis at a time, so a shot can't slip diagonally between two walls.
		local hits = 0
		local vx, vy = s.vx, s.vy
		local nx = s.x + vx * dt
		local ex = vx > 0 and SHOT_RADIUS or (vx < 0 and -SHOT_RADIUS or 0)
		local tx = nx + ex
		local sy = s.y
		if tx < 0 or sy < 0 or tx >= W or sy >= H or map[floor(sy) * W + floor(tx)] ~= FLOOR then
			s.x = 2 * (floor(tx) + (ex < 0 and 1 or 0) - ex) - nx
			s.vx = -vx
			hits += 1
		else
			s.x = nx
		end
		local ny = sy + vy * dt
		local ey = vy > 0 and SHOT_RADIUS or (vy < 0 and -SHOT_RADIUS or 0)
		local ty = ny + ey
		local sx = s.x
		if sx < 0 or ty < 0 or sx >= W or ty >= H or map[floor(ty) * W + floor(sx)] ~= FLOOR then
			s.y = 2 * (floor(ty) + (ey < 0 and 1 or 0) - ey) - ny
			s.vy = -vy
			hits += 1
		else
			s.y = ny
		end
		s.bounces -= hits
		return hits
	end

	-- A new shot at the end of the barrel. It flies there from the middle of the tank, so it can't go through a wall.
	function g.fire(x, y, aim, map)
		local s = { x = x, y = y, vx = cos(aim) * R.SHOT_SPEED, vy = sin(aim) * R.SHOT_SPEED, bounces = R.SHOT_BOUNCES }
		local left = R.BARREL / R.SHOT_SPEED
		while left > EPS do g.moveShot(s, left < SHOT_STEP and left or SHOT_STEP, map); left -= SHOT_STEP end
		return s
	end

	function g.inward(x, y)
		if x <= -R.RIM then return 1, 0 end
		if x >= W + R.RIM then return -1, 0 end
		return 0, y <= -R.RIM and 1 or -1
	end
	function g.moveGhost(b, dx, dy)
		local step = R.GHOST_SPEED * TICK
		local x0, x1, y0, y1 = -R.RIM, W + R.RIM, -R.RIM, H + R.RIM
		local side, flat = b.x == x0 or b.x == x1, b.y == y0 or b.y == y1
		local nx = flat and clamp(b.x + dx * step, x0, x1) or b.x
		if nx ~= b.x then b.x = nx
		elseif side then b.y = clamp(b.y + dy * step, y0, y1) end
		local ax, ay = g.inward(b.x, b.y)
		b.angle = atan(ay, ax)
	end
	function g.toRim(b)
		local d1, d2, d3, d4 = b.x, W - b.x, b.y, H - b.y
		local k, best = 1, d1
		if d2 < best then k, best = 2, d2 end
		if d3 < best then k, best = 3, d3 end
		if d4 < best then k = 4 end
		if k == 1 then b.x = -R.RIM elseif k == 2 then b.x = W + R.RIM elseif k == 3 then b.y = -R.RIM else b.y = H + R.RIM end
		g.moveGhost(b, 0, 0)
	end
	-- Where a lob lands: the open square in the ghost's line nearest the charged distance, or -1.
	function g.lobTarget(px, py, charge, map)
		local dx, dy = g.inward(px, py)
		local len = dx ~= 0 and W or H
		local want = charge / R.LOB_CHARGE * (len - 1)
		local best, bestD = -1, huge
		for i = 0, len - 1 do
			local x = dx ~= 0 and (dx > 0 and i or W - 1 - i) or clamp(floor(px), 0, W1)
			local y = dy ~= 0 and (dy > 0 and i or H - 1 - i) or clamp(floor(py), 0, H - 1)
			local c = y * W + x
			if map[c] == FLOOR then
				local d = abs(i - want)
				if d < bestD then best, bestD = c, d end
			end
		end
		return best
	end
	return g
end

-- A new map with `count` starts, each in its own sealed pocket. Returns the grid, the map and the starts.
function R.generate(count, set)
	local W, H = R.SIZES[set.size + 1][1], R.SIZES[set.size + 1][2]
	local random = math.random
	local tries = 0
	while true do
		tries += 1
		-- Crowded settings can be impossible to fit, so make room rather than retry forever.
		if tries % 100 == 0 then W += 2; H += 2 end
		local grid = R.makeGrid(W, H)
		local N = W * H
		local W1, LAST_ROW = W - 1, W * (H - 1)
		local map, pocket = {}, {}
		for c = 0, N - 1 do map[c] = BOX; pocket[c] = 0 end
		local bricks = N
		-- A square can be carved only if it touches no other pocket, so pockets always start sealed.
		local function free(c, id)
			if map[c] ~= BOX then return false end
			local x = c % W
			if x > 0 then local p = pocket[c - 1]; if p ~= 0 and p ~= id then return false end end
			if x < W1 then local p = pocket[c + 1]; if p ~= 0 and p ~= id then return false end end
			if c >= W then local p = pocket[c - W]; if p ~= 0 and p ~= id then return false end end
			if c < LAST_ROW then local p = pocket[c + W]; if p ~= 0 and p ~= id then return false end end
			return true
		end
		local ahead, cells = {}, {}
		local function carve(start, size, id)
			local nc, c = 0, start
			while nc < size do
				map[c] = FLOOR; pocket[c] = id; nc += 1; cells[nc] = c; bricks -= 1
				local n = 0
				local x = c % W
				if x > 0 and free(c - 1, id) then n += 1; ahead[n] = c - 1 end
				if x < W1 and free(c + 1, id) then n += 1; ahead[n] = c + 1 end
				if c >= W and free(c - W, id) then n += 1; ahead[n] = c - W end
				if c < LAST_ROW and free(c + W, id) then n += 1; ahead[n] = c + W end
				if n == 0 then
					for i = 1, nc do
						local q = cells[i]
						local qx = q % W
						if qx > 0 and free(q - 1, id) then n += 1; ahead[n] = q - 1 end
						if qx < W1 and free(q + 1, id) then n += 1; ahead[n] = q + 1 end
						if q >= W and free(q - W, id) then n += 1; ahead[n] = q - W end
						if q < LAST_ROW and free(q + W, id) then n += 1; ahead[n] = q + W end
					end
				end
				if n == 0 then break end
				c = ahead[random(n)]
			end
		end

		local spawns, ok = {}, true
		for i = 1, count do
			-- Best of several random spots keeps starts spread out without being predictable.
			local best, bestD = -1, -1
			for _ = 1, 40 do
				local c = random(0, N - 1)
				if free(c, i) then
					local px, py = c % W + 0.5, c // W + 0.5
					local d = huge
					for j = 1, #spawns do
						local s = spawns[j]
						local dx, dy = px - (s % W + 0.5), py - (s // W + 0.5)
						local dd = dx * dx + dy * dy
						if dd < d then d = dd end
					end
					if d > bestD then best, bestD = c, d end
				end
			end
			if best < 0 then ok = false; break end
			carve(best, set.blast + 4 + random(0, 2), i)
			spawns[#spawns + 1] = best
		end
		-- Every start needs somewhere safe to run from a bomb dropped where you stand.
		if ok then
			for j = 1, #spawns do
				local _, dist, queue, tail = grid.floodFloorFast(map, spawns[j])
				if dist[queue[tail] + 1] <= set.blast then ok = false; break end
			end
		end
		if ok then
			-- Steel blocks go in one at a time and never cut off part of the map.
			-- Fast O(1) 3x3 local connectivity check avoids BFS ~85-90% of the time; fallback BFS stops as soon as all neighbors reconnect.
			local steel, fixed = floor(N * set.steel + 0.5), 0
			local cVis, cQueue = {}, {}
			for i = 1, N do cVis[i], cQueue[i] = 0, 0 end
			local cStamp = 0
			local orth = { 0, 0, 0, 0 }
			local function staysConnected(c)
				local x = c % W
				local hasL, hasR = x > 0, x < W1
				local hasU, hasD = c >= W, c < LAST_ROW
				local oU = hasU and map[c - W] ~= FIXED
				local oR = hasR and map[c + 1] ~= FIXED
				local oD = hasD and map[c + W] ~= FIXED
				local oL = hasL and map[c - 1] ~= FIXED
				local deg = (oU and 1 or 0) + (oR and 1 or 0) + (oD and 1 or 0) + (oL and 1 or 0)
				if deg <= 1 then return true end
				local oUR = hasU and hasR and map[c - W + 1] ~= FIXED
				local oDR = hasD and hasR and map[c + W + 1] ~= FIXED
				local oDL = hasD and hasL and map[c + W - 1] ~= FIXED
				local oUL = hasU and hasL and map[c - W - 1] ~= FIXED
				if deg == 2 then
					if (oU and oR and oUR) or (oR and oD and oDR) or (oD and oL and oDL) or (oL and oU and oUL) then return true end
				elseif deg == 3 then
					if (not oL and oUR and oDR) or (not oU and oDR and oDL) or (not oR and oDL and oUL) or (not oD and oUL and oUR) then return true end
				else -- deg == 4
					local corners = (oUR and 1 or 0) + (oDR and 1 or 0) + (oDL and 1 or 0) + (oUL and 1 or 0)
					if corners >= 3 then return true end
				end
				-- Fallback: BFS from one open orthogonal neighbor until all others are reached.
				local k = 0
				if oU then k += 1; orth[k] = c - W end
				if oR then k += 1; orth[k] = c + 1 end
				if oD then k += 1; orth[k] = c + W end
				if oL then k += 1; orth[k] = c - 1 end
				cStamp += 1
				local st = cStamp
				local start = orth[1]
				cVis[start + 1] = st
				cQueue[1] = start
				local head, tail = 1, 1
				local target1, target2, target3 = orth[2], deg >= 3 and orth[3] or -1, deg == 4 and orth[4] or -1
				local rem = deg - 1
				while head <= tail do
					local q = cQueue[head]
					head += 1
					local qx = q % W
					if qx > 0 then
						local n = q - 1
						if cVis[n + 1] ~= st and map[n] ~= FIXED then
							cVis[n + 1] = st
							if n == target1 or n == target2 or n == target3 then
								rem -= 1
								if rem == 0 then return true end
							end
							tail += 1; cQueue[tail] = n
						end
					end
					if qx < W1 then
						local n = q + 1
						if cVis[n + 1] ~= st and map[n] ~= FIXED then
							cVis[n + 1] = st
							if n == target1 or n == target2 or n == target3 then
								rem -= 1
								if rem == 0 then return true end
							end
							tail += 1; cQueue[tail] = n
						end
					end
					if q >= W then
						local n = q - W
						if cVis[n + 1] ~= st and map[n] ~= FIXED then
							cVis[n + 1] = st
							if n == target1 or n == target2 or n == target3 then
								rem -= 1
								if rem == 0 then return true end
							end
							tail += 1; cQueue[tail] = n
						end
					end
					if q < LAST_ROW then
						local n = q + W
						if cVis[n + 1] ~= st and map[n] ~= FIXED then
							cVis[n + 1] = st
							if n == target1 or n == target2 or n == target3 then
								rem -= 1
								if rem == 0 then return true end
							end
							tail += 1; cQueue[tail] = n
						end
					end
				end
				return false
			end
			for _ = 1, N do
				if fixed >= steel then break end
				local c = random(0, N - 1)
				if map[c] == BOX then
					map[c] = FIXED
					if not staysConnected(c) then map[c] = BOX
					else fixed += 1; bricks -= 1 end
				end
			end
			-- Steel never splits the map, so with the bricks gone everyone can still reach everyone.
			if set.boxes == 0 then
				for c = 0, N - 1 do if map[c] == BOX then map[c] = FLOOR end end
				return grid, map, spawns
			end
			-- Clearings share one id, so they may join each other but never open a starting pocket.
			local target = N * set.boxes
			for _ = 1, 2000 do
				local left = bricks - target
				if left <= 0 then break end
				local c = random(0, N - 1)
				if free(c, 100) then carve(c, min(ceil(left), 2 + random(0, 4)), 100) end
			end
			return grid, map, spawns
		end
	end
end
