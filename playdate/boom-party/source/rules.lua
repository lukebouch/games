-- Boom Party's rules, from web/games/boom-party/rules.ts, for a match the Playdate runs itself. Squares are numbered from 0, row by
-- row, as there. The Playdate's numbers are 32-bit, so what is a hair's breadth there (1e-9) is EPS here.

Rules = {}
local R <const> = Rules

R.TICK = 1 / 60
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

local TICK <const>, FLOOR <const>, BOX <const>, FIXED <const> = R.TICK, R.FLOOR, R.BOX, R.FIXED
local HALF <const> = R.HALF
local floor, abs, min, max, sqrt <const> = math.floor, math.abs, math.min, math.max, math.sqrt
local atan, cos, sin <const> = math.atan, math.cos, math.sin

R.SIZES = { { 19, 15 }, { 25, 19 }, { 31, 23 }, { 37, 29 } }
-- What can be changed before a match, in the order the settings screen lists them. Robots is how many play against you.
R.SETTINGS = {
	{ key = "robots", label = "Robots", value = 3, options = { { 0, "None, practice" }, { 1, "1" }, { 2, "2" }, { 3, "3" }, { 5, "5" }, { 7, "7" } } },
	{ key = "skill", label = "Robots are", value = 1, options = { { 0, "Easy" }, { 1, "Normal" }, { 2, "Hard" } } },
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
	local g = { W = W, H = H }
	local function cellOf(x, y) return floor(y) * W + floor(x) end
	local function center(c) return c % W + 0.5, c // W + 0.5 end
	g.cellOf, g.center = cellOf, center

	-- Up to four squares beside c, into `out`, and how many.
	local function neighbors(c, out)
		local x, n = c % W, 0
		if x > 0 then n += 1; out[n] = c - 1 end
		if x < W - 1 then n += 1; out[n] = c + 1 end
		if c >= W then n += 1; out[n] = c - W end
		if c < W * (H - 1) then n += 1; out[n] = c + W end
		return n
	end
	g.neighbors = neighbors

	-- Distances from a square, stepping only through squares `open` allows. Returns the distances by square, and the squares in
	-- the order they were reached.
	function g.flood(start, open, limit)
		limit = limit or math.huge
		local dist, order, nb = { [start] = 0 }, { start }, {}
		local i = 1
		while i <= #order do
			local c = order[i]
			local d = dist[c]
			if d < limit then
				for k = 1, neighbors(c, nb) do
					local n = nb[k]
					if dist[n] == nil and open(n) then dist[n] = d + 1; order[#order + 1] = n end
				end
			end
			i += 1
		end
		return dist, order
	end

	-- The same through open floor only, which is most of what is flooded, without a function call a square.
	function g.floodFloor(map, start, limit)
		limit = limit or math.huge
		local dist, order, nb = { [start] = 0 }, { start }, {}
		local i = 1
		while i <= #order do
			local c = order[i]
			local d = dist[c]
			if d < limit then
				for k = 1, neighbors(c, nb) do
					local n = nb[k]
					if dist[n] == nil and map[n] == FLOOR then dist[n] = d + 1; order[#order + 1] = n end
				end
			end
			i += 1
		end
		return dist, order
	end

	-- Blasts pour through open floor for `range` steps and break the bricks they touch. Returns the squares and the bricks.
	function g.blast(map, cell, range)
		local dist, cells = g.floodFloor(map, cell, range)
		local boxes, seen, nb = {}, {}, {}
		for _, c in ipairs(cells) do
			if dist[c] < R.DIG then
				for k = 1, neighbors(c, nb) do
					local n = nb[k]
					if map[n] == BOX and not seen[n] then seen[n] = true; boxes[#boxes + 1] = n end
				end
			end
		end
		return cells, boxes
	end

	function g.overlaps(px, py, c, half)
		half = half or HALF
		local qx, qy = center(c)
		return abs(px - qx) < 0.5 + half - EPS and abs(py - qy) < 0.5 + half - EPS
	end

	-- What stops a tank: the edge, walls, and bombs it isn't standing on.
	local function tankSolid(map, bombs, id, x, y)
		if x < 0 or y < 0 or x >= W or y >= H then return true end
		local c = floor(y) * W + floor(x)
		if map[c] ~= FLOOR then return true end
		for k = 1, #bombs do
			local m = bombs[k]
			if m.cell == c and not m.pass[id] then return true end
		end
		return false
	end
	local function blocked(map, bombs, id, x, y)
		return tankSolid(map, bombs, id, x - HALF, y - HALF) or tankSolid(map, bombs, id, x + HALF, y - HALF)
			or tankSolid(map, bombs, id, x - HALF, y + HALF) or tankSolid(map, bombs, id, x + HALF, y + HALF)
	end
	local function slide(from, step)
		local gap = floor(from) + 0.5 - from
		return from + sign(gap) * min(abs(gap), step)
	end
	-- A blocked move goes as far as it can, so tanks stop flush against what is in the way.
	local function upTo(from, to)
		local edge = to > from and floor(to + HALF) - HALF - EPS or floor(to - HALF) + 1 + HALF + EPS
		if to > from then return edge > from and edge or from end
		return edge < from and edge or from
	end

	-- Moves a tank or anything shaped like one: b has x, y, angle and go. `bombs` stop it unless it is in their `pass`.
	function g.moveTank(b, dx, dy, id, map, bombs, speed)
		if dx ~= 0 or dy ~= 0 then
			-- Turning keeps its speed, but going back the way it came starts from a standstill.
			local angle = atan(dy, dx)
			if cos(angle - b.angle) < -0.5 then b.go = 0 end
			b.go = min(1, b.go + TICK / R.SPEED_UP); b.angle = angle
		else
			-- With nothing held it rolls on the way it faces for a moment.
			b.go = max(0, b.go - TICK / R.SLOW_DOWN)
			if b.go == 0 then return end
			dx, dy = floor(cos(b.angle) + 0.5), floor(sin(b.angle) + 0.5)
		end
		speed = speed * b.go
		local step = speed * TICK / hypot(dx, dy)
		-- Sliding along a wall goes at full speed, not the share of it a free diagonal gets.
		if dx ~= 0 and dy ~= 0 and blocked(map, bombs, id, b.x + dx * step, b.y) ~= blocked(map, bombs, id, b.x, b.y + dy * step) then step = speed * TICK end
		-- Driving into a corner eases you toward the lane so gaps are easy to enter.
		if dx ~= 0 then
			local nx = b.x + dx * step
			if not blocked(map, bombs, id, nx, b.y) then b.x = nx
			elseif dy == 0 and not tankSolid(map, bombs, id, b.x + dx, b.y) and not blocked(map, bombs, id, b.x, slide(b.y, step)) then b.y = slide(b.y, step)
			elseif not blocked(map, bombs, id, upTo(b.x, nx), b.y) then b.x = upTo(b.x, nx) end
		end
		if dy ~= 0 then
			local ny = b.y + dy * step
			if not blocked(map, bombs, id, b.x, ny) then b.y = ny
			elseif dx == 0 and not tankSolid(map, bombs, id, b.x, b.y + dy) and not blocked(map, bombs, id, slide(b.x, step), b.y) then b.x = slide(b.x, step)
			elseif not blocked(map, bombs, id, b.x, upTo(b.y, ny)) then b.y = upTo(b.y, ny) end
		end
	end

	-- Moves a shot, bouncing it off walls. Returns how many it hit; below 0 bounces left it is spent.
	local function wall(map, x, y) return x < 0 or y < 0 or x >= W or y >= H or map[floor(y) * W + floor(x)] ~= FLOOR end
	function g.moveShot(s, dt, map)
		-- One axis at a time, so a shot can't slip diagonally between two walls.
		local hits = 0
		local nx, ex = s.x + s.vx * dt, sign(s.vx) * R.SHOT_RADIUS
		if wall(map, nx + ex, s.y) then
			s.x = 2 * (floor(nx + ex) + (ex < 0 and 1 or 0) - ex) - nx; s.vx = -s.vx; hits += 1
		else s.x = nx end
		local ny, ey = s.y + s.vy * dt, sign(s.vy) * R.SHOT_RADIUS
		if wall(map, s.x, ny + ey) then
			s.y = 2 * (floor(ny + ey) + (ey < 0 and 1 or 0) - ey) - ny; s.vy = -s.vy; hits += 1
		else s.y = ny end
		s.bounces -= hits
		return hits
	end
	-- A new shot at the end of the barrel. It flies there from the middle of the tank, so it can't go through a wall.
	function g.fire(x, y, aim, map)
		local s = { x = x, y = y, vx = cos(aim) * R.SHOT_SPEED, vy = sin(aim) * R.SHOT_SPEED, bounces = R.SHOT_BOUNCES }
		local left = R.BARREL / R.SHOT_SPEED
		while left > EPS do g.moveShot(s, min(left, TICK), map); left -= TICK end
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
		local d = { b.x, W - b.x, b.y, H - b.y }
		local k = 1
		for i = 2, 4 do if d[i] < d[k] then k = i end end
		if k == 1 then b.x = -R.RIM elseif k == 2 then b.x = W + R.RIM elseif k == 3 then b.y = -R.RIM else b.y = H + R.RIM end
		g.moveGhost(b, 0, 0)
	end
	-- Where a lob lands: the open square in the ghost's line nearest the charged distance, or -1.
	function g.lobTarget(px, py, charge, map)
		local dx, dy = g.inward(px, py)
		local len = dx ~= 0 and W or H
		local want = charge / R.LOB_CHARGE * (len - 1)
		local best, bestD = -1, math.huge
		for i = 0, len - 1 do
			local x = dx ~= 0 and (dx > 0 and i or W - 1 - i) or clamp(floor(px), 0, W - 1)
			local y = dy ~= 0 and (dy > 0 and i or H - 1 - i) or clamp(floor(py), 0, H - 1)
			local c = y * W + x
			if map[c] == FLOOR and abs(i - want) < bestD then best, bestD = c, abs(i - want) end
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
		local N, neighbors, center = W * H, grid.neighbors, grid.center
		local map, pocket = {}, {}
		for c = 0, N - 1 do map[c] = BOX; pocket[c] = 0 end
		local bricks = N
		local nb = {}
		-- A square can be carved only if it touches no other pocket, so pockets always start sealed.
		local function free(c, id)
			if map[c] ~= BOX then return false end
			for k = 1, neighbors(c, nb) do
				local p = pocket[nb[k]]
				if p ~= 0 and p ~= id then return false end
			end
			return true
		end
		local function carve(start, size, id)
			local cells, c, ahead = {}, start, {}
			local nb2 = {}
			while #cells < size do
				map[c] = FLOOR; pocket[c] = id; cells[#cells + 1] = c; bricks -= 1
				local n = 0
				for k = 1, neighbors(c, nb2) do if free(nb2[k], id) then n += 1; ahead[n] = nb2[k] end end
				if n == 0 then
					for _, q in ipairs(cells) do
						for k = 1, neighbors(q, nb2) do if free(nb2[k], id) then n += 1; ahead[n] = nb2[k] end end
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
					local px, py = center(c)
					local d = 99
					for _, s in ipairs(spawns) do
						local qx, qy = center(s)
						d = min(d, hypot(px - qx, py - qy))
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
			for _, s in ipairs(spawns) do
				local dist, order = grid.floodFloor(map, s)
				if dist[order[#order]] <= set.blast then ok = false; break end
			end
		end
		if ok then
			-- Steel blocks go in one at a time and never cut off part of the map.
			local steel, fixed, notFixed = floor(N * set.steel + 0.5), 0, N
			local function unfixed(n) return map[n] ~= FIXED end
			for _ = 1, N do
				if fixed >= steel then break end
				local c = random(0, N - 1)
				if map[c] == BOX then
					map[c] = FIXED
					local _, reached = grid.flood(spawns[1], unfixed)
					if #reached < notFixed - 1 then map[c] = BOX
					else fixed += 1; notFixed -= 1; bricks -= 1 end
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
				if free(c, 100) then carve(c, min(math.ceil(left), 2 + random(0, 4)), 100) end
			end
			return grid, map, spawns
		end
	end
end
