// Datenbank (SQLite, in Node eingebaut). Eine Datei: data/rasp.db. Preise in ganzen Rappen.
import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
export const WURZEL = path.join(import.meta.dirname, '..');
export const DATEN = process.env.RASP_DATEN ? path.resolve(process.env.RASP_DATEN) : path.join(WURZEL, 'data');
fs.mkdirSync(path.join(DATEN, 'bilder'), { recursive: true });
export const db = new DatabaseSync(path.join(DATEN, 'rasp.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS einstellung(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS produkt(id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, art TEXT NOT NULL CHECK(art IN('case','extra')), name_de TEXT NOT NULL, name_en TEXT NOT NULL, text_de TEXT NOT NULL DEFAULT '', text_en TEXT NOT NULL DEFAULT '', preis INTEGER NOT NULL CHECK(preis>=0), bestand INTEGER NOT NULL DEFAULT 0 CHECK(bestand>=0), warnung INTEGER NOT NULL DEFAULT 3, aktiv INTEGER NOT NULL DEFAULT 1, bild TEXT NOT NULL DEFAULT '', modell INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, geloescht INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS lager(id INTEGER PRIMARY KEY, zeit INTEGER NOT NULL, produkt INTEGER NOT NULL REFERENCES produkt(id), aenderung INTEGER NOT NULL, danach INTEGER NOT NULL, grund TEXT NOT NULL, bestellung INTEGER, wer TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS bestellung(id INTEGER PRIMARY KEY, nummer TEXT UNIQUE NOT NULL, token TEXT UNIQUE NOT NULL, status TEXT NOT NULL, sprache TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, strasse TEXT NOT NULL, plz TEXT NOT NULL, ort TEXT NOT NULL, land TEXT NOT NULL, telefon TEXT NOT NULL DEFAULT '', bemerkung TEXT NOT NULL DEFAULT '', positionen TEXT NOT NULL, versand INTEGER NOT NULL, total INTEGER NOT NULL, zahlart TEXT NOT NULL, test INTEGER NOT NULL DEFAULT 0, stripe TEXT, bezahlt INTEGER, versendet INTEGER, sendung TEXT NOT NULL DEFAULT '', notiz TEXT NOT NULL DEFAULT '', erstellt INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS b_status ON bestellung(status, erstellt);
CREATE TABLE IF NOT EXISTS besuch(id INTEGER PRIMARY KEY, zeit INTEGER NOT NULL, besucher TEXT, land TEXT, region TEXT, ort TEXT, lat REAL, lon REAL, seite TEXT NOT NULL, herkunft TEXT, sprache TEXT, geraet TEXT);
CREATE INDEX IF NOT EXISTS v_zeit ON besuch(zeit);
CREATE TABLE IF NOT EXISTS protokoll(id INTEGER PRIMARY KEY, zeit INTEGER NOT NULL, art TEXT NOT NULL, wer TEXT NOT NULL, text TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mail(id INTEGER PRIMARY KEY, zeit INTEGER NOT NULL, an TEXT NOT NULL, betreff TEXT NOT NULL, text TEXT NOT NULL, html TEXT NOT NULL DEFAULT '', antwort TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, fehler TEXT NOT NULL DEFAULT '', art TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS admin(id INTEGER PRIMARY KEY CHECK(id=1), email TEXT NOT NULL, salz TEXT NOT NULL, hash TEXT NOT NULL, seit INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sitzung(id TEXT PRIMARY KEY, erstellt INTEGER NOT NULL, bis INTEGER NOT NULL, geraet TEXT NOT NULL DEFAULT '');`);
const S = new Map(); const st = q => S.get(q) || S.set(q, db.prepare(q)).get(q);
export const eins = (q, ...a) => st(q).get(...a), alle = (q, ...a) => st(q).all(...a), tu = (q, ...a) => st(q).run(...a);
let tief = 0; export function zusammen(fn) { if (tief) return fn(); db.exec('BEGIN IMMEDIATE'); tief = 1; try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } finally { tief = 0; } }
export const jetzt = () => Date.now();
export const protokoll = (art, wer, text) => tu('INSERT INTO protokoll(zeit,art,wer,text) VALUES(?,?,?,?)', jetzt(), art, wer, String(text).slice(0, 600));

// Geheimes (Mail-Passwort, Stripe) liegt verschluesselt in der Datenbank, der Schluessel daneben in einer eigenen Datei.
const SF = path.join(DATEN, 'geheim.key'); if (!fs.existsSync(SF)) fs.writeFileSync(SF, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const KEY = Buffer.from(fs.readFileSync(SF, 'utf8').trim(), 'hex');
export const zu = t => { if (!t) return ''; const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv), d = Buffer.concat([c.update(t, 'utf8'), c.final()]); return [iv, c.getAuthTag(), d].map(b => b.toString('base64')).join('.'); };
export const auf = t => { try { const [iv, tag, d] = t.split('.').map(x => Buffer.from(x, 'base64')), c = crypto.createDecipheriv('aes-256-gcm', KEY, iv); c.setAuthTag(tag); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); } catch { return ''; } };

const STANDARD = {
  shop: { offen: true, test: true, versand: 0, gratisAb: null, laender: ['CH', 'LI'], maxMenge: 5, bestandZeigen: true, lieferzeit_de: '', lieferzeit_en: '' },
  firma: { name: 'Rasp Keyboards', strasse: '', plz: '', ort: '', land: 'Schweiz', uid: '', telefon: '', email: '' },
  mail: { host: '', port: 465, user: '', pass: '', absender: 'Rasp Keyboards', antwort: '', an: '', neu: true, bestaetigung: true, versandt: true, warnung: true, gruss_de: 'Freundliche Grüsse\nRasp Keyboards', gruss_en: 'Kind regards\nRasp Keyboards' },
  zahlung: { karte: true, twint: true, secret: '', webhook: '' },
  statistik: { an: true, tage: 400 }
};
export function lies(k) { const r = eins('SELECT v FROM einstellung WHERE k=?', k); return { ...STANDARD[k], ...(r ? JSON.parse(r.v) : {}) }; }
export function setze(k, v) { const n = { ...lies(k), ...v }; tu('INSERT INTO einstellung(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(n)); return n; }

if (!eins('SELECT 1 FROM produkt')) zusammen(() => {
  const p = (slug, art, nd, ne, td, te, preis, bild, sort, modell = 0) => tu('INSERT INTO produkt(slug,art,name_de,name_en,text_de,text_en,preis,bestand,bild,sort,modell) VALUES(?,?,?,?,?,?,?,10,?,?,?)', slug, art, nd, ne, td, te, preis, bild, sort, modell);
  p('walnut', 'case', 'Case Nussbaum', 'Walnut case', 'Gehäuse für 60-%-Tastaturen aus massivem Nussbaum. Antirutschstreifen sind dabei.', 'Case for 60% keyboards in solid walnut. Anti-slip strips are included.', 5000, 'case', 0, 1);
  p('brass-weight', 'extra', 'Messinggewicht', 'Brass weight', '200 × 50 × 4 mm, rund 340 g. Liegt bündig im Boden.', '200 × 50 × 4 mm, about 340 g. Sits flush in the floor.', 2000, 'messing', 1);
  p('foam', 'extra', 'Schaumstoff', 'Foam', '285 × 94 × 4 mm. Nimmt dem Anschlag den hohlen Klang.', '285 × 94 × 4 mm. Takes the hollow sound out of typing.', 1000, 'schaum', 2);
  for (const r of alle('SELECT id,bestand FROM produkt')) tu("INSERT INTO lager(zeit,produkt,aenderung,danach,grund,wer) VALUES(?,?,?,?,'Startwert, bitte zählen und anpassen','System')", jetzt(), r.id, r.bestand, r.bestand);
});
