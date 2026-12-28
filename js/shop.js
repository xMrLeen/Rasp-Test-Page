// Auf jeder Seite: Kopf, Menü, Sprache, Cookies, Warenkorb im Browser, Besuch melden.
export const D = JSON.parse(document.getElementById('daten').textContent), l = document.body.dataset.sprache, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const chf = r => 'CHF ' + (r % 100 ? (r / 100).toFixed(2) : String(r / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
export async function post(url, d) { let r; try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); } catch { throw { fehler: 'netz' }; } const j = await r.json().catch(() => ({ fehler: 'netz' })); if (!r.ok) throw j; return j; }
const lager = { get: () => { try { const k = JSON.parse(localStorage.getItem('rasp_korb') || '[]'); return Array.isArray(k) ? k.filter(z => z && typeof z.slug === 'string' && Array.isArray(z.extras) && z.menge > 0) : []; } catch { return []; } }, set: k => { try { localStorage.setItem('rasp_korb', JSON.stringify(k)); } catch {} zaehle(); } };
export const korb = lager; const gleich = (a, b) => a.slug === b.slug && [...a.extras].sort().join() === [...b.extras].sort().join();
export function dazu(z) { const k = lager.get(), x = k.find(y => gleich(y, z)); if (x) x.menge = Math.min(D.maxMenge, x.menge + z.menge); else k.push(z); lager.set(k); }
export function zaehle() { const n = lager.get().reduce((a, z) => a + z.menge, 0), b = $('[data-korbzahl]'); b.textContent = n; b.hidden = !n; } zaehle(); addEventListener('storage', zaehle);
const kopf = $('.kopf'), fest = () => kopf.classList.toggle('fest', scrollY > 30); fest(); addEventListener('scroll', fest, { passive: true });
const m = $('.menue'), sch = $('#schublade'); m.addEventListener('click', () => { const auf = sch.hidden; sch.hidden = !auf; m.setAttribute('aria-expanded', auf); document.documentElement.style.overflow = auf ? 'hidden' : ''; }); addEventListener('keydown', e => { if (e.key === 'Escape' && !sch.hidden) { m.click(); m.focus(); } });
$('[data-sprache-wahl]').addEventListener('click', e => { document.cookie = `rasp_sprache=${e.currentTarget.dataset.spracheWahl}; path=/Rasp-Test-Page/; max-age=31536000; samesite=lax`; });
// Statistik: mit Zustimmung bis auf den Ort, sonst nur Seite und Land
const ok = () => /(?:^|; )rasp_ok=(ja|nein)/.exec(document.cookie)?.[1], tafel = $('.cookies'); let gemeldet = false;
const melde = () => { if (gemeldet || !D.statistik) return; gemeldet = true; fetch('/api/besuch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ seite: location.pathname, herkunft: document.referrer, sprache: l }) }).catch(() => {}); };
if (D.statistik) { if (ok()) melde(); else { setTimeout(() => { tafel.hidden = false; }, 1600); addEventListener('pagehide', melde); } }
$$('[data-cookie]').forEach(b => b.addEventListener('click', async () => { tafel.hidden = true; await post('/api/einwilligung', { ja: b.dataset.cookie === 'ja' }).catch(() => {}); melde(); })); $('[data-cookies]')?.addEventListener('click', () => { tafel.hidden = false; $('button', tafel).focus(); });
// Weite Bilder ziehen beim Scrollen leicht nach
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, w = $('.weitbild'); if (w && !still) { const i = $('img', w), f = () => { const b = w.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) i.style.transform = `translateY(${-(1 - (b.bottom / (innerHeight + b.height))) * 10.7}%)`; }; f(); addEventListener('scroll', f, { passive: true }); }
