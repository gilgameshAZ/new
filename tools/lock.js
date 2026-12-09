// Verrouille le site : chiffre private/app.html et private/data.json avec le mot de passe.
// Usage : SITE_PW="le mot de passe" node tools/lock.js
// Ecrit index.html (page de mot de passe + site chiffré) et data.enc (données chiffrées).
// Le dossier private/ n'est jamais publié (voir .gitignore).
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const pw = process.env.SITE_PW;
if (!pw || pw.length < 16) { console.error('SITE_PW manquant ou trop court (16 caractères au moins).'); process.exit(1); }

let app = fs.readFileSync(path.join(root, 'private', 'app.html'), 'utf8');
const raw = fs.readFileSync(path.join(root, 'private', 'data.json'));
const d = JSON.parse(raw);

// Contrôle des données avant publication
const errs = [];
if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '')) errs.push('date manquante');
const seen = new Set();
(d.events || []).forEach((e, i) => {
  if (!Array.isArray(e) || e.length !== 10) return errs.push('ligne ' + i + ' : 10 champs attendus');
  const [t, c, p, v, s, en, h, pr, src] = e;
  if (!t || !v) errs.push('ligne ' + i + ' : titre ou lieu vide');
  if (!['Concert', 'Scène', 'Sport', 'Noël', 'Réveillon', 'Expo', 'Rencontre'].includes(c)) errs.push('ligne ' + i + ' : catégorie ' + c);
  if (!d.places[p]) errs.push('ligne ' + i + ' : lieu inconnu ' + p);
  if (!d.src[src]) errs.push('ligne ' + i + ' : source inconnue ' + src);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(en) || en < s) errs.push('ligne ' + i + ' : dates ' + s + ' ' + en);
  const k = t + '|' + s + '|' + p + '|' + v; if (seen.has(k)) errs.push('ligne ' + i + ' : doublon ' + t); seen.add(k);
});
Object.entries(d.places || {}).forEach(([k, p]) => { if (!(p.length === 4 && p[1] > 43.5 && p[1] < 47.5 && p[2] > -2 && p[2] < 8.5 && ['74', '73', 'ge', '33'].includes(p[3]))) errs.push('lieu ' + k + ' invalide'); });
if (errs.length) { console.error(errs.slice(0, 30).join('\n')); process.exit(1); }

// Clé des données : lue dans app.html, ou renouvelée avec NEW_DK=1
const re = /var DK="([A-Za-z0-9+/=]{40,})"/;
let m = re.exec(app);
if (!m) { console.error('Clé des données introuvable dans private/app.html'); process.exit(1); }
if (process.env.NEW_DK === '1') {
  app = app.replace(re, 'var DK="' + crypto.randomBytes(32).toString('base64') + '"');
  fs.writeFileSync(path.join(root, 'private', 'app.html'), app);
  m = re.exec(app);
}
function seal(key, buf) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  return { i: iv.toString('base64'), c: Buffer.concat([c.update(buf), c.final(), c.getAuthTag()]).toString('base64') };
}
const de = seal(Buffer.from(m[1], 'base64'), raw);
fs.writeFileSync(path.join(root, 'data.enc'), JSON.stringify({ v: 1, i: de.i, c: de.c }));
const np = path.join(root, 'private', 'NOTES.md');
if (fs.existsSync(np)) { const ne = seal(Buffer.from(m[1], 'base64'), fs.readFileSync(np)); fs.writeFileSync(path.join(root, 'notes.enc'), JSON.stringify({ v: 1, i: ne.i, c: ne.c })); }

// Page verrouillée : clé dérivée du mot de passe (PBKDF2, 600 000 tours), site chiffré en AES-256-GCM
// Le sel est conservé d'une publication à l'autre : les appareils déjà déverrouillés le restent.
// NEW_SALT=1 (ou un changement de mot de passe) redemande le mot de passe partout.
let salt = crypto.randomBytes(16);
const ip = path.join(root, 'index.html');
if (process.env.NEW_SALT !== '1' && fs.existsSync(ip)) { const pm = /var D=\{s:"([^"]+)"/.exec(fs.readFileSync(ip, 'utf8')); if (pm) salt = Buffer.from(pm[1], 'base64'); }
const key = crypto.pbkdf2Sync(Buffer.from(pw.normalize('NFC'), 'utf8'), salt, 600000, 32, 'sha256');
const pe = seal(key, Buffer.from(app, 'utf8'));
// Numéro de version : la page le compare à version.txt pour se recharger dès qu'une mise à jour est publiée.
const build = Date.now().toString(36);
const shell = fs.readFileSync(path.join(__dirname, 'shell.html'), 'utf8')
  .replace('{{S}}', salt.toString('base64')).replace('{{I}}', pe.i).replace('{{C}}', () => pe.c).replace('{{V}}', build);
fs.writeFileSync(path.join(root, 'index.html'), shell);
fs.writeFileSync(path.join(root, 'version.txt'), build + '\n');
console.log('Site verrouillé :', d.events.length, 'sorties, relevé du', d.date);
