# Rasp Shop

Shop für das Nussbaum-Case, mit 3D-Modell, Admin-Bereich und Besucherkarte. Läuft lokal mit Node.js (ab 22.13), ohne weitere Pakete.

**Vorschau auf GitHub Pages:** <https://xmrleen.github.io/Rasp-Test-Page/> (Branch `gh-pages`). Dort laufen Shop, 3D-Modell und Warenkorb. Bestellen, Kontaktformular, Statistik und Admin brauchen den Server und sind nur lokal oder auf einem eigenen Server dabei. Neu bauen: `node server/export.mjs <ordner> https://xmrleen.github.io/Rasp-Test-Page`

**Starten:** Doppelklick auf `start.bat`.

| Was | Adresse |
|---|---|
| Shop | <http://localhost:3200> |
| Admin | <http://localhost:3200/admin/> |

Beim ersten Öffnen des Admins legst du das Konto selbst an (E-Mail und Passwort). Das geht nur direkt an diesem Computer. Passwort vergessen: Shop beenden, `npm run admin-reset`, neu anlegen. Bestellungen und Lager bleiben.

## Vor dem echten Start

1. **Lager und Produkte:** Bestand zählen und eintragen. Zu Beginn steht überall 10 als Platzhalter.
2. **Einstellungen, Betrieb:** Adresse, E-Mail, Telefon. Sie erscheinen im Impressum und im Datenschutz.
3. **Einstellungen, E-Mail:** Server, Adresse, Passwort (bei Gmail `smtp.gmail.com`, 465 und ein App-Passwort), dann «Testmail senden». Ohne Konto bleiben alle Mails lesbar im Postausgang liegen und lassen sich später senden.
4. **Einstellungen, Zahlung:** geheimer Schlüssel von Stripe, dazu das Webhook-Geheimnis. TWINT und Karten müssen auch im Stripe-Dashboard an sein. Zuerst mit `sk_test_…` ausprobieren. Ohne Schlüssel läuft eine Testkasse, bei der nichts belastet wird.
5. **Einstellungen, Shop:** «Testbetrieb erlauben» ausschalten.
6. AGB und Datenschutz von einer Fachperson lesen lassen (`server/seiten.mjs`, Funktion `recht`).

## Sprache und Statistik

- `/` leitet nach dem Land der IP-Adresse weiter: Schweiz, Liechtenstein, Deutschland und Österreich auf Deutsch, alle anderen auf Englisch. Umschalten oben rechts, die Wahl bleibt gespeichert. Lokal gibt es keine öffentliche IP, dann zählt die Sprache des Browsers.
- Der Ort kommt aus `data/stadt.mmdb` (DB-IP City Lite, CC BY 4.0), alles auf dem eigenen Rechner. Einmal im Monat erneuern: `node server/ortsdatei.mjs`, danach neu starten.
- Mit Zustimmung im Cookie-Hinweis: Ort, Region und ein Cookie. Ohne: nur Seite und Land. Die IP-Adresse wird nie gespeichert.
- Solange der Shop nur lokal läuft, haben Besuche keinen Ort. Im Admin zeigt «Beispieldaten zeigen», wie die Karte aussehen wird.

## Eigenes Waldbild

Dein Foto einfach in den Ordner `data/bilder/` legen, es gilt sofort nach dem Neuladen der Seite:

- `wald.jpg` ersetzt den Wald im Fuss jeder Seite
- `start.jpg` ersetzt den Nebelwald hinter dem Case auf der Startseite (das Nebelvideo fällt dann weg)

Querformat, mindestens 2000 Pixel breit. `.png` und `.webp` gehen auch. Datei wieder löschen: Das alte Bild kommt zurück.

## Ins Internet stellen

Der Server hört nur auf den eigenen Rechner. Für den Betrieb hinter einem Proxy mit HTTPS (Caddy, nginx, Cloudflare Tunnel):

```
RASP_BASIS=https://deine-domain.ch  RASP_PROXY=1  RASP_PORT=3200  node server/server.mjs
```

`RASP_PROXY=1` nur setzen, wenn wirklich ein Proxy davorsteht: Dann gilt die letzte Adresse aus `X-Forwarded-For`. Sichern: der Ordner `data/` (Datenbank, Bilder und `geheim.key`, ohne den die gespeicherten Passwörter nicht mehr lesbar sind).

## Ordner

- `server/` Server, Seiten, Texte (`i18n.mjs`), Bestellungen, Mail, Stripe, Orte
- `public/` was der Browser lädt; `admin/` der Admin-Bereich
- `test/` Tests: `npm test`
- `entwurf/render/` Blender: `texturen.py` → `modell.py` → `bilder.py` → `montage.py`; `entwurf/wan/` Bilder mit Wan 2.2; `entwurf/web.py` rechnet alles fürs Web
- `BILDER.md` Herkunft der Bilder
