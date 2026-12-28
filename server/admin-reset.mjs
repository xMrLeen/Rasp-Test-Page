// Admin-Konto loeschen, wenn das Passwort vergessen ging. Danach unter /admin/ ein neues anlegen. Bestellungen und Lager bleiben.
import { tu, protokoll } from './db.mjs'; tu('DELETE FROM admin'); tu('DELETE FROM sitzung'); protokoll('konto', 'System', 'Admin-Konto zurückgesetzt'); console.log('Erledigt. Unter http://localhost:3200/admin/ lässt sich ein neues Konto anlegen.');
