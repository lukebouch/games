-- Robots, from web/games/boom-party/robot.ts, heavily optimized for the Playdate's 168 MHz ARM Cortex-M7:
--   * Flat generation-stamped dense arrays (zero per-frame table/closure allocations)
--   * Plan + wait persistence with fast O(#nearby) danger pre-check (skips burns/routes/dig when safe & on-plan!)
--   * Cached bomb blasts (computed once per bomb per mapGen) & proximity-culled burns()
--   * Unified bounded early-exit route BFS + O(1) single-nearest-foe unique-box dig()
--   * Exact 2D DDA raycasting with closed-form segment-entity checks & O(1) fast-path point()/steer()

local R <const> = Rules
local TICK <const>, FLOOR <const>, BOX <const>, FIXED <const> = R.TICK, R.FLOOR, R.BOX, R.FIXED
local SHOT_STEP <const> = 1 / 60
local SHOT_SPEED <const>, SHOT_RADIUS <const>, SHOT_BOUNCES <const> = R.SHOT_SPEED, R.SHOT_RADIUS, R.SHOT_BOUNCES
local BARREL <const>, TANK_RADIUS <const>, BOMB_RADIUS <const>, SHOT_ARM <const> = R.BARREL, R.TANK_RADIUS, R.BOMB_RADIUS, R.SHOT_ARM
local FLAME_DUR <const>, LOB_BLAST <const>, LOB_FUSE <const>, SPEED_UP_HALF <const> = R.FLAME, R.LOB_BLAST, R.LOB_FUSE, R.SPEED_UP / 2
local min, max, abs, floor, sqrt, huge, random <const> = math.min, math.max, math.abs, math.floor, math.sqrt, math.huge, math.random
local sin, cos, atan, pi <const> = math.sin, math.cos, math.atan, math.pi
local sign <const> = R.sign

-- By skill. `notice` is how long a shot has to be on before they take it, and `rest` about how long until the next.
local SKILLS <const> = {
	{ react = 0.35, pause = 2.5, slip = 0.35, turn = 4, notice = 0.9, rest = 5, angles = 0, dodge = false, lob = 0.2, lookRate = 0.45 },
	{ react = 0.22, pause = 1, slip = 0.2, turn = 7, notice = 0.5, rest = 2.5, angles = 2, dodge = true, lob = 0.08, lookRate = 0.34 },
	{ react = 0.12, pause = 0.3, slip = 0.05, turn = 14, notice = 0.2, rest = 0.6, angles = 2, dodge = true, lob = 0.02, lookRate = 0.24 },
}
local MARGIN <const> = 0.12 -- the room left either side of a blast
local TRIES <const> = 2 -- top bomb spots considered each time (+1 random fallback)
local MAX_EXPAND <const> = 48 -- max cells explored in a single route BFS
local BURN_CULL_DIST <const> = 10 -- Manhattan distance beyond which unrelated bombs/shots cannot affect this robot
local PLAN_TTL <const> = 1.2 -- seconds before re-evaluating an active safe path
local WAIT_TTL <const> = 2.6 -- seconds a robot safely waits for its bomb to explode before replanning
local SIGHT_T <const> = 45 / 60 -- 0.75s ahead a shot is worked out
local DRIVE_T <const> = 20 / 60 -- 0.333s straight drive prediction
local MAX_SHOT_RANGE <const> = SHOT_SPEED * SIGHT_T + 3.0
local MAX_SHOT_RANGE2 <const> = MAX_SHOT_RANGE * MAX_SHOT_RANGE
local REACH2 <const> = TANK_RADIUS * TANK_RADIUS
local BOMB_HIT_R <const> = BOMB_RADIUS + SHOT_RADIUS
local BOMB_HIT_R2 <const> = BOMB_HIT_R * BOMB_HIT_R
local SELF_HIT_R <const> = TANK_RADIUS + SHOT_RADIUS * 2
local SELF_HIT_R2 <const> = SELF_HIT_R * SELF_HIT_R
local ARM_T <const> = SHOT_ARM / SHOT_SPEED
local BARREL_T <const> = BARREL / SHOT_SPEED
local SHOT_DODGE_T <const> = 36 / 60

local TWO_PI <const> = 2 * pi
local IDLE <const> = { dx = 0, dy = 0, a = false, f = false }
-- Fast trig-free angle wrap to [-pi, pi] (replaces 3 trig calls with 2 comparisons!).
local function turn(from, to)
	local d = to - from
	if d > pi then d -= TWO_PI elseif d < -pi then d += TWO_PI end
	if d > pi then d -= TWO_PI elseif d < -pi then d += TWO_PI end
	return d
end

Crew = {}
Crew.__index = Crew

function Crew.new(m)
	local N = m.grid.N
	local self = setmetatable({
		m = m,
		skill = SKILLS[m.settings.skill + 1] or SKILLS[2],
		brains = {},
		thought = -1,
		replanFrame = -2,
		-- Flat dense arrays (1..N, indexed by cell + 1).
		burnSt = {}, burnT1 = {}, burnE1 = {}, burnMaxE = {}, burnMinT = {}, burnHead = {},
		curBurn = 0, baseBurn = 0, baseBurnId = 0,
		baseBombSt = {},
		exBurnSt = {}, exBurnCur = 0, exT = 0, exE = 0,
		ovT = {}, ovE = {}, ovNext = {}, ovN = 0,
		allC = {}, allR = {}, allF = {}, allO = {}, allG = {}, allGone = {}, allRef = {},
		chainIdx = {}, brokenBuf = {}, hitSt = {}, hitCur = 0,
		shutSt = {}, shutCur = 0,
		rVis = {}, rTime = {}, rBack = {}, rOrder = {}, rCur = 0, rCount = 0,
		eVis = {}, eTime = {}, eBack = {}, eOrder = {}, eCur = 0, eCount = 0,
		goalSt = {}, goalCur = 0, goalX = {}, goalY = {},
		openBuf = {}, goingSt = {}, goingCur = 0, bombSt = {}, bombCur = 0,
		topC = {},
		foes = {},
		fX = {}, fY = {}, fVX = {}, fVY = {}, fStop = {}, fShield = {},
		bX = {}, bY = {}, ways = {},
		burnedSt = {}, burnedCur = 0, burnedChain = {},
		nextBuf = { x = 0, y = 0, angle = 0, go = 0 },
	}, Crew)
	for i = 1, N do
		self.burnSt[i] = 0; self.burnT1[i] = 0; self.burnE1[i] = 0
		self.burnMaxE[i] = 0; self.burnMinT[i] = 0; self.burnHead[i] = 0
		self.baseBombSt[i] = 0; self.exBurnSt[i] = 0
		self.hitSt[i] = 0; self.shutSt[i] = 0
		self.rVis[i] = 0; self.rTime[i] = 0; self.rBack[i] = -1; self.rOrder[i] = 0
		self.eVis[i] = 0; self.eTime[i] = 0; self.eBack[i] = -1; self.eOrder[i] = 0
		self.goalSt[i] = 0; self.openBuf[i] = 0; self.goingSt[i] = 0; self.bombSt[i] = 0
		self.burnedSt[i] = 0
	end
	return self
end

-- Cache a bomb's blast cells & broken boxes on the bomb object itself, invalidated only when mapGen changes!
local function bombBlast(grid, map, mapGen, b)
	if b._bGen ~= mapGen then
		local cells, nCells, boxes, nBoxes = grid.blastFast(map, b.cell, b.range)
		local bc, bb = b._bCells, b._bBoxes
		if not bc then bc, bb = {}, {}; b._bCells, b._bBoxes = bc, bb end
		for i = 1, nCells do bc[i] = cells[i] end
		b._bNCells = nCells
		for i = 1, nBoxes do bb[i] = boxes[i] end
		b._bNBoxes = nBoxes
		b._bGen = mapGen
	end
	return b._bCells, b._bNCells, b._bBoxes, b._bNBoxes
end

-- Batch-steps all robots in one call (avoids per-robot method dispatch & repeated field lookups).
function Crew:stepAll(players, nPlayers, orderP, orderC)
	local m, skill = self.m, self.skill
	local grid, map, bombAt = m.grid, m.map, m.bombAt
	local W = grid.W
	local tSt, tGen, mapGen, frame = m.threatSt, m.threatGen, m.mapGen, m.frame
	local hasLobs = #m.lobs > 0
	local hasShots = #m.shots > 0
	local hasBombs = #m.bombs > 0
	local lobs, shots = m.lobs, m.shots
	local turrets = m.settings.turrets > 0
	local dodge = skill.dodge
	local react = skill.react
	local nOrd = 0

	for pi_idx = 2, nPlayers do
		local p = players[pi_idx]
		local life = p.life
		if life ~= "dying" then
			if life == "alive" then
				local b = p._brain
				if not b then
					b = {
						wait = 0, lookWait = random() * skill.lookRate,
						planAge = 99, planMapGen = -1, waiting = false, sealed = false, digSpot = -1, fledBomb = false,
						path = {}, pathN = 0, pathIdx = 1, pause = 0.5 + random(), a = false,
						shot = nil, slip = 0, aim = p.aim, seen = 0, rest = 0, spot = -1, lob = 0, life = life,
						out = { dx = 0, dy = 0, a = false, f = false, aim = nil },
					}
					p._brain = b
					self.brains[p.id] = b
				elseif b.life ~= life then
					b.life, b.wait, b.lookWait, b.planAge, b.waiting, b.digSpot, b.fledBomb, b.pathN, b.pathIdx, b.shot, b.seen, b.spot = life, 0, 0, 99, false, -1, false, 0, 1, nil, 0, -1
				end
				b.pause -= TICK; b.rest -= TICK; b.wait -= TICK; b.lookWait -= TICK; b.planAge += TICK; b.a = false

				-- Event-driven wakeup: O(1) instant danger detection + wake ONLY on arrival, brick break, plan expiry, or look due!
				if self.thought ~= frame then
					local px, py = p.x, p.y
					local hx, hy = floor(px), floor(py)
					local here = hy * W + hx
					local dangerNow = tSt[here + 1] == tGen
					if not dangerNow and hasLobs then
						for li = 1, #lobs do
							local lc = lobs[li].cell
							if abs(lc % W - hx) + abs(lc // W - hy) <= 3 then dangerNow = true; break end
						end
					end
					if not dangerNow and hasShots and dodge and not b.sealed then
						local pid = p.id
						for si = 1, #shots do
							local sh = shots[si]
							if not (sh.owner == pid and not sh.armed) and abs(sh.x - px) + abs(sh.y - py) <= 6.5 then
								dangerNow = true; break
							end
						end
					end

					if dangerNow then
						-- Immediate unthrottled danger response!
						if b.wait <= 0 then
							self.thought = frame
							b.wait = react
							self:think(p, b)
						end
					else
						local sameMap = b.planMapGen == mapGen
						local path, pn = b.path, b.pathN
						-- Advance pathIdx in O(1) if robot stepped onto the next square.
						local idx = b.pathIdx
						if idx < pn and path[idx + 1] == here then idx += 1; b.pathIdx = idx end
						local onSafePlan = false
						if sameMap then
							if b.waiting and pn == 1 and path[1] == here and b.planAge < WAIT_TTL and (b.pause > 0 or hasBombs) then
								onSafePlan = true
							elseif b.fledBomb and pn > 0 and path[pn] == here and hasBombs then
								path[1] = here; b.pathN = 1; b.pathIdx = 1; b.planAge = 0; b.waiting = true; b.fledBomb = false
								onSafePlan = true
							elseif pn > 1 and idx < pn and path[idx] == here and b.planAge < PLAN_TTL then
								local nxt = path[idx + 1]
								if tSt[nxt + 1] ~= tGen and not bombAt[nxt + 1] and map[nxt] == FLOOR then
									onSafePlan = true
								end
							end
						end

						if onSafePlan then
							-- Safe and following plan: only wake if unsealed and due to shoot OR an enemy is right in bomb-attack range!
							if not b.sealed and b.wait <= 0 then
								local blastLim = m.settings.blast + 1
								local wantAttack = false
								if b.pause <= 0 and m.settings.bombs > 0 then
									local pid = p.id
									for fi = 1, nPlayers do
										local q = players[fi]
										if q.id ~= pid and (not p.team or q.team ~= p.team) and q.life == "alive" and abs(q.x - px) + abs(q.y - py) <= blastLim then
											wantAttack = true; break
										end
									end
								end
								if wantAttack then
									self.thought = frame
									b.wait = react * (0.8 + random() * 0.4)
									self:think(p, b)
								elseif b.shot ~= nil or b.lookWait <= 0 then
									self.thought = frame
									b.wait = react * (0.8 + random() * 0.4)
									b.lookWait = skill.lookRate * (0.8 + random() * 0.4)
									self:look(p, b, self:fillEnemies(p))
								else
									b.wait = react
								end
							end
						elseif b.wait <= 0 then
							-- Needs a replan (arrived at waypoint / digSpot / brick broke / plan expired): stagger heavy replans!
							if b.digSpot == here or self.replanFrame + 3 < frame then
								self.thought = frame
								b.wait = react * (0.8 + random() * 0.4)
								self:think(p, b)
							else
								b.wait = TICK * 2
							end
						end
					end
				end

				local f = (b.shot == nil and b.aim == p.angle) and false or self:point(p, b)
				-- Idle waiting robot fast-path: skip steer, b.out writes, and Match:apply completely!
				if b.waiting and b.pathN == 1 and p.go == 0 and not b.a and not f then
					p.aim = turrets and b.aim or p.angle
					p.held = false
				else
					local dx, dy = self:steer(p, b)
					if b.a then
						local here = floor(p.y) * W + floor(p.x)
						local nb = self.nextBuf
						nb.x, nb.y, nb.angle, nb.go, nb._dx, nb._dy, nb._ang = p.x, p.y, p.angle, p.go, nil, nil, nil
						dx, dy = 0, 0
						grid.moveTank(nb, 0, 0, p.id, map, bombAt, m.settings.speed)
						if floor(nb.y) * W + floor(nb.x) ~= here then
							b.a = false; b.pause = 0; b.wait = 0; b.path[1] = here; b.pathN = 1; b.pathIdx = 1; b.waiting = false
						end
					end
					local out = b.out
					out.dx, out.dy, out.a, out.f = dx, dy, b.a, f
					out.aim = turrets and b.aim or nil
					nOrd += 1; orderP[nOrd] = p; orderC[nOrd] = out
				end
			elseif life == "ghost" then
				nOrd += 1; orderP[nOrd] = p; orderC[nOrd] = self:control(p)
			end
		end
	end
	return nOrd
end

-- What a robot holds this tick (kept for autopilot.lua).
function Crew:control(p)
	local m, skill = self.m, self.skill
	local b = p._brain
	if not b then
		b = {
			wait = random() * skill.react, lookWait = random() * skill.lookRate,
			planAge = 99, planMapGen = -1, waiting = false, sealed = false, digSpot = -1, fledBomb = false,
			path = {}, pathN = 0, pathIdx = 1, pause = 0.5 + random(), a = false,
			shot = nil, slip = 0, aim = p.aim, seen = 0, rest = 0, spot = -1, lob = 0, life = p.life,
			out = { dx = 0, dy = 0, a = false, f = false, aim = nil },
		}
		p._brain = b
		self.brains[p.id] = b
	end
	if b.life ~= p.life then
		b.life, b.wait, b.lookWait, b.planAge, b.waiting, b.digSpot, b.fledBomb, b.pathN, b.pathIdx, b.shot, b.seen, b.spot = p.life, 0, 0, 99, false, -1, false, 0, 1, nil, 0, -1
	end
	if p.life == "ghost" then return self:haunt(p, b) end
	if p.life ~= "alive" then return IDLE end
	b.pause -= TICK; b.rest -= TICK; b.wait -= TICK; b.lookWait -= TICK; b.planAge += TICK; b.a = false
	if b.wait <= 0 and self.thought ~= m.frame then
		-- Ultra-fast O(1) bypass right inside control() using Match's pre-stamped threatSt & bombAt!
		local skipThink = false
		if b.planMapGen == m.mapGen and #m.lobs == 0 then
			local sealed = b.sealed
			if sealed or ((b.lookWait > 0 and b.shot == nil) and b.pause > 0 and (#m.shots == 0 or not skill.dodge)) then
				local W = m.grid.W
				local here = floor(p.y) * W + floor(p.x)
				local tSt, tGen = m.threatSt, m.threatGen
				if tSt[here + 1] ~= tGen then
					local path, pn = b.path, b.pathN
					if b.waiting and pn == 1 and path[1] == here and b.planAge < WAIT_TTL and (b.pause > 0 or #m.bombs > 0) then
						skipThink = true
					elseif b.fledBomb and pn > 0 and path[pn] == here and #m.bombs > 0 then
						path[1] = here; b.pathN = 1; b.pathIdx = 1; b.planAge = 0; b.waiting = true; b.fledBomb = false
						skipThink = true
					elseif pn > 1 and b.planAge < PLAN_TTL then
						local idx = b.pathIdx
						if idx <= pn and path[idx] == here and idx < pn then
							local nxt = path[idx + 1]
							if tSt[nxt + 1] ~= tGen and not m.bombAt[nxt + 1] and m.map[nxt] == FLOOR then
								skipThink = true
							end
						end
					end
				end
			end
		end
		if skipThink then
			b.wait = skill.react * (0.8 + random() * 0.4)
		else
			self.thought = m.frame
			b.wait = skill.react * (0.8 + random() * 0.4)
			self:think(p, b)
		end
	end
	local f = (b.shot == nil and b.aim == p.angle) and false or self:point(p, b)
	local dx, dy
	if b.waiting and b.pathN == 1 and p.go == 0 then
		dx, dy = 0, 0
	else
		dx, dy = self:steer(p, b)
	end
	if b.a then
		local grid = m.grid
		local here = floor(p.y) * grid.W + floor(p.x)
		local nb = self.nextBuf
		nb.x, nb.y, nb.angle, nb.go, nb._dx, nb._dy, nb._ang = p.x, p.y, p.angle, p.go, nil, nil, nil
		dx, dy = 0, 0
		grid.moveTank(nb, 0, 0, p.id, m.map, m.bombAt, m.settings.speed)
		if floor(nb.y) * grid.W + floor(nb.x) ~= here then
			b.a = false; b.pause = 0; b.wait = 0; b.path[1] = here; b.pathN = 1; b.pathIdx = 1; b.waiting = false
		end
	end
	local out = b.out
	out.dx, out.dy, out.a, out.f = dx, dy, b.a, f
	out.aim = m.settings.turrets > 0 and b.aim or nil
	return out
end

function Crew:fillEnemies(p)
	local foes, n = self.foes, 0
	local players = self.m.players
	local pid = p.id
	for i = 1, #players do
		local q = players[i]
		if q.id ~= pid and (not p.team or q.team ~= p.team) and q.life == "alive" then n += 1; foes[n] = q end
	end
	return n
end

-- ---- what will burn ----

local function addBurn(self, c, t, length, owner, id, friendly)
	if friendly == 0 and self.m:allied(owner, id) then return end
	local idx = c + 1
	local cur = self.curBurn
	local e = t + length
	if self.burnSt[idx] ~= cur then
		self.burnSt[idx] = cur
		self.burnT1[idx] = t
		self.burnE1[idx] = e
		self.burnMaxE[idx] = e
		self.burnMinT[idx] = t
		self.burnHead[idx] = 0
	else
		local ovN = self.ovN + 1
		self.ovN = ovN
		self.ovT[ovN] = t
		self.ovE[ovN] = e
		self.ovNext[ovN] = self.burnHead[idx]
		self.burnHead[idx] = ovN
		if e > self.burnMaxE[idx] then self.burnMaxE[idx] = e end
		if t < self.burnMinT[idx] then self.burnMinT[idx] = t end
	end
end

-- O(#hazards) check: is any bomb, lob, flame, or shot even close enough to threaten (px, py)?
local function anyHazardNear(m, W, px, py, blast, dodge)
	local lim = blast + 2
	local flames = m.flames
	for i = 1, #flames do
		local c0 = flames[i].cells[1]
		if c0 and abs(c0 % W - px) + abs(c0 // W - py) <= lim + 2 then return true end
	end
	local bombs = m.bombs
	for i = 1, #bombs do
		local c = bombs[i].cell
		if abs(c % W - px) + abs(c // W - py) <= lim + 1 then return true end
	end
	local lobs = m.lobs
	for i = 1, #lobs do
		local c = lobs[i].cell
		if abs(c % W - px) + abs(c // W - py) <= 4 then return true end
	end
	if dodge then
		local shots = m.shots
		for i = 1, #shots do
			local sh = shots[i]
			if abs(sh.x - px) + abs(sh.y - py) <= 8.5 then return true end
		end
	end
	return false
end

function Crew:burns(id, exCell, exRange, exFuse, exOwner, shots, px, py)
	if shots == nil then shots = self.skill.dodge end
	local m = self.m
	local flames, bombs, lobs, mshots = m.flames, m.bombs, m.lobs, m.shots
	local nf, nb, nl = #flames, #bombs, #lobs
	local ns = shots and #mshots or 0
	self.curBurn += 1
	self.ovN = 0
	local cur = self.curBurn
	if not exCell then
		self.baseBurn = cur
		self.baseBurnId = id
	end
	if nf == 0 and nb == 0 and nl == 0 and ns == 0 and not exCell then return cur end

	local grid, map, s, mapGen = m.grid, m.map, m.settings, m.mapGen
	local friendly = s.friendly
	local W, H = grid.W, grid.H

	for i = 1, nf do
		local f = flames[i]
		local cells, ttl, owner = f.cells, f.ttl, f.owner
		local c0 = cells[1]
		if not px or not c0 or abs(c0 % W - px) + abs(c0 // W - py) <= BURN_CULL_DIST then
			for j = 1, #cells do addBurn(self, cells[j], 0, ttl, owner, id, friendly) end
		end
	end

	local allC, allR, allF, allO, allG, allGone, allRef = self.allC, self.allR, self.allF, self.allO, self.allG, self.allGone, self.allRef
	local baseBombSt = self.baseBombSt
	local markBase = not exCell
	local nAll = 0
	for i = 1, nb do
		local b = bombs[i]
		local bc = b.cell
		if not px or abs(bc % W - px) + abs(bc // W - py) <= BURN_CULL_DIST then
			nAll += 1
			allC[nAll], allR[nAll], allF[nAll], allO[nAll], allG[nAll], allGone[nAll], allRef[nAll] = bc, b.range, b.fuse, b.owner, b.ghost, false, b
		end
		if markBase then baseBombSt[bc + 1] = cur end
	end
	for i = 1, nl do
		local l = lobs[i]
		local lc = l.cell
		if not px or abs(lc % W - px) + abs(lc // W - py) <= BURN_CULL_DIST then
			nAll += 1
			allC[nAll], allR[nAll], allF[nAll], allO[nAll], allG[nAll], allGone[nAll], allRef[nAll] = lc, LOB_BLAST, l.left + LOB_FUSE, l.owner, true, false, nil
		end
		if markBase then baseBombSt[lc + 1] = cur end
	end
	if exCell then
		nAll += 1
		allC[nAll], allR[nAll], allF[nAll], allO[nAll], allG[nAll], allGone[nAll], allRef[nAll] = exCell, exRange, exFuse, exOwner, false, false, nil
	end

	if nAll > 0 then
		for i = 2, nAll do
			local fc, fr, ff, fo, fg, fref = allC[i], allR[i], allF[i], allO[i], allG[i], allRef[i]
			local j = i - 1
			while j >= 1 and allF[j] > ff do
				allC[j + 1], allR[j + 1], allF[j + 1], allO[j + 1], allG[j + 1], allRef[j + 1] = allC[j], allR[j], allF[j], allO[j], allG[j], allRef[j]
				j -= 1
			end
			allC[j + 1], allR[j + 1], allF[j + 1], allO[j + 1], allG[j + 1], allRef[j + 1] = fc, fr, ff, fo, fg, fref
		end

		local brokenBuf, nBrokenTotal = self.brokenBuf, 0
		local chainIdx, hitSt = self.chainIdx, self.hitSt
		for first = 1, nAll do
			if not allGone[first] then
				allGone[first] = true
				local firstFuse = allF[first]
				chainIdx[1] = first
				local cHead, cTail = 1, 1
				local nBrokenHere = 0
				while cHead <= cTail do
					local bi = chainIdx[cHead]
					cHead += 1
					local cells, nCells, boxes, nBoxes
					local ref = allRef[bi]
					if ref and nBrokenTotal == 0 then
						cells, nCells, boxes, nBoxes = bombBlast(grid, map, mapGen, ref)
					else
						cells, nCells, boxes, nBoxes = grid.blastFast(map, allC[bi], allR[bi])
					end
					local bOwner = allO[bi]
					self.hitCur += 1
					local hst = self.hitCur
					for j = 1, nCells do
						local c = cells[j]
						addBurn(self, c, firstFuse, FLAME_DUR, bOwner, id, friendly)
						hitSt[c + 1] = hst
					end
					if not allG[bi] then
						for j = 1, nBoxes do
							nBrokenTotal += 1
							brokenBuf[nBrokenTotal] = boxes[j]
							nBrokenHere += 1
						end
					end
					if nAll > 1 then
						for o = 1, nAll do
							if not allGone[o] and hitSt[allC[o] + 1] == hst then
								allGone[o] = true
								cTail += 1
								chainIdx[cTail] = o
							end
						end
					end
				end
				if nBrokenHere > 0 and first < nAll then
					for j = nBrokenTotal - nBrokenHere + 1, nBrokenTotal do map[brokenBuf[j]] = FLOOR end
				else
					nBrokenTotal -= nBrokenHere
				end
			end
		end
		for j = 1, nBrokenTotal do map[brokenBuf[j]] = BOX end
	end

	if ns > 0 then
		for i = 1, ns do
			local sh = mshots[i]
			if not (sh.owner == id and not sh.armed) and (not px or abs(sh.x - px) + abs(sh.y - py) <= 9.0) then
				local sx, sy, vx, vy, bounces = sh.x, sh.y, sh.vx, sh.vy, sh.bounces
				local owner = sh.owner
				local t0, rem = 0, SHOT_DODGE_T
				while rem > 1e-4 and bounces >= 0 do
					local cx, cy = floor(sx), floor(sy)
					local stepX, invVx, nextX
					if vx > 1e-6 then
						stepX, invVx = 1, 1 / vx
						nextX = (floor(sx + SHOT_RADIUS) + 1 - (sx + SHOT_RADIUS)) * invVx
					elseif vx < -1e-6 then
						stepX, invVx = -1, -1 / vx
						nextX = ((sx - SHOT_RADIUS) - floor(sx - SHOT_RADIUS)) * invVx
					else
						stepX, invVx, nextX = 0, huge, huge
					end
					local stepY, invVy, nextY
					if vy > 1e-6 then
						stepY, invVy = 1, 1 / vy
						nextY = (floor(sy + SHOT_RADIUS) + 1 - (sy + SHOT_RADIUS)) * invVy
					elseif vy < -1e-6 then
						stepY, invVy = -1, -1 / vy
						nextY = ((sy - SHOT_RADIUS) - floor(sy - SHOT_RADIUS)) * invVy
					else
						stepY, invVy, nextY = 0, huge, huge
					end
					local prevT, hitAxis, segEnd = 0, 0, rem
					while true do
						local tNext = nextX < nextY and nextX or nextY
						if tNext >= rem then
							if cx >= 0 and cx < W and cy >= 0 and cy < H then
								addBurn(self, cy * W + cx, t0 + prevT, (rem - prevT) + SHOT_STEP, owner, id, friendly)
							end
							segEnd = rem
							break
						end
						if cx >= 0 and cx < W and cy >= 0 and cy < H then
							addBurn(self, cy * W + cx, t0 + prevT, (tNext - prevT) + SHOT_STEP, owner, id, friendly)
						end
						prevT = tNext
						if nextX <= nextY then
							local nx, ny = cx + stepX, floor(sy + vy * tNext)
							if nx < 0 or nx >= W or ny < 0 or ny >= H or map[ny * W + nx] ~= FLOOR then
								segEnd = tNext; hitAxis = 1; break
							end
							cx = nx; nextX += invVx
						else
							local ny, nx = cy + stepY, floor(sx + vx * tNext)
							if nx < 0 or nx >= W or ny < 0 or ny >= H or map[ny * W + nx] ~= FLOOR then
								segEnd = tNext; hitAxis = 2; break
							end
							cy = ny; nextY += invVy
						end
					end
					sx += vx * segEnd; sy += vy * segEnd
					t0 += segEnd; rem -= segEnd
					if hitAxis == 1 then vx = -vx; bounces -= 1
					elseif hitAxis == 2 then vy = -vy; bounces -= 1
					else break end
				end
			end
		end
	end
	return cur
end

local function cellSafe(self, c, t, useEx)
	local idx = c + 1
	if self.burnSt[idx] == self.curBurn and self.burnMaxE[idx] >= t then return false end
	if useEx and self.exBurnSt[idx] == self.exBurnCur and self.exE >= t then return false end
	return true
end

local function canStay(self, c, from, t, step, useEx)
	local idx = c + 1
	if self.burnSt[idx] == self.curBurn then
		local t1, e1 = self.burnT1[idx], self.burnE1[idx]
		if c == from then
			if t1 > 0 and t > t1 then return false end
			local h = self.burnHead[idx]
			while h ~= 0 do
				local xt = self.ovT[h]
				if xt > 0 and t > xt then return false end
				h = self.ovNext[h]
			end
		else
			local tm, ts = t + MARGIN, t - step
			if tm > t1 and ts < e1 then return false end
			local h = self.burnHead[idx]
			while h ~= 0 do
				if tm > self.ovT[h] and ts < self.ovE[h] then return false end
				h = self.ovNext[h]
			end
		end
	end
	if useEx and self.exBurnSt[idx] == self.exBurnCur then
		if c == from then
			if self.exT > 0 and t > self.exT then return false end
		else
			if t + MARGIN > self.exT and t - step < self.exE then return false end
		end
	end
	return true
end

local function canEnter(self, n, t, step, useEx)
	local idx = n + 1
	if self.burnSt[idx] == self.curBurn then
		local hi, lo = t + step + MARGIN, t - step - MARGIN
		if hi > self.burnT1[idx] and lo < self.burnE1[idx] then return false end
		local h = self.burnHead[idx]
		while h ~= 0 do
			if hi > self.ovT[h] and lo < self.ovE[h] then return false end
			h = self.ovNext[h]
		end
	end
	if useEx and self.exBurnSt[idx] == self.exBurnCur then
		if t + step + MARGIN > self.exT and t - step - MARGIN < self.exE then return false end
	end
	return true
end

function Crew:markSolid(id, also)
	self.shutCur += 1
	local st, shutSt = self.shutCur, self.shutSt
	local bombs = self.m.bombs
	for i = 1, #bombs do
		local b = bombs[i]
		if not b.pass[id] then shutSt[b.cell + 1] = st end
	end
	if also then shutSt[also + 1] = st end
	return st
end

function Crew:routes(from, id, gst)
	local m = self.m
	local grid, map, bombAt = m.grid, m.map, m.bombAt
	local W, W1, LAST_ROW = grid.W, grid.W - 1, grid.W * (grid.H - 1)
	local step = 1 / m.settings.speed
	local goalSt = self.goalSt

	self.rCur += 1
	local rst = self.rCur
	local rVis, rTime, rBack, rOrder = self.rVis, self.rTime, self.rBack, self.rOrder
	rVis[from + 1] = rst
	rTime[from + 1] = 0
	rBack[from + 1] = -1
	rOrder[1] = from
	if gst and goalSt[from + 1] == gst then self.rCount = 1; return 1, from, false end

	local head, tail = 1, 1
	local hitGoal = -1
	local burnSt, curBurn = self.burnSt, self.curBurn
	while head <= tail do
		local c = rOrder[head]
		head += 1
		local t = rTime[c + 1] + step + (c == from and SPEED_UP_HALF or 0)
		if burnSt[c + 1] ~= curBurn or canStay(self, c, from, t, step, false) then
			local x = c % W
			if x > 0 then
				local n = c - 1
				if rVis[n + 1] ~= rst and map[n] == FLOOR then
					local bm = bombAt[n + 1]
					if (not bm or (bm.hasPass and bm.pass[id])) and (burnSt[n + 1] ~= curBurn or canEnter(self, n, t, step, false)) then
						rVis[n + 1] = rst; rTime[n + 1] = t; rBack[n + 1] = c; tail += 1; rOrder[tail] = n
						if gst and goalSt[n + 1] == gst then hitGoal = n; break end
						if tail >= MAX_EXPAND then break end
					end
				end
			end
			if x < W1 then
				local n = c + 1
				if rVis[n + 1] ~= rst and map[n] == FLOOR then
					local bm = bombAt[n + 1]
					if (not bm or (bm.hasPass and bm.pass[id])) and (burnSt[n + 1] ~= curBurn or canEnter(self, n, t, step, false)) then
						rVis[n + 1] = rst; rTime[n + 1] = t; rBack[n + 1] = c; tail += 1; rOrder[tail] = n
						if gst and goalSt[n + 1] == gst then hitGoal = n; break end
						if tail >= MAX_EXPAND then break end
					end
				end
			end
			if c >= W then
				local n = c - W
				if rVis[n + 1] ~= rst and map[n] == FLOOR then
					local bm = bombAt[n + 1]
					if (not bm or (bm.hasPass and bm.pass[id])) and (burnSt[n + 1] ~= curBurn or canEnter(self, n, t, step, false)) then
						rVis[n + 1] = rst; rTime[n + 1] = t; rBack[n + 1] = c; tail += 1; rOrder[tail] = n
						if gst and goalSt[n + 1] == gst then hitGoal = n; break end
						if tail >= MAX_EXPAND then break end
					end
				end
			end
			if c < LAST_ROW then
				local n = c + W
				if rVis[n + 1] ~= rst and map[n] == FLOOR then
					local bm = bombAt[n + 1]
					if (not bm or (bm.hasPass and bm.pass[id])) and (burnSt[n + 1] ~= curBurn or canEnter(self, n, t, step, false)) then
						rVis[n + 1] = rst; rTime[n + 1] = t; rBack[n + 1] = c; tail += 1; rOrder[tail] = n
						if gst and goalSt[n + 1] == gst then hitGoal = n; break end
						if tail >= MAX_EXPAND then break end
					end
				end
			end
		end
	end
	self.rCount = tail
	return tail, hitGoal, tail >= MAX_EXPAND and hitGoal < 0
end

function Crew:findRefuge(from, id, also, useEx)
	if cellSafe(self, from, 0, useEx) then
		self.eBack[from + 1] = -1
		self.eOrder[1] = from
		self.eCount = 1
		return from
	end
	local m = self.m
	local grid, map, bombAt = m.grid, m.map, m.bombAt
	local W, W1, LAST_ROW = grid.W, grid.W - 1, grid.W * (grid.H - 1)
	local step = 1 / m.settings.speed

	self.eCur += 1
	local est = self.eCur
	local eVis, eTime, eBack, eOrder = self.eVis, self.eTime, self.eBack, self.eOrder
	local burnSt, curBurn = self.burnSt, self.curBurn
	local exBurnSt, exCur = self.exBurnSt, useEx and self.exBurnCur or -1
	eVis[from + 1] = est
	eTime[from + 1] = 0
	eBack[from + 1] = -1
	eOrder[1] = from
	local head, tail = 1, 1
	while head <= tail do
		local c = eOrder[head]
		head += 1
		local t = eTime[c + 1] + step + (c == from and SPEED_UP_HALF or 0)
		if (burnSt[c + 1] ~= curBurn and exBurnSt[c + 1] ~= exCur) or canStay(self, c, from, t, step, useEx) then
			local x = c % W
			if x > 0 then
				local n = c - 1
				if eVis[n + 1] ~= est and map[n] == FLOOR and n ~= also then
					local bm = bombAt[n + 1]
					if not bm or (bm.hasPass and bm.pass[id]) then
						if burnSt[n + 1] ~= curBurn and exBurnSt[n + 1] ~= exCur then
							eBack[n + 1] = c; self.eCount = tail; return n
						elseif canEnter(self, n, t, step, useEx) then
							eVis[n + 1] = est; eTime[n + 1] = t; eBack[n + 1] = c
							if cellSafe(self, n, t, useEx) then self.eCount = tail; return n end
							tail += 1; eOrder[tail] = n
						end
					end
				end
			end
			if x < W1 then
				local n = c + 1
				if eVis[n + 1] ~= est and map[n] == FLOOR and n ~= also then
					local bm = bombAt[n + 1]
					if not bm or (bm.hasPass and bm.pass[id]) then
						if burnSt[n + 1] ~= curBurn and exBurnSt[n + 1] ~= exCur then
							eBack[n + 1] = c; self.eCount = tail; return n
						elseif canEnter(self, n, t, step, useEx) then
							eVis[n + 1] = est; eTime[n + 1] = t; eBack[n + 1] = c
							if cellSafe(self, n, t, useEx) then self.eCount = tail; return n end
							tail += 1; eOrder[tail] = n
						end
					end
				end
			end
			if c >= W then
				local n = c - W
				if eVis[n + 1] ~= est and map[n] == FLOOR and n ~= also then
					local bm = bombAt[n + 1]
					if not bm or (bm.hasPass and bm.pass[id]) then
						if burnSt[n + 1] ~= curBurn and exBurnSt[n + 1] ~= exCur then
							eBack[n + 1] = c; self.eCount = tail; return n
						elseif canEnter(self, n, t, step, useEx) then
							eVis[n + 1] = est; eTime[n + 1] = t; eBack[n + 1] = c
							if cellSafe(self, n, t, useEx) then self.eCount = tail; return n end
							tail += 1; eOrder[tail] = n
						end
					end
				end
			end
			if c < LAST_ROW then
				local n = c + W
				if eVis[n + 1] ~= est and map[n] == FLOOR and n ~= also then
					local bm = bombAt[n + 1]
					if not bm or (bm.hasPass and bm.pass[id]) then
						if burnSt[n + 1] ~= curBurn and exBurnSt[n + 1] ~= exCur then
							eBack[n + 1] = c; self.eCount = tail; return n
						elseif canEnter(self, n, t, step, useEx) then
							eVis[n + 1] = est; eTime[n + 1] = t; eBack[n + 1] = c
							if cellSafe(self, n, t, useEx) then self.eCount = tail; return n end
							tail += 1; eOrder[tail] = n
						end
					end
				end
			end
		end
	end
	self.eCount = tail
	return -1
end

local function writePath(b, back, to, mapGen)
	local path = b.path
	local n = 1
	path[1] = to
	local c = back[to + 1]
	while c >= 0 do
		n += 1
		path[n] = c
		c = back[c + 1]
	end
	local i, j = 1, n
	while i < j do
		path[i], path[j] = path[j], path[i]
		i += 1; j -= 1
	end
	b.pathN = n
	b.pathIdx = 1
	b.planAge = 0
	b.planMapGen = mapGen
	b.waiting = false
	b.digSpot = -1
	b.fledBomb = false
end

function Crew:escape(p, cell)
	local m = self.m
	local s = m.settings
	if self.baseBurn == self.curBurn and self.baseBurnId == p.id then
		local cells, nCells = m.grid.blastFast(m.map, cell, s.blast)
		local chains = self.burnSt[cell + 1] == self.curBurn
		if not chains then
			local bbs, cur = self.baseBombSt, self.curBurn
			for i = 1, nCells do
				if bbs[cells[i] + 1] == cur then chains = true; break end
			end
		end
		if not chains then
			if s.friendly == 0 then
				return self:findRefuge(cell, p.id, nil, false)
			end
			self.exBurnCur += 1
			local exst, exBurnSt = self.exBurnCur, self.exBurnSt
			for i = 1, nCells do exBurnSt[cells[i] + 1] = exst end
			self.exT = s.fuse
			self.exE = s.fuse + FLAME_DUR
			return self:findRefuge(cell, p.id, nil, true)
		end
	end
	local W = m.grid.W
	self:burns(p.id, cell, s.blast, s.fuse, p.id, false, cell % W, cell // W)
	return self:findRefuge(cell, p.id, nil, false)
end

-- ---- deciding ----

-- O(1) threat check using Match's pre-stamped threatSt + bombAt, plus fast lob/shot check!
local function cellsThreatened(m, W, px, py, c1, c2, id, friendly, dodge)
	local tSt, tGen = m.threatSt, m.threatGen
	if tSt[c1 + 1] == tGen then return true end
	if c2 then
		if tSt[c2 + 1] == tGen then return true end
		local bm = m.bombAt[c2 + 1]
		if bm and (not bm.hasPass or not bm.pass[id]) then return true end
	end
	local lobs = m.lobs
	for i = 1, #lobs do
		local l = lobs[i]
		if abs(l.cell % W - px) + abs(l.cell // W - py) <= 3 then return true end
	end
	if dodge then
		local shots = m.shots
		for i = 1, #shots do
			local sh = shots[i]
			if not (sh.owner == id and not sh.armed) and abs(sh.x - px) + abs(sh.y - py) <= 6.5 then return true end
		end
	end
	return false
end

function Crew:think(p, b)
	local m = self.m
	local grid, map, s, mapGen = m.grid, m.map, m.settings, m.mapGen
	local W = grid.W
	local hx, hy = floor(p.x), floor(p.y)
	local here = hy * W + hx

	-- Ultra-fast path: check existing plan, dig-spot arrival, or safe bomb-wait BEFORE fillEnemies/burns/routes/dig!
	local sameMap = b.planMapGen == mapGen
	local nxtCell = nil
	local onPlan = false
	if sameMap then
		local path, pn = b.path, b.pathN
		if b.waiting and pn == 1 and path[1] == here and b.planAge < WAIT_TTL and (b.pause > 0 or #m.bombs > 0) then
			onPlan = true
		elseif b.fledBomb and pn > 0 and path[pn] == here and #m.bombs > 0 then
			-- Just arrived at our safe escape square after dropping a bomb: wait safely for it to detonate!
			path[1] = here; b.pathN = 1; b.pathIdx = 1; b.planAge = 0; b.waiting = true; b.fledBomb = false
			onPlan = true
		elseif pn > 1 and b.planAge < PLAN_TTL then
			local idx = b.pathIdx
			if idx > pn or path[idx] ~= here then
				idx = nil
				for k = 1, pn do if path[k] == here then idx = k; b.pathIdx = k; break end end
			end
			if idx and idx < pn and map[path[idx + 1]] == FLOOR then
				nxtCell = path[idx + 1]
				onPlan = true
			end
		end
	end

	local threatened = cellsThreatened(m, W, hx, hy, here, nxtCell, p.id, s.friendly, self.skill.dodge)
	if onPlan and not threatened then
		-- Inside an unbroken sealed brick pocket, no enemy is reachable or shootable: return immediately!
		if b.sealed and sameMap then return end
		local needLook = b.shot ~= nil or b.lookWait <= 0
		local canAttack = b.pause <= 0 and s.bombs > 0
		if not needLook and not canAttack then return end
		local nFoes = self:fillEnemies(p)
		if needLook then
			b.lookWait = self.skill.lookRate * (0.8 + random() * 0.4)
			self:look(p, b, nFoes)
		end
		if not canAttack then return end
		local foes, blast = self.foes, s.blast
		local closeFoe = false
		for i = 1, nFoes do
			local f = foes[i]
			if abs(floor(f.x) - hx) + abs(floor(f.y) - hy) <= blast then closeFoe = true; break end
		end
		if not closeFoe then return end
	end

	-- Shortcut: arrived at our planned digSpot on the same map -> drop bomb directly without re-running routes() + dig()!
	if sameMap and b.digSpot == here and not threatened and b.pause <= 0 and s.bombs > 0 then
		local mine, onBomb = 0, false
		local bombs = m.bombs
		for i = 1, #bombs do
			local x = bombs[i]
			if x.owner == p.id and not x.ghost then mine += 1 end
			if x.cell == here then onBomb = true end
		end
		if s.bombs > mine and not onBomb then
			local hazards = anyHazardNear(m, W, hx, hy, s.blast, self.skill.dodge)
			if hazards then self:burns(p.id, nil, nil, nil, nil, nil, hx, hy)
			else self.curBurn += 1; self.ovN = 0; self.baseBurn = self.curBurn; self.baseBurnId = p.id end
			local to = self:escape(p, here)
			if to >= 0 then
				self:drop(b, self.eBack, to)
				return
			end
		end
		b.digSpot = -1
	end

	-- If another robot already did a heavy replan in the last 3 frames AND we aren't threatened, defer BEFORE fillEnemies/look/burns!
	if not threatened and self.replanFrame + 3 >= m.frame then
		b.wait = TICK * 2
		return
	end

	local nFoes = self:fillEnemies(p)

	-- Find nearest enemy coords quickly (used for attack check & sealed-pocket look skip).
	local nearX, nearY, nearMD = hx, hy, huge
	local foes, goalX, goalY = self.foes, self.goalX, self.goalY
	for i = 1, nFoes do
		local f = foes[i]
		local fx, fy = floor(f.x), floor(f.y)
		goalX[i], goalY[i] = fx, fy
		local md = abs(fx - hx) + abs(fy - hy)
		if md < nearMD then nearMD, nearX, nearY = md, fx, fy end
	end

	-- Throttled shooting check (skipped when sealed inside an unbroken brick pocket with no close foe).
	if b.shot ~= nil or b.lookWait <= 0 then
		if b.sealed and b.planMapGen == mapGen and nearMD > 5 then
			b.lookWait = 0.5
			b.shot = nil; b.seen = 0
		else
			b.lookWait = self.skill.lookRate * (0.8 + random() * 0.4)
			self:look(p, b, nFoes)
		end
	end

	local hazards = anyHazardNear(m, W, hx, hy, s.blast, self.skill.dodge)
	if hazards then
		self:burns(p.id, nil, nil, nil, nil, nil, hx, hy)
	else
		self.curBurn += 1; self.ovN = 0; self.baseBurn = self.curBurn; self.baseBurnId = p.id
	end

	-- Immediate danger: early-exit refuge BFS (never throttled!).
	if hazards and not cellSafe(self, here, 0, false) then
		local to = self:findRefuge(here, p.id, nil, false)
		if to >= 0 then writePath(b, self.eBack, to, mapGen); return end
		local eOrder, burnSt, burnMinT, curBurn = self.eOrder, self.burnSt, self.burnMinT, self.curBurn
		local last = here
		local lastT = burnSt[here + 1] == curBurn and burnMinT[here + 1] or huge
		for i = 1, self.eCount do
			local c = eOrder[i]
			local ct = burnSt[c + 1] == curBurn and burnMinT[c + 1] or huge
			if ct > lastT then last, lastT = c, ct end
		end
		writePath(b, self.eBack, last, mapGen)
		return
	end

	if nFoes == 0 then b.pathN = 0; return end

	-- Post-burns plan persistence: if our existing plan is STILL safe even with nearby hazards, keep it!
	if onPlan then
		local wantAttack = b.pause <= 0 and s.bombs > 0 and nearMD <= s.blast
		if not wantAttack then
			if nxtCell == nil then
				return -- waiting safely at `here`
			else
				local step = 1 / s.speed
				if canEnter(self, nxtCell, step, step, false) and cellSafe(self, nxtCell, step, false) then
					local bombBlk = false
					local bombs = m.bombs
					for i = 1, #bombs do
						local bm = bombs[i]
						if bm.cell == nxtCell and not bm.pass[p.id] then bombBlk = true; break end
					end
					if not bombBlk then return end
				end
			end
		end
	end

	-- Stagger heavy route/dig replans to at most 1 robot every 4 frames (emergency flee above is never throttled).
	if self.replanFrame + 3 >= m.frame then
		b.wait = TICK * 2
		return
	end
	self.replanFrame = m.frame

	self.goalCur += 1
	local gst = self.goalCur
	local goalSt = self.goalSt
	for i = 1, nFoes do goalSt[goalY[i] * W + goalX[i] + 1] = gst end

	local mine, onBomb = 0, false
	local bombs = m.bombs
	for i = 1, #bombs do
		local x = bombs[i]
		if x.owner == p.id and not x.ghost then mine += 1 end
		if x.cell == here then onBomb = true end
	end
	local ready = s.bombs > mine and b.pause <= 0 and not onBomb
	if ready and nearMD <= s.blast and self:attack(p, b, here, nFoes) then return end

	local rCount, hitGoal, hitCap = self:routes(here, p.id, gst)

	if hitGoal >= 0 then
		b.sealed = false
		local step = 1 / s.speed
		local gap = self.rTime[hitGoal + 1] / step
		local rOrder, rTime = self.rOrder, self.rTime
		local still = false
		if b.spot >= 0 and b.spot ~= here then
			if self.rVis[b.spot + 1] == self.rCur and cellSafe(self, b.spot, rTime[b.spot + 1], false) then still = true end
		end
		if not still then b.spot = -1 end
		if b.spot < 0 and ((s.bombs == 0 and gap < 7) or (s.bombs > 0 and gap < 2 and random() < 0.5)) then
			local openBuf, nOpen = self.openBuf, 0
			for i = 1, rCount do
				local c = rOrder[i]
				if cellSafe(self, c, rTime[c + 1], false) then nOpen += 1; openBuf[nOpen] = c end
			end
			b.spot = nOpen > 0 and openBuf[random(nOpen)] or here
		end
		if b.spot >= 0 then writePath(b, self.rBack, b.spot, mapGen); return end
		local target = hitGoal
		if not cellSafe(self, target, rTime[target + 1], false) then
			local par = self.rBack[target + 1]
			if par >= 0 then target = par end
		end
		writePath(b, self.rBack, target, mapGen)
		return
	end

	local openBuf, nOpen = self.openBuf, 0
	local rOrder, rTime = self.rOrder, self.rTime
	if hazards then
		for i = 1, rCount do
			local c = rOrder[i]
			if cellSafe(self, c, rTime[c + 1], false) then nOpen += 1; openBuf[nOpen] = c end
		end
	else
		for i = 1, rCount do openBuf[i] = rOrder[i] end
		nOpen = rCount
	end

	if hitCap or s.boxes == 0 then
		b.sealed = false
		local bestC, bestMD = here, nearMD
		for i = 1, nOpen do
			local c = openBuf[i]
			local md = abs(c % W - nearX) + abs(c // W - nearY)
			if md < bestMD then bestC, bestMD = c, md end
		end
		if bestMD <= nearMD - 2 or s.boxes == 0 then
			writePath(b, self.rBack, bestC, mapGen)
			return
		end
	else
		b.sealed = true
	end

	self:dig(p, b, here, nOpen, nearX, nearY, ready)
end

function Crew:drop(b, back, to)
	b.a, b.spot = true, -1
	writePath(b, back, to, self.m.mapGen)
	b.fledBomb = true
	b.pause = self.skill.pause * (0.7 + random() * 0.6)
end

function Crew:attack(p, b, here, nFoes)
	local m = self.m
	local grid, map, s = m.grid, m.map, m.settings
	local W, blast = grid.W, s.blast
	local fVis, fDist, _, _, fst = grid.floodFloorFast(map, here, blast)
	local foes, goalX, goalY = self.foes, self.goalX, self.goalY
	local hasNear = false
	for i = 1, nFoes do
		if fVis[goalY[i] * W + goalX[i] + 1] == fst then hasNear = true; break end
	end
	if not hasNear then return false end
	local to = self:escape(p, here)
	if to < 0 then return false end
	local closeLim = max(1, blast - 1)
	for i = 1, nFoes do
		local c = goalY[i] * W + goalX[i]
		if fVis[c + 1] == fst then
			local good = fDist[c + 1] <= closeLim
			if not good then
				local f = foes[i]
				self:burns(f.id, here, blast, s.fuse, p.id, false, goalX[i], goalY[i])
				good = self:findRefuge(c, f.id, here, false) < 0
				if good then
					to = self:escape(p, here)
					if to < 0 then return false end
				end
			end
			if good then self:drop(b, self.eBack, to); return true end
		end
	end
	return false
end

-- Fast single-pass dig: scores cells directly adjacent to un-going bricks in ONE inline loop (zero extra passes/calls!).
function Crew:dig(p, b, here, nOpen, nearX, nearY, ready)
	local m = self.m
	local grid, map, s, bombs, mapGen, bombAt = m.grid, m.map, m.settings, m.bombs, m.mapGen, m.bombAt
	if s.bombs == 0 then return end
	local W, W1, LAST_ROW = grid.W, grid.W - 1, grid.W * (grid.H - 1)
	local speed = s.speed

	self.goingCur += 1
	local gst = self.goingCur
	local goingSt = self.goingSt
	for i = 1, #bombs do
		local x = bombs[i]
		if not x.ghost then
			local _, _, boxes, nBoxes = bombBlast(grid, map, mapGen, x)
			for j = 1, nBoxes do goingSt[boxes[j] + 1] = gst end
		end
	end

	local openBuf = self.openBuf
	local hasHere = false
	for i = 1, nOpen do if openBuf[i] == here then hasHere = true; break end end
	if not hasHere then nOpen += 1; openBuf[nOpen] = here end

	local rTime = self.rTime
	local b1C, b1Cost = -1, huge
	local b2C, b2Cost = -1, huge
	local randPick, nExtra = -1, 0

	-- Single inline pass over openBuf: find cells directly beside an un-going brick closest to (nearX, nearY).
	for i = 1, nOpen do
		local c = openBuf[i]
		if not bombAt[c + 1] then
			local x, y = c % W, c // W
			local hasBox = (x > 0 and map[c - 1] == BOX and goingSt[c] ~= gst)
				or (x < W1 and map[c + 1] == BOX and goingSt[c + 2] ~= gst)
				or (c >= W and map[c - W] == BOX and goingSt[c - W + 1] ~= gst)
				or (c < LAST_ROW and map[c + W] == BOX and goingSt[c + W + 1] ~= gst)
			if hasBox then
				local cost = abs(x - nearX) + abs(y - nearY) + (c == here and 0 or rTime[c + 1] * speed)
				if cost < b1Cost then
					if b2C >= 0 then
						nExtra += 1; if random(nExtra) == 1 then randPick = b2C end
					end
					b2C, b2Cost = b1C, b1Cost
					b1C, b1Cost = c, cost
				elseif cost < b2Cost then
					if b2C >= 0 then
						nExtra += 1; if random(nExtra) == 1 then randPick = b2C end
					end
					b2C, b2Cost = c, cost
				else
					nExtra += 1
					if random(nExtra) == 1 then randPick = c end
				end
			end
		end
	end

	local cands = self.topC
	local nCand = 0
	if b1C >= 0 then nCand += 1; cands[nCand] = b1C end
	if b2C >= 0 then nCand += 1; cands[nCand] = b2C end
	if randPick >= 0 then nCand += 1; cands[nCand] = randPick end

	if nCand == 0 then
		for i = 1, nOpen do
			local c = openBuf[i]
			if not bombAt[c + 1] then
				local x = c % W
				local ok = false
				if x > 0 and map[c - 1] == FLOOR then
					local q = c - 1; local qx = x - 1
					if (qx > 0 and map[q - 1] == BOX and goingSt[q] ~= gst)
						or (q >= W and map[q - W] == BOX and goingSt[q - W + 1] ~= gst)
						or (q < LAST_ROW and map[q + W] == BOX and goingSt[q + W + 1] ~= gst) then ok = true end
				end
				if not ok and x < W1 and map[c + 1] == FLOOR then
					local q = c + 1; local qx = x + 1
					if (qx < W1 and map[q + 1] == BOX and goingSt[q + 2] ~= gst)
						or (q >= W and map[q - W] == BOX and goingSt[q - W + 1] ~= gst)
						or (q < LAST_ROW and map[q + W] == BOX and goingSt[q + W + 1] ~= gst) then ok = true end
				end
				if not ok and c >= W and map[c - W] == FLOOR then
					local q = c - W
					if (x > 0 and map[q - 1] == BOX and goingSt[q] ~= gst)
						or (x < W1 and map[q + 1] == BOX and goingSt[q + 2] ~= gst)
						or (q >= W and map[q - W] == BOX and goingSt[q - W + 1] ~= gst) then ok = true end
				end
				if not ok and c < LAST_ROW and map[c + W] == FLOOR then
					local q = c + W
					if (x > 0 and map[q - 1] == BOX and goingSt[q] ~= gst)
						or (x < W1 and map[q + 1] == BOX and goingSt[q + 2] ~= gst)
						or (q < LAST_ROW and map[q + W] == BOX and goingSt[q + W + 1] ~= gst) then ok = true end
				end
				if ok then nCand += 1; cands[nCand] = c; if nCand >= 2 then break end end
			end
		end
	end

	for k = 1, nCand do
		local sc = cands[k]
		local to = self:escape(p, sc)
		if to >= 0 then
			if sc ~= here then
				writePath(b, self.rBack, sc, mapGen)
				b.digSpot = sc
			elseif ready then self:drop(b, self.eBack, to)
			else b.path[1] = here; b.pathN = 1; b.pathIdx = 1; b.planAge = 0; b.planMapGen = mapGen; b.waiting = true end
			return
		end
	end
	b.path[1] = here; b.pathN = 1; b.pathIdx = 1; b.planAge = 0; b.planMapGen = mapGen; b.waiting = true
end

-- ---- driving ----

function Crew:steer(p, b)
	local grid, s = self.m.grid, self.m.settings
	local W = grid.W
	local hx, hy = floor(p.x), floor(p.y)
	local here = hy * W + hx
	local path, pn = b.path, b.pathN
	local i = b.pathIdx
	if i > pn or path[i] ~= here then
		if i < pn and path[i + 1] == here then
			i += 1; b.pathIdx = i
		else
			i = nil
			for k = 1, pn do if path[k] == here then i = k; b.pathIdx = k; break end end
		end
	end
	local next = i and (i < pn and path[i + 1] or here) or here
	local mx, my = hx + 0.5, hy + 0.5
	local tol = s.speed * TICK * 0.55
	if tol < 0.12 then tol = 0.12 end
	if next == here then
		local x, y = mx - p.x, my - p.y
		if p.go == 0 then
			local dx = abs(x) < tol and 0 or (x > 0 and 1 or -1)
			if dx ~= 0 then return dx, 0 end
			return 0, abs(y) < tol and 0 or (y > 0 and 1 or -1)
		end
		local roll = s.speed * p.go * p.go * R.SLOW_DOWN * 0.5
		local cw = cos(p.angle)
		local limX = ((cw > 0 and x > 0) or (cw < 0 and x < 0)) and (roll > tol and roll or tol) or tol
		local dx = abs(x) < limX and 0 or (x > 0 and 1 or -1)
		if dx ~= 0 then return dx, 0 end
		local sw = sin(p.angle)
		local limY = ((sw > 0 and y > 0) or (sw < 0 and y < 0)) and (roll > tol and roll or tol) or tol
		return 0, abs(y) < limY and 0 or (y > 0 and 1 or -1)
	end
	local across = next - here == 1 or next - here == -1
	local off = across and my - p.y or mx - p.x
	if abs(off) > tol then
		if across then return 0, off > 0 and 1 or -1 else return off > 0 and 1 or -1, 0 end
	end
	if across then return next > here and 1 or -1, 0 end
	return 0, next > here and 1 or -1
end

-- ---- shooting (exact 2D DDA raycasting) ----

function Crew:burned(bomb)
	local m = self.m
	local grid, map, bombs, mapGen = m.grid, m.map, m.bombs, m.mapGen
	self.burnedCur += 1
	local st = self.burnedCur
	local burnedSt, chain = self.burnedSt, self.burnedChain
	chain[1] = bomb
	local head, tail = 1, 1
	local nBombs = #bombs
	while head <= tail do
		local cur = chain[head]
		head += 1
		local cells, nCells = bombBlast(grid, map, mapGen, cur)
		for i = 1, nCells do burnedSt[cells[i] + 1] = st end
		for i = 1, nBombs do
			local o = bombs[i]
			if burnedSt[o.cell + 1] == st then
				local seen = false
				for j = 1, tail do if chain[j] == o then seen = true; break end end
				if not seen then tail += 1; chain[tail] = o end
			end
		end
	end
	return st
end

function Crew:prepSights(p, nFoes)
	local m = self.m
	local grid, map, speed, bombs = m.grid, m.map, m.settings.speed, m.bombs
	local W, H = grid.W, grid.H
	local foes = self.foes
	local fX, fY, fVX, fVY, fStop, fShield = self.fX, self.fY, self.fVX, self.fVY, self.fStop, self.fShield
	local px, py = p.x, p.y
	local nNear = 0
	for i = 1, nFoes do
		local f = foes[i]
		local dx, dy = f.x - px, f.y - py
		if dx * dx + dy * dy <= MAX_SHOT_RANGE2 then
			nNear += 1
			fX[nNear] = f.x; fY[nNear] = f.y
			local sp = speed * f.go
			fShield[nNear] = f.shield
			if sp < 0.01 then
				fVX[nNear], fVY[nNear], fStop[nNear] = 0, 0, 0
			else
				local vx, vy = cos(f.angle) * sp, sin(f.angle) * sp
				fVX[nNear], fVY[nNear] = vx, vy
				local ex, ey = f.x + vx * DRIVE_T, f.y + vy * DRIVE_T
				if ex >= 0 and ex < W and ey >= 0 and ey < H and map[floor(ey) * W + floor(ex)] == FLOOR then
					fStop[nNear] = DRIVE_T
				else
					local mx, my = f.x + vx * (DRIVE_T * 0.5), f.y + vy * (DRIVE_T * 0.5)
					fStop[nNear] = (mx >= 0 and mx < W and my >= 0 and my < H and map[floor(my) * W + floor(mx)] == FLOOR) and (DRIVE_T * 0.5) or 0
				end
			end
		end
	end
	local bX, bY = self.bX, self.bY
	for i = 1, #bombs do
		local c = bombs[i].cell
		bX[i] = c % W + 0.5
		bY[i] = c // W + 0.5
	end
	return nNear
end

function Crew:hits(p, aim, nNear)
	local m = self.m
	local grid, map, s, bombs = m.grid, m.map, m.settings, m.bombs
	local W, H = grid.W, grid.H
	local px, py = p.x, p.y
	local ca, sa = cos(aim), sin(aim)
	local vx, vy = ca * SHOT_SPEED, sa * SHOT_SPEED
	local sx, sy = px, py
	local bounces = SHOT_BOUNCES

	local bxTip, byTip = px + ca * BARREL, py + sa * BARREL
	local ex0 = vx > 0 and SHOT_RADIUS or (vx < 0 and -SHOT_RADIUS or 0)
	local ey0 = vy > 0 and SHOT_RADIUS or (vy < 0 and -SHOT_RADIUS or 0)
	local tx0, ty0 = bxTip + ex0, byTip + ey0
	if tx0 >= 0 and tx0 < W and ty0 >= 0 and ty0 < H
		and map[floor(py) * W + floor(tx0)] == FLOOR
		and map[floor(ty0) * W + floor(bxTip)] == FLOOR then
		sx, sy = bxTip, byTip
	else
		local bLeft = BARREL_T
		while bLeft > 1e-4 do
			local dt = bLeft < SHOT_STEP and bLeft or SHOT_STEP
			local nx = sx + vx * dt
			local ex = vx > 0 and SHOT_RADIUS or (vx < 0 and -SHOT_RADIUS or 0)
			local tx = nx + ex
			if tx < 0 or sy < 0 or tx >= W or sy >= H or map[floor(sy) * W + floor(tx)] ~= FLOOR then
				sx = 2 * (floor(tx) + (ex < 0 and 1 or 0) - ex) - nx; vx = -vx; bounces -= 1
			else sx = nx end
			local ny = sy + vy * dt
			local ey = vy > 0 and SHOT_RADIUS or (vy < 0 and -SHOT_RADIUS or 0)
			local ty = ny + ey
			if sx < 0 or ty < 0 or sx >= W or ty >= H or map[floor(ty) * W + floor(sx)] ~= FLOOR then
				sy = 2 * (floor(ty) + (ey < 0 and 1 or 0) - ey) - ny; vy = -vy; bounces -= 1
			else sy = ny end
			bLeft -= SHOT_STEP
		end
	end
	if bounces < 0 then return false end

	local fX, fY, fVX, fVY, fStop, fShield = self.fX, self.fY, self.fVX, self.fVY, self.fStop, self.fShield
	local bX, bY = self.bX, self.bY
	local nBombs = #bombs
	local friendly = s.friendly > 0
	local t0, rem = 0, SIGHT_T
	local segIdx = 0
	local invS2 = 1 / (SHOT_SPEED * SHOT_SPEED)

	while rem > 1e-4 and bounces >= 0 do
		segIdx += 1
		local cx, cy = floor(sx), floor(sy)
		local stepX, invVx, nextX
		if vx > 1e-6 then
			stepX, invVx = 1, 1 / vx
			nextX = (floor(sx + SHOT_RADIUS) + 1 - (sx + SHOT_RADIUS)) * invVx
		elseif vx < -1e-6 then
			stepX, invVx = -1, -1 / vx
			nextX = ((sx - SHOT_RADIUS) - floor(sx - SHOT_RADIUS)) * invVx
		else
			stepX, invVx, nextX = 0, huge, huge
		end
		local stepY, invVy, nextY
		if vy > 1e-6 then
			stepY, invVy = 1, 1 / vy
			nextY = (floor(sy + SHOT_RADIUS) + 1 - (sy + SHOT_RADIUS)) * invVy
		elseif vy < -1e-6 then
			stepY, invVy = -1, -1 / vy
			nextY = ((sy - SHOT_RADIUS) - floor(sy - SHOT_RADIUS)) * invVy
		else
			stepY, invVy, nextY = 0, huge, huge
		end

		local segLen, hitAxis = rem, 0
		while true do
			local tNext = nextX < nextY and nextX or nextY
			if tNext >= rem then break end
			if nextX <= nextY then
				local nx, ny = cx + stepX, floor(sy + vy * tNext)
				if nx < 0 or nx >= W or ny < 0 or ny >= H or map[ny * W + nx] ~= FLOOR then
					segLen = tNext; hitAxis = 1; break
				end
				cx = nx; nextX += invVx
			else
				local ny, nx = cy + stepY, floor(sx + vx * tNext)
				if nx < 0 or nx >= W or ny < 0 or ny >= H or map[ny * W + nx] ~= FLOOR then
					segLen = tNext; hitAxis = 2; break
				end
				cy = ny; nextY += invVy
			end
		end

		local ex, ey = sx + vx * segLen, sy + vy * segLen
		local minX = (sx < ex and sx or ex) - 0.6
		local maxX = (sx > ex and sx or ex) + 0.6
		local minY = (sy < ey and sy or ey) - 0.6
		local maxY = (sy > ey and sy or ey) + 0.6

		local bestT, bestKind, bestBomb = huge, 0, 0

		-- A friend between us and the target can stop even a bank shot.
		if friendly and p.team then
			for j = 1, #m.players do
				local mate = m.players[j]
				if mate ~= p and mate.team == p.team and mate.life == "alive" and mate.shield <= 0
					and mate.x >= minX and mate.x <= maxX and mate.y >= minY and mate.y <= maxY then
					local rx, ry = sx - mate.x, sy - mate.y
					local u = max(0, min(segLen, -(rx * vx + ry * vy) * invS2))
					local dx, dy = rx + vx * u, ry + vy * u
					if dx * dx + dy * dy < REACH2 and u < bestT then bestT = u; bestKind = 2 end
				end
			end
		end

		if friendly and segIdx > 1 and px >= minX and px <= maxX and py >= minY and py <= maxY then
			local uStart = ARM_T - t0
			if uStart < 0 then uStart = 0 end
			if uStart <= segLen then
				local rx, ry = sx - px, sy - py
				local u = -(rx * vx + ry * vy) * invS2
				if u < uStart then u = uStart elseif u > segLen then u = segLen end
				local dx, dy = rx + vx * u, ry + vy * u
				if dx * dx + dy * dy < SELF_HIT_R2 and u < bestT then bestT = u; bestKind = 2 end
			end
		end

		for j = 1, nNear do
			local stp = fStop[j]
			local tEff = t0 < stp and t0 or stp
			local fx0 = fX[j] + fVX[j] * tEff
			local fy0 = fY[j] + fVY[j] * tEff
			local mvx = t0 < stp and fVX[j] or 0
			local mvy = t0 < stp and fVY[j] or 0
			local fx1 = fx0 + mvx * segLen
			local fy1 = fy0 + mvy * segLen
			local fMinX = fx0 < fx1 and fx0 or fx1
			local fMaxX = fx0 > fx1 and fx0 or fx1
			if fMaxX >= minX and fMinX <= maxX then
				local fMinY = fy0 < fy1 and fy0 or fy1
				local fMaxY = fy0 > fy1 and fy0 or fy1
				if fMaxY >= minY and fMinY <= maxY then
					local rx, ry = sx - fx0, sy - fy0
					local rvx, rvy = vx - mvx, vy - mvy
					local den = rvx * rvx + rvy * rvy
					local u = den > 1e-6 and (-(rx * rvx + ry * rvy) / den) or 0
					if u < 0 then u = 0 elseif u > segLen then u = segLen end
					local dx, dy = rx + rvx * u, ry + rvy * u
					if dx * dx + dy * dy < REACH2 and u < bestT then
						bestT = u; bestKind = fShield[j] <= 0 and 1 or 2
					end
				end
			end
		end

		if nBombs > 0 then
			for j = 1, nBombs do
				local cx0, cy0 = bX[j], bY[j]
				if cx0 >= minX and cx0 <= maxX and cy0 >= minY and cy0 <= maxY then
					local rx, ry = sx - cx0, sy - cy0
					local u = -(rx * vx + ry * vy) * invS2
					if u < 0 then u = 0 elseif u > segLen then u = segLen end
					local hx, hy = sx + vx * u, sy + vy * u
					local dx, dy = cx0 - hx, cy0 - hy
					if dx * dx + dy * dy < BOMB_HIT_R2 and dx * vx + dy * vy > 0 and u < bestT then
						bestT = u; bestKind = 3; bestBomb = j
					end
				end
			end
		end

		if bestKind == 1 then return true
		elseif bestKind == 2 then return false
		elseif bestKind == 3 then
			local st = self:burned(bombs[bestBomb])
			local burnedSt = self.burnedSt
			if burnedSt[floor(py) * W + floor(px) + 1] == st then return false end
			for j = 1, nNear do
				if fShield[j] <= 0 and burnedSt[floor(fY[j]) * W + floor(fX[j]) + 1] == st then return true end
			end
			return false
		end

		sx, sy = ex, ey
		t0 += segLen; rem -= segLen
		if hitAxis == 1 then vx = -vx; bounces -= 1
		elseif hitAxis == 2 then vy = -vy; bounces -= 1
		else break end
	end
	return false
end

function Crew:look(p, b, nFoes)
	local skill, s = self.skill, self.m.settings
	b.shot = nil
	if s.turrets == 0 or p.reload > 0.4 or b.rest > 0 or nFoes == 0 then b.seen = 0; return end
	local nNear = self:prepSights(p, nFoes)
	if nNear == 0 then b.seen = 0; return end
	b.slip = (random() * 2 - 1) * skill.slip

	local px, py = p.x, p.y
	local fX, fY, fVX, fVY, fStop = self.fX, self.fY, self.fVX, self.fVY, self.fStop
	local i1, i2 = 0, 0
	local d1, d2 = huge, huge
	for j = 1, nNear do
		local dx, dy = fX[j] - px, fY[j] - py
		local d = dx * dx + dy * dy
		if d < d1 then i2, d2 = i1, d1; i1, d1 = j, d
		elseif d < d2 then i2, d2 = j, d end
	end

	local ways, nw = self.ways, 0
	if i1 > 0 then
		local dx, dy = fX[i1] - px, fY[i1] - py
		nw += 1; ways[nw] = atan(dy, dx)
		if fStop[i1] > 0 then
			local t = sqrt(dx * dx + dy * dy) / SHOT_SPEED
			nw += 1; ways[nw] = atan(dy + fVY[i1] * t, dx + fVX[i1] * t)
		end
	end
	if i2 > 0 then
		local dx, dy = fX[i2] - px, fY[i2] - py
		nw += 1; ways[nw] = atan(dy, dx)
		if fStop[i2] > 0 then
			local t = sqrt(dx * dx + dy * dy) / SHOT_SPEED
			nw += 1; ways[nw] = atan(dy + fVY[i2] * t, dx + fVX[i2] * t)
		end
	end
	for _ = 1, skill.angles do nw += 1; ways[nw] = random() * 2 * pi end

	for k = 1, nw do
		if self:hits(p, ways[k], nNear) then b.shot = ways[k]; break end
	end
	b.seen = b.shot == nil and 0 or b.seen + skill.lookRate
end

function Crew:point(p, b)
	local want = b.shot == nil and p.angle or b.shot + b.slip
	if want == b.aim then
		if b.shot == nil or p.reload > 0 or b.seen < self.skill.notice then return false end
	else
		local d = turn(b.aim, want)
		local most = self.skill.turn * TICK
		if abs(d) <= most then
			b.aim = want
		else
			b.aim = turn(0, b.aim + (d > 0 and most or -most))
			return false
		end
		if b.shot == nil or p.reload > 0 or b.seen < self.skill.notice then return false end
	end
	local nFoes = self:fillEnemies(p)
	local nNear = self:prepSights(p, nFoes)
	local go = nNear > 0 and self:hits(p, b.shot, nNear) or false
	b.shot = nil
	if go then b.seen = 0; b.rest = self.skill.rest * (0.5 + random()) end
	return go
end

-- ---- haunting ----

function Crew:haunt(p, b)
	local m = self.m
	local grid = m.grid
	local ix, iy = grid.inward(p.x, p.y)
	local nFoes = self:fillEnemies(p)
	if nFoes == 0 then return IDLE end
	local foes = self.foes
	local f, bestGap = nil, huge
	for i = 1, nFoes do
		local q = foes[i]
		local g = abs(ix ~= 0 and (q.y - p.y) or (q.x - p.x))
		if g < bestGap then f, bestGap = q, g end
	end
	local out = b.out
	if p.holding > 0 then
		out.dx, out.dy, out.a, out.f, out.aim = 0, 0, p.holding < b.lob, false, nil
		return out
	end
	local gap = ix ~= 0 and (f.y - p.y) or (f.x - p.x)
	local d = abs(gap) > 0.3 and sign(gap) or 0
	local mdx, mdy = 0, 0
	if ix ~= 0 then mdy = d else mdx = d end
	if p.cooldown > 0 or d ~= 0 or p.held then
		out.dx, out.dy, out.a, out.f, out.aim = mdx, mdy, false, false, nil
		return out
	end
	local depth
	if ix ~= 0 then depth = ix > 0 and f.x or grid.W - f.x else depth = iy > 0 and f.y or grid.H - f.y end
	local len = ix ~= 0 and grid.W or grid.H
	local share = (depth - 0.5) / (len - 1) + (random() * 2 - 1) * self.skill.lob
	b.lob = max(TICK, min(1, share) * R.LOB_CHARGE)
	out.dx, out.dy, out.a, out.f, out.aim = 0, 0, grid.lobTarget(p.x, p.y, b.lob, m.map) >= 0, false, nil
	return out
end
