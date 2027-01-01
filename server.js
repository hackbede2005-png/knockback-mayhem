const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const {
  GameEngine,
  MAPS,
  WEAPONS,
  PERKS,
  BOT_DIFFICULTIES,
  CHARACTER_PRESETS,
  CAMPAIGN_STAGES,
  buildCampaignMatchConfig,
  resolveWeaponId
} = require('./shared/engine.js');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const SHARED_DIR = path.join(__dirname, 'shared');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg'
};

const PULSE_KEYS = ['jump', 'shoot', 'bomb', 'skill', 'swap', 'slot1', 'slot2'];

function getLanUrls() {
  const urls = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${PORT}`);
      }
    }
  }
  return urls;
}

const rooms = new Map();
const connectedClients = new Set();
let nextClientId = 1;

function getCampaignStageById(id) {
  const sid = Math.max(1, Math.min(10, Number(id) || 1));
  return CAMPAIGN_STAGES.find((s) => s.id === sid) || CAMPAIGN_STAGES[0];
}

function getPublicRoomsList() {
  const list = [];
  for (const room of rooms.values()) {
    const host = room.members.find((m) => m.id === room.hostId) || room.members[0];
    const st = getCampaignStageById(room.campaignStageId || 1);
    list.push({
      code: room.code,
      hostName: host ? host.name : 'Host',
      mode: room.mode,
      campaignStageId: room.campaignStageId || 1,
      stageName: st ? st.name : '',
      mapId: room.mapId,
      stocks: room.stocks,
      memberCount: room.members.length,
      maxMembers: 4,
      inGame: !!room.inGame
    });
  }
  return list;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // CORS headers so Cloudflare Pages frontend can call /api/rooms & /api/info cross-origin
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, clients: connectedClients.size }));
    return;
  }

  if (urlPath === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ port: PORT, lanUrls: getLanUrls() }));
    return;
  }

  if (urlPath === '/api/rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ rooms: getPublicRoomsList() }));
    return;
  }

  let filePath;
  if (urlPath === '/' || urlPath === '/index.html') {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  } else if (urlPath.startsWith('/shared/')) {
    filePath = path.join(SHARED_DIR, path.basename(urlPath));
  } else {
    filePath = path.join(PUBLIC_DIR, path.normalize(urlPath).replace(/^(\.\.[/\\])+/, ''));
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, perMessageDeflate: false });

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? randomRoomCode() : code;
}

function sendJson(ws, data) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

function broadcastRoom(room, data) {
  const payload = JSON.stringify(data);
  for (const member of room.members) {
    if (member.ws.readyState === 1) {
      member.ws.send(payload);
    }
  }
}

function broadcastRoomsListToIdle() {
  const payload = JSON.stringify({ type: 'rooms_list', rooms: getPublicRoomsList() });
  for (const c of connectedClients) {
    if (!c.roomCode && c.ws.readyState === 1) {
      c.ws.send(payload);
    }
  }
}

function sanitizeAllowedWeapons(val) {
  if (!Array.isArray(val) || val.length === 0) return null;
  const valid = val.filter((id) => WEAPONS[id] && WEAPONS[id].category === 'primary');
  return valid.length > 0 ? valid : null;
}

function sanitizeDifficulty(val) {
  return BOT_DIFFICULTIES[val] ? val : 'normal';
}

function sanitizeRoomMode(val) {
  if (val === 'tdm' || val === 'campaign') return val;
  return 'ffa';
}

function getRoomSummary(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    mapId: room.mapId,
    stocks: room.stocks,
    botCount: room.botCount,
    mode: room.mode,
    campaignStageId: room.campaignStageId || 1,
    mirrored: room.mirrored,
    cratesEnabled: room.cratesEnabled,
    allowedWeapons: room.allowedWeapons,
    botDifficulty: room.botDifficulty,
    bombsOnly: room.bombsOnly,
    lowGravAll: room.lowGravAll,
    startDamage: room.startDamage,
    fastCrates: room.fastCrates,
    inGame: room.inGame,
    members: room.members.map((m, idx) => ({
      id: m.id,
      name: m.name,
      color: m.color || CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length].color,
      hat: m.hat || CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length].hat,
      shirt: m.shirt || CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length].shirt,
      face: m.face || CHARACTER_PRESETS[idx % CHARACTER_PRESETS.length].face,
      perk: m.perk || 'none',
      team: m.team || 0,
      meleeWeapon: m.meleeWeapon,
      pistolWeapon: m.pistolWeapon,
      ready: !!m.ready,
      pingMs: m.pingMs || 0,
      isHost: m.id === room.hostId
    }))
  };
}

function startRoomMatch(room) {
  let engineOpts;
  let roster;

  if (room.mode === 'campaign') {
    const stId = Math.max(1, Math.min(10, Number(room.campaignStageId) || 1));
    const st = getCampaignStageById(stId);
    room.campaignStageId = st.id;
    room.mapId = st.mapId;
    const cfg = buildCampaignMatchConfig(st.id, room.members);
    engineOpts = cfg.engineOpts;
    roster = cfg.roster;
  } else {
    roster = [];
    const maxBots = Math.max(0, Math.min(room.botCount, 4 - room.members.length));
    const willHaveBots = maxBots > 0 || room.members.length < 2;

    room.members.forEach((m, idx) => {
      const defaultTeam = room.mode === 'tdm'
        ? (willHaveBots ? 1 : (idx % 2) + 1)
        : 0;
      roster.push({
        id: m.id,
        name: m.name,
        isBot: false,
        color: m.color,
        hat: m.hat,
        hatColor: m.hatColor,
        shirt: m.shirt,
        face: m.face,
        perk: m.perk || 'none',
        team: m.team > 0 ? m.team : defaultTeam,
        meleeWeapon: m.meleeWeapon,
        pistolWeapon: m.pistolWeapon
      });
    });

    for (let i = 0; i < maxBots; i++) {
      roster.push({
        id: `bot_${i + 1}`,
        name: `AI ${i + 1}`,
        isBot: true,
        difficulty: room.botDifficulty,
        team: room.mode === 'tdm' ? 2 : 0
      });
    }
    if (roster.length < 2) {
      roster.push({
        id: 'bot_1',
        name: 'AI 1',
        isBot: true,
        difficulty: room.botDifficulty,
        team: room.mode === 'tdm' ? 2 : 0
      });
    }

    engineOpts = {
      mapId: room.mapId,
      stocks: room.stocks,
      mode: room.mode,
      mirrored: room.mirrored,
      cratesEnabled: room.cratesEnabled,
      allowedWeapons: room.allowedWeapons,
      botDifficulty: room.botDifficulty,
      bombsOnly: room.bombsOnly,
      lowGravAll: room.lowGravAll,
      startDamage: room.startDamage,
      fastCrates: room.fastCrates
    };
  }

  room.engine = new GameEngine(engineOpts);
  room.engine.reset(roster, engineOpts);
  room.inGame = true;
  room.tickCount = 0;
  room.pendingEvents = [];
  room.latestInputs = Object.create(null);
  room.pulseLatches = Object.create(null);

  broadcastRoom(room, {
    type: 'match_started',
    room: getRoomSummary(room),
    platforms: room.engine.platforms
  });
  broadcastRoomsListToIdle();
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  client.ready = false;
  if (!room) return;

  if (room.inGame && room.engine) {
    const fighter = room.engine.players.find((pl) => pl.id === client.id);
    if (fighter) {
      fighter.stocks = 0;
      fighter.alive = false;
    }
    room.engine.pushKillFeed(`${client.name} đã rời trận`);
  }

  if (room.latestInputs) delete room.latestInputs[client.id];
  if (room.pulseLatches) delete room.pulseLatches[client.id];

  room.members = room.members.filter((m) => m.id !== client.id);
  if (room.members.length === 0) {
    rooms.delete(room.code);
    broadcastRoomsListToIdle();
    return;
  }

  const wasHost = room.hostId === client.id;
  if (wasHost) {
    room.hostId = room.members[0].id;
    broadcastRoom(room, {
      type: 'host_migrated',
      newHostId: room.hostId,
      newHostName: room.members[0].name,
      room: getRoomSummary(room)
    });
  }
  broadcastRoom(room, { type: 'room_update', room: getRoomSummary(room) });
  broadcastRoomsListToIdle();
}

wss.on('connection', (ws) => {
  // Disable Nagle's algorithm for instant low-latency WebSocket packets (kills 40-200ms TCP buffering)
  if (ws._socket && typeof ws._socket.setNoDelay === 'function') {
    ws._socket.setNoDelay(true);
  }
  const client = {
    id: `p_${nextClientId++}`,
    name: `Player ${nextClientId - 1}`,
    ws,
    roomCode: null,
    perk: 'none',
    team: 0,
    ready: false,
    pingMs: 0
  };
  connectedClients.add(client);

  sendJson(ws, { type: 'welcome', clientId: client.id });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      if (Number.isFinite(msg.rtt)) {
        client.pingMs = Math.max(0, Math.min(999, Math.round(msg.rtt)));
      }
      sendJson(ws, { type: 'pong', t: msg.t });
      return;
    }

    if (msg.type === 'list_rooms') {
      sendJson(ws, { type: 'rooms_list', rooms: getPublicRoomsList() });
      return;
    }

    if (msg.type === 'create_room') {
      leaveCurrentRoom(client);
      const name = String(msg.name || '').trim().slice(0, 16) || 'Player 1';
      client.name = name;
      client.meleeWeapon = resolveWeaponId(msg.meleeWeapon, 'melee', 'mel_dragon_fang');
      client.pistolWeapon = resolveWeaponId(msg.pistolWeapon, 'pistol', 'pis_dragon_head');
      client.perk = PERKS[msg.perk] ? msg.perk : 'none';
      client.team = Number(msg.team) > 0 ? Number(msg.team) : 0;
      client.color = msg.color || null;
      client.hat = msg.hat || undefined;
      client.hatColor = msg.hatColor || null;
      client.shirt = msg.shirt || undefined;
      client.face = msg.face || undefined;
      client.ready = true;

      const mode = sanitizeRoomMode(msg.mode);
      const campaignStageId = Math.max(1, Math.min(10, Number(msg.campaignStageId) || 1));
      const stageMapId = mode === 'campaign' ? getCampaignStageById(campaignStageId).mapId : null;

      const code = randomRoomCode();
      const room = {
        code,
        hostId: client.id,
        mapId: stageMapId || (MAPS[msg.mapId] ? msg.mapId : 'sakura'),
        stocks: Math.max(1, Math.min(10, Number(msg.stocks) || 5)),
        botCount: Math.max(0, Math.min(3, Number(msg.botCount ?? 1))),
        mode,
        campaignStageId,
        mirrored: !!msg.mirrored,
        cratesEnabled: msg.cratesEnabled !== false,
        allowedWeapons: sanitizeAllowedWeapons(msg.allowedWeapons),
        botDifficulty: sanitizeDifficulty(msg.botDifficulty),
        bombsOnly: !!msg.bombsOnly,
        lowGravAll: !!msg.lowGravAll,
        startDamage: Math.max(0, Math.min(280, Number(msg.startDamage) || 0)),
        fastCrates: !!msg.fastCrates,
        inGame: false,
        members: [client],
        engine: null,
        tickCount: 0,
        latestInputs: Object.create(null),
        pulseLatches: Object.create(null)
      };
      rooms.set(code, room);
      client.roomCode = code;
      sendJson(ws, { type: 'room_joined', room: getRoomSummary(room) });
      broadcastRoomsListToIdle();
      return;
    }

    if (msg.type === 'join_room') {
      leaveCurrentRoom(client);
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', message: `Không tìm thấy phòng "${code}"` });
        return;
      }
      if (room.members.length >= 4) {
        sendJson(ws, { type: 'error', message: 'Phòng đã đủ 4 người chơi!' });
        return;
      }
      if (room.inGame) {
        sendJson(ws, { type: 'error', message: 'Phòng đang trong trận, chờ hết ván nhé!' });
        return;
      }
      client.name = String(msg.name || '').trim().slice(0, 16) || `Player ${room.members.length + 1}`;
      client.meleeWeapon = resolveWeaponId(msg.meleeWeapon, 'melee', 'mel_jungle_survival');
      client.pistolWeapon = resolveWeaponId(msg.pistolWeapon, 'pistol', 'pis_frost_icicle');
      client.perk = PERKS[msg.perk] ? msg.perk : 'none';
      client.team = Number(msg.team) > 0 ? Number(msg.team) : 0;
      client.color = msg.color || null;
      client.hat = msg.hat || undefined;
      client.hatColor = msg.hatColor || null;
      client.shirt = msg.shirt || undefined;
      client.face = msg.face || undefined;
      client.ready = false;

      room.members.push(client);
      client.roomCode = code;
      sendJson(ws, { type: 'room_joined', room: getRoomSummary(room) });
      broadcastRoom(room, { type: 'room_update', room: getRoomSummary(room) });
      broadcastRoomsListToIdle();
      return;
    }

    if (msg.type === 'leave_room') {
      leaveCurrentRoom(client);
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;

    if (msg.type === 'set_ready' && !room.inGame) {
      client.ready = !!msg.ready;
      broadcastRoom(room, { type: 'room_update', room: getRoomSummary(room) });
      return;
    }

    if (msg.type === 'update_member' && !room.inGame) {
      if (msg.meleeWeapon) client.meleeWeapon = resolveWeaponId(msg.meleeWeapon, 'melee', client.meleeWeapon);
      if (msg.pistolWeapon) client.pistolWeapon = resolveWeaponId(msg.pistolWeapon, 'pistol', client.pistolWeapon);
      if (msg.perk && PERKS[msg.perk]) client.perk = msg.perk;
      if (msg.team != null) client.team = Math.max(0, Math.min(4, Number(msg.team) || 0));
      if (msg.color) client.color = msg.color;
      if (msg.hat !== undefined) client.hat = msg.hat;
      if (msg.shirt !== undefined) client.shirt = msg.shirt;
      if (msg.face !== undefined) client.face = msg.face;
      if (msg.ready !== undefined) client.ready = !!msg.ready;
      broadcastRoom(room, { type: 'room_update', room: getRoomSummary(room) });
      return;
    }

    if (msg.type === 'update_room' && room.hostId === client.id && !room.inGame) {
      if (msg.mode != null) room.mode = sanitizeRoomMode(msg.mode);
      if (msg.campaignStageId != null) {
        room.campaignStageId = Math.max(1, Math.min(10, Number(msg.campaignStageId) || 1));
      }
      if (room.mode === 'campaign') {
        room.mapId = getCampaignStageById(room.campaignStageId || 1).mapId;
      } else if (MAPS[msg.mapId]) {
        room.mapId = msg.mapId;
      }
      if (msg.stocks != null) room.stocks = Math.max(1, Math.min(10, Number(msg.stocks) || 5));
      if (msg.botCount != null) room.botCount = Math.max(0, Math.min(3, Number(msg.botCount) || 0));
      if (msg.mirrored != null) room.mirrored = !!msg.mirrored;
      if (msg.cratesEnabled != null) room.cratesEnabled = !!msg.cratesEnabled;
      if ('allowedWeapons' in msg) room.allowedWeapons = sanitizeAllowedWeapons(msg.allowedWeapons);
      if (msg.botDifficulty != null) room.botDifficulty = sanitizeDifficulty(msg.botDifficulty);
      if (msg.bombsOnly != null) room.bombsOnly = !!msg.bombsOnly;
      if (msg.lowGravAll != null) room.lowGravAll = !!msg.lowGravAll;
      if (msg.startDamage != null) room.startDamage = Math.max(0, Math.min(280, Number(msg.startDamage) || 0));
      if (msg.fastCrates != null) room.fastCrates = !!msg.fastCrates;
      broadcastRoom(room, { type: 'room_update', room: getRoomSummary(room) });
      broadcastRoomsListToIdle();
      return;
    }

    if (msg.type === 'start_game' && room.hostId === client.id) {
      startRoomMatch(room);
      return;
    }

    if (msg.type === 'next_campaign_stage' && room.hostId === client.id) {
      room.mode = 'campaign';
      room.campaignStageId = msg.campaignStageId
        ? Math.max(1, Math.min(10, Number(msg.campaignStageId)))
        : Math.min(10, (room.campaignStageId || 1) + 1);
      room.mapId = getCampaignStageById(room.campaignStageId).mapId;
      startRoomMatch(room);
      return;
    }

    if (msg.type === 'back_to_lobby' && room.hostId === client.id) {
      room.inGame = false;
      room.engine = null;
      broadcastRoom(room, { type: 'room_update', room: getRoomSummary(room) });
      broadcastRoomsListToIdle();
      return;
    }

    if (msg.type === 'input' && room.inGame && room.engine) {
      const inp = msg.input || {};
      if (!room.latestInputs) room.latestInputs = Object.create(null);
      if (!room.pulseLatches) room.pulseLatches = Object.create(null);
      room.latestInputs[client.id] = inp;
      let latch = room.pulseLatches[client.id];
      if (!latch) {
        latch = { jump: false, shoot: false, bomb: false, skill: false, swap: false, slot1: false, slot2: false };
        room.pulseLatches[client.id] = latch;
      }
      for (let i = 0; i < PULSE_KEYS.length; i++) {
        const k = PULSE_KEYS[i];
        if (inp[k]) latch[k] = true;
      }
    }
  });

  ws.on('close', () => {
    connectedClients.delete(client);
    leaveCurrentRoom(client);
  });
});

// Drift-free 60Hz simulation tick with 144Hz-safe pulse latching + 60Hz lean snapshot broadcast
const TICK_DT = 1 / 60;
const TICK_MS = 1000 / 60;
const mergedInputScratch = {
  left: false, right: false, jump: false, down: false,
  shoot: false, bomb: false, skill: false, slot1: false, slot2: false, swap: false
};

let lastServerTickMs = Date.now();
let serverAccumMs = 0;

function stepAllRoomsOnce() {
  for (const room of rooms.values()) {
    if (!room.inGame || !room.engine) continue;

    // Apply latest + OR-latched pulse inputs before stepping 60Hz engine
    for (let i = 0; i < room.members.length; i++) {
      const m = room.members[i];
      const latest = room.latestInputs && room.latestInputs[m.id];
      const latch = room.pulseLatches && room.pulseLatches[m.id];
      if (latest || latch) {
        mergedInputScratch.left = !!(latest && latest.left);
        mergedInputScratch.right = !!(latest && latest.right);
        mergedInputScratch.down = !!(latest && latest.down);
        mergedInputScratch.jump = !!((latest && latest.jump) || (latch && latch.jump));
        mergedInputScratch.shoot = !!((latest && latest.shoot) || (latch && latch.shoot));
        mergedInputScratch.bomb = !!((latest && latest.bomb) || (latch && latch.bomb));
        mergedInputScratch.skill = !!((latest && latest.skill) || (latch && latch.skill));
        mergedInputScratch.swap = !!((latest && latest.swap) || (latch && latch.swap));
        mergedInputScratch.slot1 = !!((latest && latest.slot1) || (latch && latch.slot1));
        mergedInputScratch.slot2 = !!((latest && latest.slot2) || (latch && latch.slot2));
        room.engine.setInput(m.id, mergedInputScratch);
        if (latch) {
          for (let k = 0; k < PULSE_KEYS.length; k++) latch[PULSE_KEYS[k]] = false;
        }
      }
    }

    room.engine.step(TICK_DT);
    room.tickCount += 1;
    const evts = room.engine.consumeEvents();
    if (evts.length > 0) {
      if (!room.pendingEvents) room.pendingEvents = [];
      for (let i = 0; i < evts.length; i++) room.pendingEvents.push(evts[i]);
    }
    // Broadcast at full 60Hz for butter-smooth low-latency online gameplay
    broadcastRoom(room, {
      type: 'state',
      snapshot: room.engine.getSnapshot(room.tickCount <= 4),
      events: room.pendingEvents || []
    });
    room.pendingEvents = [];
  }
}

setInterval(() => {
  const nowMs = Date.now();
  const delta = Math.min(100, Math.max(0, nowMs - lastServerTickMs));
  lastServerTickMs = nowMs;
  serverAccumMs += delta;
  let steps = 0;
  while (serverAccumMs >= TICK_MS && steps < 3) {
    stepAllRoomsOnce();
    serverAccumMs -= TICK_MS;
    steps++;
  }
  if (serverAccumMs > TICK_MS * 3) serverAccumMs = 0;
}, 8);

server.listen(PORT, '0.0.0.0', () => {
  console.log('===============================================');
  console.log('  KNOCKBACK MAYHEM SERVER IS RUNNING!');
  console.log(`  Local: http://localhost:${PORT}`);
  const lans = getLanUrls();
  if (lans.length > 0) {
    lans.forEach((u) => console.log(`  LAN:   ${u}`));
  }
  console.log('===============================================');
});
