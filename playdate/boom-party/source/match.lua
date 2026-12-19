-- One match against robots, run on the Playdate, from web/games/boom-party/match.ts. You are player 1; robots go down from -1.
-- What happens that the screen and speaker care about goes in `events`, for main.lua to take each frame.

import "rules"
import "robot"

local R <const> = Rules
local TICK <const>, FLOOR <const> = R.TICK, R.FLOOR
local min, max, floor, hypot <const> = math.min, math.max, math.floor, R.hypot

Match = {}
Match.__index = Match
Match.ME = 1

-- `settings` as the settings screen has them. `color` is yours.
function Match.new(settings, color)
	local self = setmetatable({}, Match)
	self.settings = R.inEffect(settings)
	local s = self.settings
	self.players, self.bombs, self.lobs, self.shots, self.flames, self.events = {}, {}, {}, {}, {}, {}
	self.phase, self.left = "countdown", 3
	self.settle, self.time, self.winner, self.level, self.nextId = 0, 0, 0, 0, 1
	self.frame = 0 -- the Playdate's frames, which robots take turns thinking in
	self.result = nil
	-- Robots wear the colors you don't, in order.
	local colors = { color }
	for c = 0, 7 do if c ~= color then colors[#colors + 1] = c end end
	local count = 1 + min(s.robots, R.MAX_PLAYERS - 1)
	self.grid, self.map, self.spawns = R.generate(count, s)
	for i = 1, count do
		local id = i == 1 and Match.ME or 1 - i
		local x, y = self.grid.center(self.spawns[i])
		self.players[i] = {
			id = id, robot = id < 0, name = id < 0 and R.ROBOTS[(i - 2) % #R.ROBOTS + 1] or "You", color = colors[i],
			x = x, y = y, angle = -math.pi / 2, go = 0, aim = -math.pi / 2, reload = 0, life = "alive", cooldown = 0, charge = 0,
			lives = s.lives, kills = 0, shield = 0, dying = 0, held = false, holding = 0,
		}
	end
	self.size = count
	self.mapChanged = true
	self.crew = Crew.new(self)
	return self
end

function Match:find(id)
	for _, p in ipairs(self.players) do if p.id == id then return p end end
end
function Match:say(e) self.events[#self.events + 1] = e end
-- The events since the last time, oldest first.
function Match:take()
	local e = self.events
	self.events = {}
	return e
end

-- One tick, with what you hold: { dx, dy, a, f, aim }, aim nil for the way the tank faces.
function Match:tick(control)
	self.time += TICK
	self.left = max(0, self.left - TICK)
	if self.phase == "play" then self:play(TICK, control)
	elseif self.left > 0 then return
	elseif self.phase == "countdown" then self.phase, self.left = "play", self.settings.time
	elseif not self.result then
		local w = self:find(self.winner)
		self.result = w and (w.id == Match.ME and "You win!" or (w.name .. " wins!")) or (self.size == 1 and "Practice over" or "Draw!")
	end
end

-- Raises the stakes on the next bar line without restarting the song.
function Match:intensify(level)
	if level > self.level then self.level = level; self:say({ e = "music", mode = level == 2 and "hurry" or "duel" }) end
end

function Match:play(dt, control)
	local players, grid = self.players, self.grid
	for _, p in ipairs(players) do
		p.cooldown = max(0, p.cooldown - dt)
		p.reload = max(0, p.reload - dt)
		p.shield = max(0, p.shield - dt)
		local skip = false
		if p.life == "dying" then
			p.dying -= dt
			if p.dying <= 0 then
				if p.lives > 0 then self:respawn(p); skip = true
				elseif self.settings.lobs == 0 then p.life = "spectator"; skip = true
				else
					p.life, p.cooldown, p.held, p.holding = "ghost", 1, true, 0
					grid.toRim(p)
				end
			end
		end
		if not skip and not p.robot then self:apply(p, control) end
	end
	-- Robots go after you, and all of them see the same board: what they drop is only there for the next tick.
	local orders = {}
	for _, p in ipairs(players) do if p.robot then orders[#orders + 1] = { p, self.crew:control(p) } end end
	for _, o in ipairs(orders) do self:apply(o[1], o[2]) end

	local lobs = {}
	for _, l in ipairs(self.lobs) do
		l.left -= dt
		if l.left <= 0 then self:place(l.cell, l.owner, l.color, true) else lobs[#lobs + 1] = l end
	end
	self.lobs = lobs
	for _, b in ipairs(self.bombs) do
		b.fuse -= dt
		for id in pairs(b.pass) do
			local p = self:find(id)
			if not (p and p.life == "alive" and grid.overlaps(p.x, p.y, b.cell)) then b.pass[id] = nil end
		end
	end
	self:moveShots(dt) -- before the blasts, so a bomb that gets shot goes off this tick

	-- All bombs due this tick see the same map, so order never changes the result.
	local due, kept = {}, {}
	for _, b in ipairs(self.bombs) do if b.fuse <= 0 then due[#due + 1] = b else kept[#kept + 1] = b end end
	self.bombs = kept
	local broken = {}
	local i = 1
	while i <= #due do
		local b = due[i]
		local cells, boxes = grid.blast(self.map, b.cell, b.range)
		if b.ghost then boxes = {} end
		for _, c in ipairs(boxes) do broken[c] = true end
		self.flames[#self.flames + 1] = { cells = cells, ttl = R.FLAME, owner = b.owner }
		self:say({ e = "boom", cells = cells, boxes = boxes })
		-- Any bomb the blast reaches joins this loop, so a whole chain goes off at once.
		local hit = {}
		for _, c in ipairs(cells) do hit[c] = true end
		kept = {}
		for _, o in ipairs(self.bombs) do if hit[o.cell] then due[#due + 1] = o else kept[#kept + 1] = o end end
		self.bombs = kept
		i += 1
	end
	for c in pairs(broken) do self.map[c] = FLOOR; self.mapChanged = true end
	local flames = {}
	for _, f in ipairs(self.flames) do
		f.ttl -= dt
		for _, p in ipairs(players) do
			if self:canHit(p, f.owner) then
				for _, c in ipairs(f.cells) do
					if grid.overlaps(p.x, p.y, c, 0.15) then self:kill(p, f.owner); break end
				end
			end
		end
		if f.ttl > 0 then flames[#flames + 1] = f end
	end
	self.flames = flames

	local standing = self:standing()
	if self.left < 30 then self:intensify(2)
	elseif #standing == 2 and self.size > 2 then self:intensify(1) end
	-- A short settle lets simultaneous deaths count as a draw. Practice ends only on the last death.
	if #standing <= (self.size > 1 and 1 or 0) then self.settle += dt end
	if self.settle > 1 or self.left == 0 then
		local w
		if self.settle > 1 then w = standing[1] else w = self:leader(standing) end
		self.phase, self.left = "over", 4
		if w then self.winner = w.id end
		self:say({ e = "over", winner = self.winner })
	end
end

-- Everyone still in the match, including those about to come back.
function Match:standing()
	local out = {}
	for _, p in ipairs(self.players) do
		if p.life == "alive" or (p.life == "dying" and p.lives > 0) then out[#out + 1] = p end
	end
	return out
end
-- Who wins when time runs out: most lives, then most kills. With one life each, surviving isn't enough.
function Match:leader(standing)
	if self.size == 1 or self.settings.lives == 1 then return end
	local best = {}
	for _, p in ipairs(standing) do
		local b = best[1]
		if not b or p.lives > b.lives or (p.lives == b.lives and p.kills > b.kills) then best = { p }
		elseif p.lives == b.lives and p.kills == b.kills then best[#best + 1] = p end
	end
	if #best == 1 then return best[1] end
end
function Match:canHit(p, by) return p.life == "alive" and p.shield <= 0 and (self.settings.friendly > 0 or p.id ~= by) end

function Match:respawn(p)
	local grid, map, s = self.grid, self.map, self.settings
	local taken, marked = {}, {}
	for _, b in ipairs(self.bombs) do
		taken[b.cell] = true
		local cells = grid.blast(map, b.cell, b.range)
		for _, c in ipairs(cells) do marked[c] = true end
	end
	for _, l in ipairs(self.lobs) do taken[l.cell] = true end
	local wishes = { -- most important first; one nothing meets is dropped
		function(c) return not taken[c] end,
		function(c) -- room to run from a bomb
			local dist, order = grid.floodFloor(map, c, s.blast + 1)
			return dist[order[#order]] > s.blast
		end,
		function(c) return not marked[c] end,
	}
	local cells = {}
	for c = 0, grid.W * grid.H - 1 do if map[c] == FLOOR then cells[#cells + 1] = c end end
	for _, ok in ipairs(wishes) do
		local met = {}
		for _, c in ipairs(cells) do if ok(c) then met[#met + 1] = c end end
		if #met > 0 then cells = met end
	end
	-- Best of several random spots, like the starts, so it's away from everyone but hard to predict.
	local best, bestD = cells[1], -1
	for _ = 1, 20 do
		local c = cells[math.random(#cells)]
		local x, y = grid.center(c)
		local d = 99
		for _, q in ipairs(self.players) do if q.life == "alive" then d = min(d, hypot(q.x - x, q.y - y)) end end
		if d > bestD then best, bestD = c, d end
	end
	p.x, p.y = grid.center(best)
	p.life, p.go, p.shield, p.cooldown, p.reload, p.charge, p.holding, p.held = "alive", 0, R.SHIELD, 0, 0, 0, 0, true
end

function Match:moveShots(dt)
	local grid, kept = self.grid, {}
	for _, s in ipairs(self.shots) do
		local live = true
		if grid.moveShot(s, dt, self.map) > 0 then self:say({ e = "bounce" }) end
		if s.bounces < 0 then live = false end
		if live then
			local owner = self:find(s.owner)
			if not owner or hypot(s.x - owner.x, s.y - owner.y) > R.SHOT_ARM then s.armed = true end
			for _, p in ipairs(self.players) do
				if self:canHit(p, s.owner) and (s.armed or p.id ~= s.owner) and hypot(p.x - s.x, p.y - s.y) < R.TANK_RADIUS + R.SHOT_RADIUS then
					self:kill(p, s.owner, true); live = false; break
				end
			end
		end
		if live then
			-- Only a shot coming at a bomb sets it off, so a tank on top of one can shoot away from it.
			for _, b in ipairs(self.bombs) do
				local cx, cy = grid.center(b.cell)
				local dx, dy = cx - s.x, cy - s.y
				if hypot(dx, dy) < R.BOMB_RADIUS + R.SHOT_RADIUS and dx * s.vx + dy * s.vy > 0 then b.fuse = 0; live = false; break end
			end
		end
		if live then kept[#kept + 1] = s end
	end
	self.shots = kept
end

function Match:kill(p, by, shot)
	p.lives -= 1
	local killer = by ~= p.id and self:find(by)
	if killer then killer.kills += 1 end
	p.life, p.dying, p.holding, p.charge, p.go = "dying", 1.5, 0, 0, 0
	self:say({ e = "dead", id = p.id, by = by, shot = shot })
end

function Match:apply(p, i)
	local pressed = i.a and not p.held
	local grid = self.grid
	if p.life == "alive" then
		grid.moveTank(p, i.dx, i.dy, p.id, self.map, self.bombs, self.settings.speed)
		local c = grid.cellOf(p.x, p.y)
		if pressed then
			local here, mine = false, 0
			for _, b in ipairs(self.bombs) do
				if b.cell == c then here = true end
				if b.owner == p.id and not b.ghost then mine += 1 end
			end
			if not here and mine < self.settings.bombs then self:place(c, p.id, p.color, false) end
		end
		p.aim = i.aim or p.angle
		if self.settings.turrets > 0 and i.f and p.reload == 0 and self.settle == 0 then
			p.reload, p.shield = R.SHOT_RELOAD, 0
			local s = grid.fire(p.x, p.y, p.aim, self.map)
			s.id, s.color, s.owner, s.armed = self.nextId, p.color, p.id, false
			self.nextId += 1
			self.shots[#self.shots + 1] = s
			self:say({ e = "shot", by = p.id })
		end
	elseif p.life == "ghost" then
		grid.moveGhost(p, i.dx, i.dy)
		local ready = p.cooldown == 0 and self.settle == 0
		if pressed and ready then p.holding = TICK
		elseif i.a and p.holding > 0 then p.holding = min(R.LOB_CHARGE, p.holding + TICK)
		elseif not i.a and p.holding > 0 then
			local cell = grid.lobTarget(p.x, p.y, p.holding, self.map)
			if cell >= 0 and ready then
				self.lobs[#self.lobs + 1] = { id = self.nextId, color = p.color, fromX = p.x, fromY = p.y, cell = cell, left = R.LOB_FLIGHT, owner = p.id }
				self.nextId += 1
				self:say({ e = "lob" })
				-- Ghosts slow down once it's a duel so they don't decide it.
				p.cooldown = self.settings.lobs * (#self:standing() <= 2 and 2 or 1)
			end
			p.holding = 0
		end
		p.charge = p.holding
	end
	p.held = i.a
end

function Match:place(cell, owner, color, ghost)
	local pass = {}
	for _, p in ipairs(self.players) do
		if p.life == "alive" and self.grid.overlaps(p.x, p.y, cell) then pass[p.id] = true end
	end
	self.bombs[#self.bombs + 1] = {
		id = self.nextId, color = color, cell = cell, owner = owner, ghost = ghost, pass = pass,
		fuse = ghost and R.LOB_FUSE or self.settings.fuse, range = ghost and R.LOB_BLAST or self.settings.blast,
	}
	self.nextId += 1
	self:say({ e = "drop" })
end
