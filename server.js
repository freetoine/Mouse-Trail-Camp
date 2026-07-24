// Serveur du Parc à Curseurs : fichiers statiques + relais WebSocket.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.join(PUBLIC_DIR, path.normalize(urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); res.end('Interdit'); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Introuvable'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });

// État partagé du monde, pour que les nouveaux arrivants voient la même chose.
const world = {
  crystal: false,     // cristal magique activé ?
  chest: false,       // coffre au trésor ouvert ?
  fire: 0,            // intensité du feu de camp 0..3
  flags: {}           // id de mât -> couleur du drapeau hissé
};

const players = new Map(); // id -> { ws, x, y, color, name, hat, glasses }
let nextId = 1;

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(msg, exceptId) {
  const raw = JSON.stringify(msg);
  for (const [id, p] of players) {
    if (id !== exceptId && p.ws.readyState === p.ws.OPEN) p.ws.send(raw);
  }
}

wss.on('connection', (ws) => {
  const id = nextId++;
  players.set(id, { ws, x: -100, y: -100, color: '#ff5533', name: '', hat: '', glasses: '' });

  // Bienvenue : son id, l'état du monde et les joueurs déjà présents.
  send(ws, {
    t: 'welcome',
    id,
    world,
    players: [...players.entries()]
      .filter(([pid]) => pid !== id)
      .map(([pid, p]) => ({ id: pid, x: p.x, y: p.y, color: p.color, name: p.name, hat: p.hat, glasses: p.glasses }))
  });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const p = players.get(id);
    if (!p) return;

    switch (msg.t) {
      case 'hello': // couleur / pseudo / accessoires, initial ou mis à jour
        p.color = String(msg.color || p.color).slice(0, 20);
        p.name = String(msg.name || '').slice(0, 16);
        p.hat = String(msg.hat || '').slice(0, 12);
        p.glasses = String(msg.glasses || '').slice(0, 12);
        broadcast({ t: 'meta', id, color: p.color, name: p.name, hat: p.hat, glasses: p.glasses }, id);
        break;
      case 'move':
        p.x = +msg.x; p.y = +msg.y;
        broadcast({ t: 'move', id, x: p.x, y: p.y }, id);
        break;
      case 'evt': { // interaction avec le décor, relayée à tous
        const name = String(msg.name || '');
        if (name === 'fire') world.fire = Math.max(0, Math.min(3, +msg.level || 0));
        else if (name === 'crystal') world.crystal = !!msg.on;
        else if (name === 'chest') world.chest = !!msg.open;
        else if (name === 'flag') world.flags[String(msg.id).slice(0, 8)] = String(msg.color).slice(0, 20);
        // firework, bell, tent, well, mill : transitoires, pas d'état à garder
        broadcast({ t: 'evt', id, ...msg }, id);
        break;
      }
    }
  });

  ws.on('close', () => {
    players.delete(id);
    broadcast({ t: 'leave', id });
  });
});

server.listen(PORT, () => {
  console.log(`Parc à Curseurs ouvert sur http://localhost:${PORT}`);
});
