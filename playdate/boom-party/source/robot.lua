-- Robots, from web/games/boom-party/robot.ts. They press the same buttons you do, through the same rules, and see nothing you
-- couldn't. Times are in seconds and angles in radians.

local R <const> = Rules
local TICK <const>, FLOOR <const>, BOX <const> = R.TICK, R.FLOOR, R.BOX
local min, max, abs, floor, huge, random <const> = math.min, math.max, math.abs, math.floor, math.huge, math.random
local sin, cos, atan, pi <const> = math.sin, math.cos, math.atan, math.pi
local hypot, sign <const> = R.hypot, R.sign

-- By skill. `notice` is how long a shot has to be on before they take it, and `rest` about how long until the next.
local SKILLS <const> = {
	{ react = 0.3, pause = 2.5, slip = 0.35, turn = 4, notice = 0.9, rest = 5, angles = 0, dodge = false, lob = 0.2 },
	{ react = 0.15, pause = 1, slip = 0.2, turn = 7, notice = 0.5, rest = 2.5, angles = 12, dodge = true, lob = 0.08 },
	{ react = 0.06, pause = 0.3, slip = 0.05, turn = 14, notice = 0.2, rest = 0.6, angles = 32, dodge = true, lob = 0.02 },
}
local MARGIN <const> = 0.12 -- the room left either side of a blast
local BRICK <const> = 5 -- a brick in the way is worth this many squares of driving
local TRIES <const> = 6 -- places considered for a bomb each time
local SIGHT <const> = 45 -- ticks ahead a shot is worked out
local ANGLES <const> = 8 -- the most bank shots tried each time it looks

local IDLE <const> = { dx = 0, dy = 0, a = false, f = false }
local function turn(from, to) return atan(sin(to - from), cos(to - from)) end

Crew = {}
Crew.__index = Crew

function Crew.new(m)
	return setmetatable({ m = m, skill = SKILLS[m.settings.skill + 1] or SKILLS[2], brains = {}, nb = {}, thought = -1 }, Crew)
end

-- What a robot holds this tick.
function Crew:control(p)
	local m, skill = self.m, self.skill
	local b = self.brains[p.id]
	if not b then
		b = { wait = random() * skill.react, path = {}, pause = 0.5 + random(), a = false, shot = nil, slip = 0, aim = p.aim, seen = 0, rest = 0, spot = -1, lob = 0, life = p.life }
		self.brains[p.id] = b
	end
	if b.life ~= p.life then b.life, b.wait, b.path, b.shot, b.seen, b.spot = p.life, 0, {}, nil, 0, -1 end
	if p.life == "ghost" then return self:haunt(p, b) end
	if p.life ~= "alive" then return IDLE end
	b.pause -= TICK; b.rest -= TICK; b.wait -= TICK; b.a = false
	-- One robot thinks a frame at most, so a crowd of them can't stall the Playdate. The rest think on the next.
	if b.wait <= 0 and self.thought ~= m.frame then
		self.thought = m.frame
		b.wait = skill.react * (0.8 + random() * 0.4)
		self:think(p, b)
	end
	local f = self:point(p, b)
	local dx, dy = self:steer(p, b)
	if b.a then
		-- Tanks move before they drop, and its way out is only good from the square it is on.
		local grid = m.grid
		local here, next = grid.cellOf(p.x, p.y), { x = p.x, y = p.y, angle = p.angle, go = p.go }
		dx, dy = 0, 0
		grid.moveTank(next, 0, 0, p.id, m.map, m.bombs, m.settings.speed)
		if grid.cellOf(next.x, next.y) ~= here then b.a = false; b.pause = 0; b.wait = 0; b.path = { here } end
	end
	return { dx = dx, dy = dy, a = b.a, f = f, aim = m.settings.turrets > 0 and b.aim or nil }
end

