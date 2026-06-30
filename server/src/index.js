const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const config = require('./config');
const uploadRouter = require('./routes/upload');
const { attachHub } = require('./ws/hub');

if (!fs.existsSync(config.uploadsDir)) {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
}

if (!fs.existsSync(config.tokensFile)) {
  console.warn(
    `\nNo tokens.json found at ${config.tokensFile}.\n` +
      'Mods will not be able to draw or upload until you create one ' +
      '(copy tokens.example.json and add a token per mod, or run `npm run gen-token`).\n'
  );
}

const app = express();

app.use(express.static(config.publicDir));
app.use('/uploads', express.static(config.uploadsDir));
app.use('/api', uploadRouter);

app.get('/overlay', (req, res) => {
  res.sendFile(path.join(config.publicDir, 'overlay.html'));
});

app.get('/control', (req, res) => {
  res.sendFile(path.join(config.publicDir, 'control.html'));
});

const server = http.createServer(app);
attachHub(server);

server.listen(config.port, config.host, () => {
  console.log(`Stream Control server listening on http://${config.host}:${config.port}`);
  console.log(`  Overlay (add as OBS Browser Source): http://localhost:${config.port}/overlay`);
  console.log(`  Control panel (give to a mod):       http://localhost:${config.port}/control?token=<their token>`);
});
