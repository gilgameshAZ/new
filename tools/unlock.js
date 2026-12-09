// Déverrouille le site pour le modifier : recrée private/app.html et private/data.json.
// Usage : SITE_PW="le mot de passe" node tools/unlock.js
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const pw = process.env.SITE_PW;
if (!pw) { console.error('SITE_PW manquant.'); process.exit(1); }
function open(key, iv, c) {
  const b = Buffer.from(c, 'base64'), dc = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  dc.setAuthTag(b.subarray(b.length - 16));
  return Buffer.concat([dc.update(b.subarray(0, b.length - 16)), dc.final()]);
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const m = /var D=\{s:"([^"]+)",i:"([^"]+)",n:(\d+),c:"([^"]+)"\}/.exec(html);
if (!m) { console.error('index.html n\'est pas une page verrouillée.'); process.exit(1); }
let app;
try {
  const key = crypto.pbkdf2Sync(Buffer.from(pw.normalize('NFC'), 'utf8'), Buffer.from(m[1], 'base64'), +m[3], 32, 'sha256');
  app = open(key, m[2], m[4]);
} catch (e) { console.error('Mot de passe incorrect.'); process.exit(1); }
fs.mkdirSync(path.join(root, 'private'), { recursive: true });
fs.writeFileSync(path.join(root, 'private', 'app.html'), app);
const dk = /var DK="([A-Za-z0-9+/=]{40,})"/.exec(app.toString('utf8'));
const j = JSON.parse(fs.readFileSync(path.join(root, 'data.enc'), 'utf8'));
fs.writeFileSync(path.join(root, 'private', 'data.json'), open(Buffer.from(dk[1], 'base64'), j.i, j.c));
const ne = path.join(root, 'notes.enc');
if (fs.existsSync(ne)) { const n = JSON.parse(fs.readFileSync(ne, 'utf8')); fs.writeFileSync(path.join(root, 'private', 'NOTES.md'), open(Buffer.from(dk[1], 'base64'), n.i, n.c)); }
console.log('Site déverrouillé dans private/ (dossier non publié).');
