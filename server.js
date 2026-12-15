// Most Likely To — local multiplayer server. No installs needed: just Node.js.
// Run:  node server.js     then open the address it prints on each phone (same Wi-Fi).
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const state = { players: {}, game: null };
const clients = new Set();

function broadcast() {
  const msg = 'data: ' + JSON.stringify(state) + '\n\n';
  for (const res of clients) res.write(msg);
}

function apply({ path: p, data, merge, del }) {
  if (typeof p !== 'string') return false;
  const [col, id] = p.split('/');
  if (col === 'players' && id) {
    if (del) delete state.players[id];
    else state.players[id] = merge ? { ...(state.players[id] || {}), ...data } : data;
    return true;
  }
  if (col === 'game') {
    state.game = merge ? { ...(state.game || {}), ...data } : data;
    return true;
  }
  return false;
}

const server = http.createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('data: ' + JSON.stringify(state) + '\n\n');
    clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => { clearInterval(ping); clients.delete(res); });
    return;
  }
  if (req.url === '/api' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try {
        if (!apply(JSON.parse(body))) throw new Error('bad path');
        broadcast();
        res.writeHead(200).end('ok');
      } catch (e) { res.writeHead(400).end('bad request'); }
    });
    return;
  }
  if (req.url === '/' || req.url.startsWith('/?')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(__dirname, 'public', 'index.html')).pipe(res);
    return;
  }
  res.writeHead(404).end('not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\nMost Likely To is running!\n');
  console.log('On this computer:  http://localhost:' + PORT);
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || [])
      if (a.family === 'IPv4' && !a.internal) console.log('On phones (same Wi-Fi):  http://' + a.address + ':' + PORT);
  console.log('\nKeep this window open while you play. Press Ctrl+C to stop.\n');
});
