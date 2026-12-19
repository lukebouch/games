-- A WebSocket client on the Playdate's own TCP connection, which has no WebSockets of its own. Text messages only, and
-- never split: all the server sends. Everything happens in poll(), called once a frame from playdate.update().

local net <const> = playdate.network

WS = {}
WS.__index = WS

local B64 <const> = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
local function base64(s)
	local out = {}
	for i = 1, #s, 3 do
		local a, b, c = s:byte(i, i + 2)
		local n = (a << 16) | ((b or 0) << 8) | (c or 0)
		local k = #out
		out[k + 1] = B64:sub((n >> 18) + 1, (n >> 18) + 1)
		out[k + 2] = B64:sub(((n >> 12) & 63) + 1, ((n >> 12) & 63) + 1)
		out[k + 3] = b and B64:sub(((n >> 6) & 63) + 1, ((n >> 6) & 63) + 1) or "="
		out[k + 4] = c and B64:sub((n & 63) + 1, (n & 63) + 1) or "="
	end
	return table.concat(out)
end

local function randomBytes(n)
	local t = {}
	for i = 1, n do t[i] = string.char(math.random(0, 255)) end
	return table.concat(t)
end

-- `handlers`: onOpen(), onMessage(text), onClose(why). Call open() from playdate.update(), never from a button callback:
-- the first time, the Playdate stops to ask whether the game may go online.
function WS.new(host, port, ssl, path, handlers)
	return setmetatable({ host = host, port = port, ssl = ssl, path = path, on = handlers, state = "closed", buf = "" }, WS)
end

function WS:open()
	self.state = "connecting"
	self.buf = ""
	self.since = playdate.getCurrentTimeMilliseconds()
	local tcp = net.tcp.new(self.host, self.port, self.ssl, "to play Boom Party with your friends")
	if not tcp then return self:fail("Not allowed to go online. Allow it in Settings > Permissions.") end
	self.tcp = tcp
	tcp:setConnectTimeout(10)
	tcp:setConnectionClosedCallback(function() if self.tcp == tcp then self:fail("The server closed the connection.") end end)
	tcp:open(function(ok, err)
		if self.tcp ~= tcp then return end
		if not ok then return self:fail("Couldn't reach " .. self.host .. ": " .. tostring(err)) end
		self.state = "handshake"
		local hostHeader = self.host
		if (self.ssl and self.port ~= 443) or (not self.ssl and self.port ~= 80) then hostHeader = hostHeader .. ":" .. self.port end
		self:write(table.concat({
			"GET " .. self.path .. " HTTP/1.1",
			"Host: " .. hostHeader,
			"Upgrade: websocket",
			"Connection: Upgrade",
			"Sec-WebSocket-Key: " .. base64(randomBytes(16)),
			"Sec-WebSocket-Version: 13",
			"User-Agent: Playdate Boom Party",
			"", "",
		}, "\r\n"))
	end)
end

function WS:fail(why)
	local was = self.state
	self:shut()
	if was ~= "closed" and self.on.onClose then self.on.onClose(why) end
end

-- Closes it without saying why: nobody is told.
function WS:shut()
	self.state = "closed"
	local tcp = self.tcp
	self.tcp = nil
	if tcp then tcp:close() end
end

function WS:write(data)
	local ok, err = self.tcp:write(data)
	if not ok then self:fail("Lost the connection: " .. tostring(err)) end
	return ok
end

-- One frame from the Playdate, which must be masked, though what with matters to nobody here.
local function frame(op, payload)
	local n = #payload
	local head
	if n < 126 then head = string.char(0x80 | op, 0x80 | n)
	elseif n < 65536 then head = string.char(0x80 | op, 0x80 | 126, n >> 8, n & 255)
	else head = string.char(0x80 | op, 0x80 | 127, 0, 0, 0, 0, (n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255) end
	local key = { math.random(0, 255), math.random(0, 255), math.random(0, 255), math.random(0, 255) }
	local out = {}
	for i = 1, n do out[i] = string.char(payload:byte(i) ~ key[((i - 1) & 3) + 1]) end
	return head .. string.char(key[1], key[2], key[3], key[4]) .. table.concat(out)
end

-- Bytes handed to the Wi-Fi but not yet sent.
function WS:pending()
	return self.tcp and self.state == "open" and self.tcp:getSentBytesPending() or 0
end
function WS:busy() return self:pending() > 0 end

function WS:send(text)
	if self.state ~= "open" then return false end
	return self:write(frame(1, text))
end

-- Reads whatever has arrived, and hands on each whole message.
-- How long connecting may take, the handshake included, before it gives up rather than wait for good.
local GIVE_UP <const> = 15000

function WS:poll()
	if (self.state == "connecting" or self.state == "handshake") and playdate.getCurrentTimeMilliseconds() - self.since > GIVE_UP then
		return self:fail("No answer from " .. self.host .. ". Try again.")
	end
	local tcp = self.tcp
	if not tcp or (self.state ~= "handshake" and self.state ~= "open") then return end
	local n = tcp:getBytesAvailable()
	if n and n > 0 then
		local data = tcp:read(n)
		if data then self.buf = self.buf .. data; self.got = (self.got or 0) + #data end
	end
	if self.state == "handshake" then
		local stop = self.buf:find("\r\n\r\n", 1, true)
		if not stop then return end
		local status = self.buf:match("^HTTP/1%.1 (%d+)")
		if status ~= "101" then return self:fail("The server said no (" .. tostring(status) .. "). Is it up to date?") end
		self.buf = self.buf:sub(stop + 4)
		self.state = "open"
		if self.on.onOpen then self.on.onOpen() end
	end
	self:frames()
end

function WS:frames()
	local buf, at = self.buf, 1
	while self.state == "open" do
		local b1, b2 = buf:byte(at, at + 1)
		if not b2 then break end
		local op, len, p = b1 & 15, b2 & 127, at + 2
		if len == 126 then
			local h, l = buf:byte(p, p + 1)
			if not l then break end
			len, p = (h << 8) | l, p + 2
		elseif len == 127 then
			if #buf < p + 7 then break end
			len = 0
			for i = 0, 7 do len = (len << 8) | buf:byte(p + i) end
			p = p + 8
		end
		local mask
		if b2 & 128 ~= 0 then
			if #buf < p + 3 then break end
			mask = { buf:byte(p, p + 3) }
			p = p + 4
		end
		if #buf < p + len - 1 then break end
		local payload = buf:sub(p, p + len - 1)
		at = p + len
		if mask then
			local out = {}
			for i = 1, len do out[i] = string.char(payload:byte(i) ~ mask[((i - 1) & 3) + 1]) end
			payload = table.concat(out)
		end
		if op == 1 then
			if self.on.onMessage then self.on.onMessage(payload) end
		elseif op == 8 then
			local why = len > 2 and payload:sub(3) or ""
			return self:fail(why ~= "" and why or "The server closed the connection.")
		elseif op == 9 then
			self:write(frame(10, payload)) -- the server checks every 10 seconds that it's still there
		end
	end
	if self.buf == buf then self.buf = buf:sub(at) end
end

function WS:close()
	if self.state == "open" then self:write(frame(8, string.char(3, 232))) end
	self:shut()
end
