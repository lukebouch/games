-- One match against robots, run on the Playdate, from web/games/boom-party/match.ts. You are player 1; robots go down from -1.
-- What happens that the screen and speaker care about goes in `events`, for main.lua to take each frame.

import "rules"
import "robot"

local R <const> = Rules
local TICK <const>, FLOOR <const> = R.TICK, R.FLOOR
local SHOT_ARM2 <const> = R.SHOT_ARM * R.SHOT_ARM
local TANK_SHOT_R2 <const> = (R.TANK_RADIUS + R.SHOT_RADIUS) * (R.TANK_RADIUS + R.SHOT_RADIUS)
local BOMB_SHOT_R2 <const> = (R.BOMB_RADIUS + R.SHOT_RADIUS) * (R.BOMB_RADIUS + R.SHOT_RADIUS)
local min, max, abs, floor, huge <const> = math.min, math.max, math.abs, math.floor, math.huge
local EMPTY <const> = {}

Match = {}
Match.__index = Match
Match.ME = 1

-- `settings` as the settings screen has them. `color` is yours.
function Match.new(settings, color)
	local self = setmetatable({}, Match)
	self.settings = R.inEffect(settings)
	local s = self.settings
	self.players, self.byId = {}, {}
	self.bombs, self.lobs, self.shots, self.flames, self.events = {}, {}, {}, {}, {}
	self.orderP, self.orderC = {}, {}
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
		local p = {
			id = id, robot = id < 0, name = id < 0 and R.ROBOTS[(i - 2) % #R.ROBOTS + 1] or "You", color = colors[i],
			x = x, y = y, angle = -math.pi / 2, go = 0, aim = -math.pi / 2, reload = 0, life = "alive", cooldown = 0, charge = 0,
			lives = s.lives, kills = 0, shield = 0, dying = 0, held = false, holding = 0,
		}
		self.players[i] = p
		self.byId[id] = p
	end
	self.size = count
	self.teams = s.teams == 1 and count > 1
	if self.teams then
		-- The first robot plays against you. Shuffle the robots before alternating sides.
		local order = {}
		for i = 1, count do order[i] = self.players[i] end
		for i = count, 3, -1 do
			local j = math.random(2, i)
			order[i], order[j] = order[j], order[i]
		end
		local first = math.random(2)
		for i = 1, count do order[i].team = (i + first) % 2 == 0 and "Sun" or "Moon" end
	end
	self.mapChanged = true
	self.mapGen = 1
	self.panelDirty = true
	-- Flat O(1) lookup tables: bombAt[c+1] = bomb on cell c (or false), threatSt[c+1] == threatGen iff cell c is threatened by bomb/flame.
	self.bombAt, self.threatSt = {}, {}
	for i = 1, self.grid.N do self.bombAt[i] = false; self.threatSt[i] = 0 end
	self.threatGen = 0
	self.threatDirty = false
	self.crew = Crew.new(self)
	return self
end

function Match:allied(a, b)
	return a == b or (self.teams and self.byId[a].team == self.byId[b].team)
end

function Match:find(id) return self.byId[id] end
function Match:say(e) self.events[#self.events + 1] = e end
-- The events since the last time, oldest first.
function Match:take()
	local e = self.events
	if #e == 0 then return EMPTY end
	self.events = {}
	return e
end

-- One tick, with what you hold: { dx, dy, a, f, aim }, aim nil for the way the tank faces.
function Match:tick(control)
	self.time += TICK
	self.left = max(0, self.left - TICK)
	if self.phase == "play" then self:play(TICK, control)
	elseif self.left > 0 then return
	elseif self.phase == "countdown" then self.phase, self.left, self.panelDirty = "play", self.settings.time, true
	elseif not self.result then
		local w = self.byId[self.winner]
		if self.winningTeam then self.result = "Team " .. self.winningTeam .. " wins!"; return end
		self.result = w and (w.id == Match.ME and "You win!" or (w.name .. " wins!")) or (self.size == 1 and "Practice over" or "Draw!")
	end
end

-- Raises the stakes on the next bar line without restarting the song.
function Match:intensify(level)
	if level > self.level then self.level = level; self:say({ e = "music", mode = level == 2 and "hurry" or "duel" }) end
end

function Match:syncThreat()
	self.threatDirty = false
	self.threatGen += 1
	local gen, st = self.threatGen, self.threatSt
	local flames = self.flames
	for i = 1, #flames do
		local cells = flames[i].cells
		for j = 1, #cells do st[cells[j] + 1] = gen end
	end
	local bombs = self.bombs
	local nBombs = #bombs
	if nBombs > 0 then
		local grid, map, mapGen = self.grid, self.map, self.mapGen
		for i = 1, nBombs do
			local b = bombs[i]
			if b._bGen ~= mapGen then
				local cells, nCells, boxes, nBoxes = grid.blastFast(map, b.cell, b.range)
				local bc, bb = b._bCells, b._bBoxes
				if not bc then bc, bb = {}, {}; b._bCells, b._bBoxes = bc, bb end
				for j = 1, nCells do bc[j] = cells[j] end
				b._bNCells = nCells
				for j = 1, nBoxes do bb[j] = boxes[j] end
				b._bNBoxes = nBoxes
				b._bGen = mapGen
			end
			local bc, nc = b._bCells, b._bNCells
			for j = 1, nc do st[bc[j] + 1] = gen end
		end
	end
end

function Match:play(dt, control)
	if self.threatDirty then self:syncThreat() end
	local players, grid, byId = self.players, self.grid, self.byId
	local nPlayers = #players
	local crew = self.crew
	local orderP, orderC, nOrd = self.orderP, self.orderC, 0

	-- Player 1 (human) first, so robots see the updated human position.
	local p1 = players[1]
	if p1 then
		if p1.cooldown > 0 then p1.cooldown = max(0, p1.cooldown - dt) end
		if p1.reload > 0 then p1.reload = max(0, p1.reload - dt) end
		if p1.shield > 0 then p1.shield = max(0, p1.shield - dt) end
		local skip = false
		if p1.life == "dying" then
			p1.dying -= dt
			if p1.dying <= 0 then
				if p1.lives > 0 then self:respawn(p1); skip = true
				elseif self.settings.lobs == 0 then p1.life = "spectator"; self.panelDirty = true; skip = true
				else
					p1.life, p1.cooldown, p1.held, p1.holding = "ghost", 1, true, 0
					self.panelDirty = true
					grid.toRim(p1)
				end
			end
		end
		if not skip then self:apply(p1, control) end
	end

	-- Robots: decrement timers / handle dying, then batch-step all alive/ghost robots in Crew:stepAll.
	for i = 2, nPlayers do
		local p = players[i]
		if p.cooldown > 0 then p.cooldown = max(0, p.cooldown - dt) end
		if p.reload > 0 then p.reload = max(0, p.reload - dt) end
		if p.shield > 0 then p.shield = max(0, p.shield - dt) end
		if p.life == "dying" then
			p.dying -= dt
			if p.dying <= 0 then
				if p.lives > 0 then self:respawn(p)
				elseif self.settings.lobs == 0 then p.life = "spectator"; self.panelDirty = true
				else
					p.life, p.cooldown, p.held, p.holding = "ghost", 1, true, 0
					self.panelDirty = true
					grid.toRim(p)
				end
			end
		end
	end
	nOrd = crew:stepAll(players, nPlayers, orderP, orderC)
	local map, bombAt, speed = self.map, self.bombAt, self.settings.speed
	local moveTank = grid.moveTank
	for i = 1, nOrd do
		local p, c = orderP[i], orderC[i]
		if p.life == "alive" and not c.a and not c.f then
			if c.dx ~= 0 or c.dy ~= 0 or p.go > 0 then
				moveTank(p, c.dx, c.dy, p.id, map, bombAt, speed)
			end
			p.aim = c.aim or p.angle
			p.held = false
		else
			self:apply(p, c)
		end
	end

	-- Lobs (compact in place).
	local lobs = self.lobs
	local nLobs = #lobs
	if nLobs > 0 then
		local w = 0
		for i = 1, nLobs do
			local l = lobs[i]
			l.left -= dt
			if l.left <= 0 then self:place(l.cell, l.owner, l.color, true)
			else w += 1; lobs[w] = l end
		end
		for i = w + 1, nLobs do lobs[i] = nil end
	end

	-- Bombs fuse + pass-through check (skip pairs() once tank has cleared the bomb).
	local bombs = self.bombs
	local nBombs = #bombs
	local anyDue = false
	for i = 1, nBombs do
		local b = bombs[i]
		b.fuse -= dt
		if b.fuse <= 0 then anyDue = true end
		if b.hasPass then
			local still = false
			for id in pairs(b.pass) do
				local p = byId[id]
				if not (p and p.life == "alive" and grid.overlaps(p.x, p.y, b.cell)) then b.pass[id] = nil
				else still = true end
			end
			b.hasPass = still
		end
	end

	-- Move shots before blasts so a shot bomb goes off this tick (two 60Hz half-steps for crisp bounces & hits).
	if #self.shots > 0 then
		local hdt = dt * 0.5
		if self:moveShots(hdt) then anyDue = true end
		if #self.shots > 0 and self:moveShots(hdt) then anyDue = true end
	end

	-- All bombs due this tick see the same map, so order never changes the result.
	if anyDue then
		local due = {}
		local bombAt = self.bombAt
		local w = 0
		nBombs = #bombs
		for i = 1, nBombs do
			local b = bombs[i]
			if b.fuse <= 0 then due[#due + 1] = b; bombAt[b.cell + 1] = false
			else w += 1; bombs[w] = b end
		end
		for i = w + 1, nBombs do bombs[i] = nil end
		local broken = {}
		local di = 1
		while di <= #due do
			local b = due[di]
			local cells, boxes = grid.blast(self.map, b.cell, b.range)
			if b.ghost then boxes = EMPTY end
			for j = 1, #boxes do broken[boxes[j]] = true end
			self.flames[#self.flames + 1] = { cells = cells, ttl = R.FLAME, owner = b.owner }
			self:say({ e = "boom", cells = cells, boxes = boxes })
			-- Any bomb the blast reaches joins this loop, so a whole chain goes off at once.
			if #bombs > 0 then
				local hit = {}
				for j = 1, #cells do hit[cells[j]] = true end
				local bw = 0
				local curB = #bombs
				for j = 1, curB do
					local o = bombs[j]
					if hit[o.cell] then due[#due + 1] = o; bombAt[o.cell + 1] = false
					else bw += 1; bombs[bw] = o end
				end
				for j = bw + 1, curB do bombs[j] = nil end
			end
			di += 1
		end
		-- Restore bombAt for any remaining bombs (in case two bombs shared a cell from a lob).
		for j = 1, #bombs do bombAt[bombs[j].cell + 1] = bombs[j] end
		local anyBroken = false
		for c in pairs(broken) do self.map[c] = FLOOR; anyBroken = true end
		if anyBroken then self.mapChanged = true; self.mapGen += 1 end
		self.threatDirty = true
	end

	-- Flames (compact in place, inlined overlap check).
	local flames = self.flames
	local nFlames = #flames
	if nFlames > 0 then
		local W = grid.W
		local friendly = self.settings.friendly > 0
		local w = 0
		for i = 1, nFlames do
			local f = flames[i]
			f.ttl -= dt
			local fCells, fOwner = f.cells, f.owner
			local nfCells = #fCells
			for j = 1, nPlayers do
				local p = players[j]
				if p.life == "alive" and p.shield <= 0 and (friendly or not self:allied(p.id, fOwner)) then
					local px, py = p.x, p.y
					for k = 1, nfCells do
						local c = fCells[k]
						if abs(px - (c % W + 0.5)) < 0.6499 and abs(py - (c // W + 0.5)) < 0.6499 then
							self:kill(p, fOwner); break
						end
					end
				end
			end
			if f.ttl > 0 then w += 1; flames[w] = f end
		end
		for i = w + 1, nFlames do flames[i] = nil end
		if w < nFlames then self.threatDirty = true end
	end

	local nStanding, firstStanding, opposed = 0, nil, false
	for i = 1, nPlayers do
		local p = players[i]
		if p.life == "alive" or (p.life == "dying" and p.lives > 0) then
			nStanding += 1
			if not firstStanding then firstStanding = p
			elseif firstStanding.team ~= p.team then opposed = true end
		end
	end
	if self.left < 30 then self:intensify(2)
	elseif nStanding == 2 and self.size > 2 then self:intensify(1) end
	-- A short settle lets simultaneous deaths count as a draw. Practice ends only on the last death.
	if (self.teams and not opposed) or nStanding <= (self.size > 1 and 1 or 0) then self.settle += dt end
	if self.settle > 1 or self.left == 0 then
		local w
		if self.teams then
			self.winningTeam = self:winningSide()
		elseif self.settle > 1 then w = firstStanding else w = self:leader() end
		self.phase, self.left, self.panelDirty = "over", 4, true
		if w then self.winner = w.id end
		self:say({ e = "over", winner = self.winner, winningTeam = self.winningTeam })
	end
end

-- Everyone still in the match, including those about to come back (zero-allocation count).
function Match:standingCount()
	local n, first = 0, nil
	local players = self.players
	for i = 1, #players do
		local p = players[i]
		if p.life == "alive" or (p.life == "dying" and p.lives > 0) then
			n += 1
			if not first then first = p end
		end
	end
	return n, first
end

-- Team lives, then enemy kills (including ghosts). A double knockout always draws.
function Match:winningSide()
	local sun, moon, kills = 0, 0, 0
	for i = 1, #self.players do
		local p = self.players[i]
		if p.team == "Sun" then sun += p.lives; kills += p.kills
		else moon += p.lives; kills -= p.kills end
	end
	if sun + moon == 0 then return end
	local lead = sun ~= moon and sun - moon or kills
	if lead > 0 then return "Sun" elseif lead < 0 then return "Moon" end
end

-- Who wins when time runs out: most lives, then most kills. With one life each, surviving isn't enough.
function Match:leader()
	if self.size == 1 or self.settings.lives == 1 then return end
	local best, tied = nil, false
	local players = self.players
	for i = 1, #players do
		local p = players[i]
		if p.life == "alive" or (p.life == "dying" and p.lives > 0) then
			if not best or p.lives > best.lives or (p.lives == best.lives and p.kills > best.kills) then
				best, tied = p, false
			elseif p.lives == best.lives and p.kills == best.kills then
				tied = true
			end
		end
	end
	if not tied then return best end
end

function Match:canHit(p, by) return p.life == "alive" and p.shield <= 0 and (self.settings.friendly > 0 or not self:allied(p.id, by)) end

function Match:respawn(p)
	local grid, map, s = self.grid, self.map, self.settings
	local N = grid.N
	local taken, marked = {}, {}
	for i = 1, #self.bombs do
		local b = self.bombs[i]
		taken[b.cell] = true
		local cells, nCells = grid.blastFast(map, b.cell, b.range)
		for j = 1, nCells do marked[cells[j]] = true end
	end
	for i = 1, #self.lobs do taken[self.lobs[i].cell] = true end
	-- Sample random floor spots instead of flooding all 600+ floor cells (eliminates respawn freeze!).
	local best, bestScore, bestD = -1, -1, -1
	local players = self.players
	local nPlayers = #players
	local random = math.random
	local tries = 0
	local foundGood = 0
	while tries < 120 and foundGood < 16 do
		tries += 1
		local c = random(0, N - 1)
		if map[c] == FLOOR then
			local score = 0
			if not taken[c] then
				score = 1
				local _, dist, queue, tail = grid.floodFloorFast(map, c, s.blast + 1)
				if dist[queue[tail] + 1] > s.blast then
					score = marked[c] and 2 or 3
				end
			end
			if score >= bestScore then
				local x, y = grid.center(c)
				local d = huge
				for j = 1, nPlayers do
					local q = players[j]
					if q.life == "alive" then
						local dx, dy = q.x - x, q.y - y
						local dd = dx * dx + dy * dy
						if dd < d then d = dd end
					end
				end
				if score > bestScore or d > bestD then
					best, bestScore, bestD = c, score, d
				end
				if score == 3 then foundGood += 1 end
			end
		end
	end
	if best < 0 then
		for c = 0, N - 1 do if map[c] == FLOOR then best = c; break end end
	end
	p.x, p.y = grid.center(best)
	p.life, p.go, p.shield, p.cooldown, p.reload, p.charge, p.holding, p.held = "alive", 0, R.SHIELD, 0, 0, 0, 0, true
	self.panelDirty = true
end

function Match:moveShots(dt)
	local grid, map, players, bombs, byId = self.grid, self.map, self.players, self.bombs, self.byId
	local shots = self.shots
	local nShots = #shots
	local nPlayers, nBombs = #players, #bombs
	local W = grid.W
	local w = 0
	local detonated = false
	for i = 1, nShots do
		local s = shots[i]
		local live = true
		if grid.moveShot(s, dt, map) > 0 then self:say({ e = "bounce" }) end
		if s.bounces < 0 then live = false end
		if live then
			local sx, sy = s.x, s.y
			if not s.armed then
				local owner = byId[s.owner]
				if not owner then s.armed = true
				else
					local dx, dy = sx - owner.x, sy - owner.y
					if dx * dx + dy * dy > SHOT_ARM2 then s.armed = true end
				end
			end
			for j = 1, nPlayers do
				local p = players[j]
				if self:canHit(p, s.owner) and (s.armed or p.id ~= s.owner) then
					local dx, dy = p.x - sx, p.y - sy
					if dx * dx + dy * dy < TANK_SHOT_R2 then
						self:kill(p, s.owner, true); live = false; break
					end
				end
			end
		end
		if live and nBombs > 0 then
			-- Only a shot coming at a bomb sets it off, so a tank on top of one can shoot away from it.
			local sx, sy, vx, vy = s.x, s.y, s.vx, s.vy
			for j = 1, nBombs do
				local b = bombs[j]
				local cx, cy = b.cell % W + 0.5, b.cell // W + 0.5
				local dx, dy = cx - sx, cy - sy
				if dx * dx + dy * dy < BOMB_SHOT_R2 and dx * vx + dy * vy > 0 then
					b.fuse = 0; live = false; detonated = true; break
				end
			end
		end
		if live then w += 1; shots[w] = s end
	end
	for i = w + 1, nShots do shots[i] = nil end
	return detonated
end

function Match:kill(p, by, shot)
	p.lives -= 1
	local killer = not self:allied(by, p.id) and self.byId[by]
	if killer then killer.kills += 1 end
	p.life, p.dying, p.holding, p.charge, p.go = "dying", 1.5, 0, 0, 0
	self.panelDirty = true
	self:say({ e = "dead", id = p.id, by = by, shot = shot })
end

function Match:apply(p, i)
	local pressed = i.a and not p.held
	local grid = self.grid
	if p.life == "alive" then
		if i.dx ~= 0 or i.dy ~= 0 or p.go > 0 then
			grid.moveTank(p, i.dx, i.dy, p.id, self.map, self.bombAt, self.settings.speed)
		end
		if pressed then
			local c = floor(p.y) * grid.W + floor(p.x)
			if not self.bombAt[c + 1] then
				local mine = 0
				local bombs = self.bombs
				for k = 1, #bombs do
					local b = bombs[k]
					if b.owner == p.id and not b.ghost then mine += 1 end
				end
				if mine < self.settings.bombs then self:place(c, p.id, p.color, false) end
			end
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
				local nStanding = self:standingCount()
				p.cooldown = self.settings.lobs * (nStanding <= 2 and 2 or 1)
			end
			p.holding = 0
		end
		p.charge = p.holding
	end
	p.held = i.a
end

function Match:place(cell, owner, color, ghost)
	local pass, hasPass = {}, false
	local players, grid = self.players, self.grid
	for i = 1, #players do
		local p = players[i]
		if p.life == "alive" and grid.overlaps(p.x, p.y, cell) then pass[p.id] = true; hasPass = true end
	end
	local bm = {
		id = self.nextId, color = color, cell = cell, owner = owner, ghost = ghost, pass = pass, hasPass = hasPass,
		fuse = ghost and R.LOB_FUSE or self.settings.fuse, range = ghost and R.LOB_BLAST or self.settings.blast,
	}
	self.bombs[#self.bombs + 1] = bm
	self.bombAt[cell + 1] = bm
	self.threatDirty = true
	self.nextId += 1
	self:say({ e = "drop" })
end