function Crew:enemies(p)
	local out = {}
	for _, q in ipairs(self.m.players) do if q.id ~= p.id and q.life == "alive" then out[#out + 1] = q end end
	return out
end

-- ---- what will burn ----

-- When each square burns, for someone who is hurt by what `id` is: lists of { t, f (how long), owner } by square. `extra` is a
-- bomb they are thinking of dropping.
function Crew:burns(id, extra, shots)
	if shots == nil then shots = self.skill.dodge end
	local m = self.m
	local grid, map, s = m.grid, m.map, m.settings
	local out = {}
	local function add(c, t, length, owner)
		if s.friendly == 0 and owner == id then return end
		local list = out[c]
		if not list then list = {}; out[c] = list end
		list[#list + 1] = { t = t, f = length, owner = owner }
	end
	for _, f in ipairs(m.flames) do for _, c in ipairs(f.cells) do add(c, 0, f.ttl, f.owner) end end
	local all = {}
	for _, b in ipairs(m.bombs) do all[#all + 1] = { cell = b.cell, range = b.range, fuse = b.fuse, owner = b.owner, ghost = b.ghost } end
	for _, l in ipairs(m.lobs) do all[#all + 1] = { cell = l.cell, range = R.LOB_BLAST, fuse = l.left + R.LOB_FUSE, owner = l.owner, ghost = true } end
	if extra then all[#all + 1] = extra end
	table.sort(all, function(a, b) return a.fuse < b.fuse end)
	local gone, ground = {}, map
	for _, first in ipairs(all) do
		if not gone[first] then
			gone[first] = true
			-- Everything this one sets off goes with it, and sees the same bricks.
			local chain, broken, k = { first }, {}, 1
			while k <= #chain do
				local b = chain[k]
				local cells, boxes = grid.blast(ground, b.cell, b.range)
				local hit = {}
				for _, c in ipairs(cells) do add(c, first.fuse, R.FLAME, b.owner); hit[c] = true end
				if not b.ghost then for _, c in ipairs(boxes) do broken[#broken + 1] = c end end
				for _, o in ipairs(all) do
					if not gone[o] and hit[o.cell] then gone[o] = true; chain[#chain + 1] = o end
				end
				k += 1
			end
			if #broken > 0 then
				local copy = {}
				for c, v in pairs(ground) do copy[c] = v end
				for _, c in ipairs(broken) do copy[c] = FLOOR end
				ground = copy
			end
		end
	end
	if shots then
		for _, sh in ipairs(m.shots) do
			if not (sh.owner == id and not sh.armed) then
				local at = { x = sh.x, y = sh.y, vx = sh.vx, vy = sh.vy, bounces = sh.bounces }
				for k = 1, 36 do
					if at.bounces < 0 then break end
					grid.moveShot(at, TICK, map)
					add(grid.cellOf(at.x, at.y), k * TICK, TICK, sh.owner)
				end
			end
		end
	end
	return out
end

-- Whether a square stops `id`: walls, and bombs it isn't standing on. `also` is one more.
function Crew:solid(id, also)
	local map, shut = self.m.map, {}
	for _, b in ipairs(self.m.bombs) do if not b.pass[id] then shut[b.cell] = true end end
	return function(c) return map[c] ~= FLOOR or shut[c] == true or c == also end
end

-- Everywhere a tank could drive without being burned on the way: seconds until each, the square before it, and the order.
function Crew:routes(from, burns, solid)
	local grid = self.m.grid
	local step = 1 / self.m.settings.speed
	local cells, back, order, nb = { [from] = 0 }, {}, { from }, self.nb
	local i = 1
	while i <= #order do
		local c = order[i]
		local t = cells[c] + step + (c == from and R.SPEED_UP / 2 or 0)
		local here = burns[c]
		local stay = true
		if here then
			for _, x in ipairs(here) do
				-- Neither square may burn while it drives from one to the other.
				if c ~= from and t + MARGIN > x.t and t - step < x.t + x.f then stay = false; break end
				if c == from and x.t > 0 and t > x.t then stay = false; break end
			end
		end
		if stay then
			for k = 1, grid.neighbors(c, nb) do
				local n = nb[k]
				if cells[n] == nil and not solid(n) then
					local ok, there = true, burns[n]
					if there then
						for _, x in ipairs(there) do
							if t + step + MARGIN > x.t and t - step - MARGIN < x.t + x.f then ok = false; break end
						end
					end
					if ok then cells[n] = t; back[n] = c; order[#order + 1] = n end
				end
			end
		end
		i += 1
	end
	return { cells = cells, back = back, order = order }
end
local function follow(r, to)
	local rev = { to }
	local c = r.back[to]
	while c ~= nil do rev[#rev + 1] = c; c = r.back[c] end
	local path = {}
	for k = #rev, 1, -1 do path[#path + 1] = rev[k] end
	return path
end
local function safe(burns, c, t)
	local list = burns[c]
	if list then for _, x in ipairs(list) do if x.t + x.f >= t then return false end end end
	return true
end
-- Where to be so as not to burn, or -1 if it can't be helped.
local function refuge(r, burns)
	local best, bestT = -1, huge
	for _, c in ipairs(r.order) do
		local t = r.cells[c]
		if safe(burns, c, t) and t < bestT then best, bestT = c, t end
	end
	return best
end
-- The way out after dropping a bomb at `cell`, if there is one.
function Crew:escape(p, cell)
	local s = self.m.settings
	local burns = self:burns(p.id, { cell = cell, range = s.blast, fuse = s.fuse, owner = p.id, ghost = false })
	local r = self:routes(cell, burns, self:solid(p.id))
	local to = refuge(r, burns)
	return to >= 0 and follow(r, to) or nil
end
-- Squares to the nearest of `from`, with bricks costing `brick` each (nil: they can't be crossed).
function Crew:distances(from, brick)
	local grid, map, nb = self.m.grid, self.m.map, self.nb
	local dist, ring, top = {}, { [0] = {} }, 0
	for _, c in ipairs(from) do dist[c] = 0; ring[0][#ring[0] + 1] = c end
	local d = 0
	while d <= top do
		local list = ring[d]
		if list then
			for _, c in ipairs(list) do
				if dist[c] == d then
					for k = 1, grid.neighbors(c, nb) do
						local n = nb[k]
						-- The price is for leaving toward `from`, so a brick's own distance includes breaking it.
						local cost = map[n] == FLOOR and 1 or (map[n] == BOX and brick or nil)
						if cost then
							local e = d + cost
							local was = dist[n]
							if was == nil or e < was then
								dist[n] = e
								local r = ring[e]
								if not r then r = {}; ring[e] = r end
								r[#r + 1] = n
								if e > top then top = e end
							end
						end
					end
				end
			end
		end
		d += 1
	end
	return dist
end

-- ---- deciding ----

function Crew:think(p, b)
	local m = self.m
	local grid, map, s = m.grid, m.map, m.settings
	local here = grid.cellOf(p.x, p.y)
	local burns = self:burns(p.id)
	local r = self:routes(here, burns, self:solid(p.id))
	local foes = self:enemies(p)
	self:look(p, b, foes)
	if not safe(burns, here, 0) then
		local to = refuge(r, burns)
		if to >= 0 then b.path = follow(r, to); return end
		-- Nowhere is safe, so put it off for as long as it can.
		local function soon(c)
			local t = huge
			for _, x in ipairs(burns[c] or {}) do t = min(t, x.t) end
			return t
		end
		local last = here
		for _, c in ipairs(r.order) do if soon(c) > soon(last) then last = c end end
		b.path = follow(r, last)
		return
	end
	local goals = {}
	for _, f in ipairs(foes) do goals[#goals + 1] = grid.cellOf(f.x, f.y) end
	if #goals == 0 then b.path = {}; return end
	local mine, onBomb = 0, false
	for _, x in ipairs(m.bombs) do
		if x.owner == p.id and not x.ghost then mine += 1 end
		if x.cell == here then onBomb = true end
	end
	local ready = s.bombs > mine and b.pause <= 0 and not onBomb
	if ready and self:attack(p, b, here, foes) then return end

	-- Nothing but squares that stay safe are worth stopping on.
	local open = {}
	for _, c in ipairs(r.order) do if safe(burns, c, r.cells[c]) then open[#open + 1] = c end end
	local ground = self:distances(goals, nil)
	if ground[here] ~= nil or (s.boxes == 0 and map[goals[1]] == FLOOR) then self:chase(p, b, here, r, open, ground)
	else self:dig(p, b, here, r, open, self:distances(goals, BRICK), ready) end
end

function Crew:drop(b, path)
	b.a, b.path, b.spot = true, path, -1
	b.pause = self.skill.pause * (0.7 + random() * 0.6)
end

-- Bombs anyone close enough to be caught, or who would have no way out.
function Crew:attack(p, b, here, foes)
	local m = self.m
	local grid, map, s = m.grid, m.map, m.settings
	local hit = grid.floodFloor(map, here, s.blast)
	local near = {}
	for _, f in ipairs(foes) do if hit[grid.cellOf(f.x, f.y)] then near[#near + 1] = f end end
	if #near == 0 then return false end
	local way = self:escape(p, here)
	if not way then return false end
	local bomb = { cell = here, range = s.blast, fuse = s.fuse, owner = p.id, ghost = false }
	for _, f in ipairs(near) do
		local c = grid.cellOf(f.x, f.y)
		local good = hit[c] <= max(1, s.blast - 1)
		if not good then
			local burns = self:burns(f.id, bomb, false)
			good = refuge(self:routes(c, burns, self:solid(f.id, here)), burns) < 0
		end
		if good then self:drop(b, way); return true end
	end
	return false
end

function Crew:chase(p, b, here, r, open, ground)
	-- Going somewhere for a while keeps it from sitting beside someone it can't bomb.
	local still = false
	for _, c in ipairs(open) do if c == b.spot then still = true; break end end
	if b.spot == here or not still then b.spot = -1 end
	local gap = ground[here] or huge
	if b.spot < 0 and ((self.m.settings.bombs == 0 and gap < 7) or (self.m.settings.bombs > 0 and gap < 2 and random() < 0.5)) then
		b.spot = #open > 0 and open[random(#open)] or here
	end
	if b.spot >= 0 then b.path = follow(r, b.spot); return end
	local best, bestD = here, ground[here] or huge
	for _, c in ipairs(open) do
		local d = ground[c] or huge
		if d < bestD then best, bestD = c, d end
	end
	b.path = follow(r, best)
end

-- Bombs through whatever bricks are on the cheapest way there.
function Crew:dig(p, b, here, r, open, far, ready)
	local m = self.m
	local grid, map, s, bombs = m.grid, m.map, m.settings, m.bombs
	if s.bombs == 0 then return end
	local step = 1 / s.speed
	local going = {}
	for _, x in ipairs(bombs) do
		if not x.ghost then
			local _, boxes = grid.blast(map, x.cell, x.range)
			for _, c in ipairs(boxes) do going[c] = true end
		end
	end
	local cells = open
	local has = false
	for _, c in ipairs(open) do if c == here then has = true; break end end
	if not has then
		cells = { here }
		for _, c in ipairs(open) do cells[#cells + 1] = c end
	end
	local spots = {}
	local reach = min(s.blast, R.DIG - 1)
	for _, c in ipairs(cells) do
		local taken = false
		for _, x in ipairs(bombs) do if x.cell == c then taken = true; break end end
		if not taken then
			local _, boxes = grid.blast(map, c, reach)
			local near = huge
			for _, x in ipairs(boxes) do if not going[x] then near = min(near, far[x] or huge) end end
			if near < huge then spots[#spots + 1] = { c = c, cost = near + (r.cells[c] or 0) / step } end
		end
	end
	table.sort(spots, function(x, y) return x.cost < y.cost end)
	local asked = {}
	for k = 1, min(TRIES, #spots) do asked[k] = spots[k] end
	-- Any square it could get out of is better than none at all, so some others are tried at random.
	if #spots > TRIES then for _ = 1, 3 do asked[#asked + 1] = spots[TRIES + random(#spots - TRIES)] end end
	for _, spot in ipairs(asked) do
		local way = self:escape(p, spot.c)
		if way then
			if spot.c ~= here then b.path = follow(r, spot.c)
			elseif ready then self:drop(b, way)
			else b.path = { here } end
			return
		end
	end
	-- Waiting for a bomb to go off.
	b.path = { here }
end

-- ---- driving ----

function Crew:steer(p, b)
	local grid, s = self.m.grid, self.m.settings
	local here = grid.cellOf(p.x, p.y)
	local i
	for k, c in ipairs(b.path) do if c == here then i = k; break end end
	-- Shoved off its path by something, such as coming back to life: it holds still until it thinks again.
	local next = i and (b.path[i + 1] or here) or here
	local ax, ay = grid.center(next)
	local mx, my = grid.center(here)
	local x, y = ax - p.x, ay - p.y
	local roll = s.speed * p.go * p.go * R.SLOW_DOWN / 2
	if next == here then
		local function rest(v, way)
			local limit = sign(way) == sign(v) and max(0.12, roll) or 0.12
			return abs(v) < limit and 0 or sign(v)
		end
		local dx = rest(x, cos(p.angle))
		local dy = dx ~= 0 and 0 or rest(y, sin(p.angle))
		return dx, dy
	end
	local across = next % grid.W ~= here % grid.W
	local off = across and my - p.y or mx - p.x
	-- Into its lane first, or it would catch on the corner.
	if abs(off) > 0.12 then
		if across then return 0, sign(off) else return sign(off), 0 end
	end
	if across then return sign(x), 0 end
	return 0, sign(y)
end

-- ---- shooting ----

-- Everything that goes with a bomb that is shot.
function Crew:burned(bomb)
	local m = self.m
	local chain, out, inChain, k = { bomb }, {}, { [bomb] = true }, 1
	while k <= #chain do
		local cells = m.grid.blast(m.map, chain[k].cell, chain[k].range)
		for _, c in ipairs(cells) do out[c] = true end
		for _, o in ipairs(m.bombs) do
			if not inChain[o] and out[o.cell] then inChain[o] = true; chain[#chain + 1] = o end
		end
		k += 1
	end
	return out
end
-- Where everyone in `foes` might be over the next SIGHT ticks, and where the bombs are: the same for every way a shot is tried.
local DRIVE <const> = 20 -- nobody drives straight for longer than this many ticks
function Crew:sights(foes)
	local m = self.m
	local grid, map, speed = m.grid, m.map, m.settings.speed
	local out = { foes = foes, xs = {}, ys = {}, bx = {}, by = {} }
	for j, f in ipairs(foes) do
		local xs, ys = {}, {}
		local ca, sa = cos(f.angle), sin(f.angle)
		for k = 1, DRIVE do
			local v = speed * f.go * k * TICK
			local x, y = f.x + ca * v, f.y + sa * v
			if map[grid.cellOf(x, y)] ~= FLOOR then x, y = f.x, f.y end
			xs[k], ys[k] = x, y
		end
		out.xs[j], out.ys[j] = xs, ys
	end
	for j, b in ipairs(m.bombs) do out.bx[j], out.by[j] = grid.center(b.cell) end
	return out
end
-- Whether a shot fired this way gets someone else before it can come back. `seen` is from sights.
function Crew:hits(p, aim, seen)
	local m = self.m
	local grid, map, s, bombs = m.grid, m.map, m.settings, m.bombs
	local foes, xs, ys, bx, by = seen.foes, seen.xs, seen.ys, seen.bx, seen.by
	local sh = grid.fire(p.x, p.y, aim, map)
	local cell = grid.cellOf(p.x, p.y)
	local armed = false
	local reach, near, close = R.TANK_RADIUS * R.TANK_RADIUS, R.BOMB_RADIUS + R.SHOT_RADIUS, R.TANK_RADIUS + R.SHOT_RADIUS * 2
	near = near * near
	for k = 1, SIGHT do
		if sh.bounces < 0 then return false end
		local kk = k < DRIVE and k or DRIVE
		local sx, sy = sh.x, sh.y
		for j = 1, #foes do
			local dx, dy = xs[j][kk] - sx, ys[j][kk] - sy
			if dx * dx + dy * dy < reach then return foes[j].shield <= 0 end
		end
		local ox, oy = sx - p.x, sy - p.y
		local d = ox * ox + oy * oy
		if d > R.SHOT_ARM * R.SHOT_ARM then armed = true end
		if armed and s.friendly > 0 and d < close * close then return false end
		for j = 1, #bombs do
			local cx, cy = bx[j], by[j]
			local b = bombs[j]
			if (cx - sx) * (cx - sx) + (cy - sy) * (cy - sy) < near and (cx - sx) * sh.vx + (cy - sy) * sh.vy > 0 then
				local burned = self:burned(b)
				if burned[cell] then return false end
				for _, f in ipairs(foes) do
					if f.shield <= 0 and burned[grid.cellOf(f.x, f.y)] then return true end
				end
				return false
			end
		end
		grid.moveShot(sh, TICK, map)
	end
	return false
end
-- Chooses where to point the gun.
function Crew:look(p, b, foes)
	local skill, s = self.skill, self.m.settings
	b.shot = nil
	if s.turrets == 0 or p.reload > 0.4 or b.rest > 0 or #foes == 0 then b.seen = 0; return end
	b.slip = (random() * 2 - 1) * skill.slip
	local near = {}
	for k, f in ipairs(foes) do near[k] = f end
	table.sort(near, function(x, y) return hypot(x.x - p.x, x.y - p.y) < hypot(y.x - p.x, y.y - p.y) end)
	local ways = {}
	for k = 1, min(3, #near) do
		local f = near[k]
		local t = hypot(f.x - p.x, f.y - p.y) / R.SHOT_SPEED
		local v = s.speed * f.go * t
		ways[#ways + 1] = atan(f.y - p.y, f.x - p.x)
		ways[#ways + 1] = atan(f.y + sin(f.angle) * v - p.y, f.x + cos(f.angle) * v - p.x)
	end
	-- Fewer bank shots are tried at a time than in a browser, as each is flown out tick by tick and the Playdate is slow at it.
	for _ = 1, min(skill.angles, ANGLES) do ways[#ways + 1] = random() * 2 * pi end
	local seen = self:sights(foes)
	for _, w in ipairs(ways) do
		if self:hits(p, w, seen) then b.shot = w; break end
	end
	b.seen = b.shot == nil and 0 or b.seen + skill.react
end
-- Turns the gun, and says whether to fire.
function Crew:point(p, b)
	local want = b.shot == nil and p.angle or b.shot + b.slip
	local d = turn(b.aim, want)
	local most = self.skill.turn * TICK
	b.aim = turn(0, b.aim + max(-most, min(most, d)))
	if b.shot == nil or p.reload > 0 or abs(d) > most or b.seen < self.skill.notice then return false end
	local go = self:hits(p, b.shot, self:sights(self:enemies(p)))
	b.shot = nil
	if go then b.seen = 0; b.rest = self.skill.rest * (0.5 + random()) end
	return go
end

-- ---- haunting ----

-- Rides the rim until it is level with someone, then lobs a bomb at them.
function Crew:haunt(p, b)
	local m = self.m
	local grid = m.grid
	local ix, iy = grid.inward(p.x, p.y)
	local function along(q) if ix ~= 0 then return q.y - p.y end return q.x - p.x end
	local f
	for _, q in ipairs(self:enemies(p)) do if not f or abs(along(q)) < abs(along(f)) then f = q end end
	if not f then return IDLE end
	if p.holding > 0 then return { dx = 0, dy = 0, a = p.holding < b.lob, f = false } end
	local gap = along(f)
	local d = abs(gap) > 0.3 and sign(gap) or 0
	local mdx, mdy = 0, 0
	if ix ~= 0 then mdy = d else mdx = d end
	if p.cooldown > 0 or d ~= 0 or p.held then return { dx = mdx, dy = mdy, a = false, f = false } end
	local depth
	if ix ~= 0 then depth = ix > 0 and f.x or grid.W - f.x else depth = iy > 0 and f.y or grid.H - f.y end
	local len = ix ~= 0 and grid.W or grid.H
	local share = (depth - 0.5) / (len - 1) + (random() * 2 - 1) * self.skill.lob
	b.lob = max(TICK * 2, min(1, share) * R.LOB_CHARGE)
	return { dx = 0, dy = 0, a = grid.lobTarget(p.x, p.y, b.lob, m.map) >= 0, f = false }
end
