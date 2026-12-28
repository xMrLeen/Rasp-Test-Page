// Stripe Checkout fuer Karte und TWINT, direkt ueber die Schnittstelle (Teil aus dem Alvia-Shop, ohne Pakete).
import crypto from 'node:crypto'; import { lies, auf } from './db.mjs';
const API = process.env.RASP_STRIPE_API || 'https://api.stripe.com/v1', TIMEOUT = 15000, SHORTEST_OPEN = 31 * 60;
export const KEY = /^(sk|rk)_(test|live)_[A-Za-z0-9]{10,250}$/, WEBHOOK = /^whsec_[A-Za-z0-9+/=_-]{10,250}$/;
const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,180}\.[A-Za-z]{2,24}$/;
export function schluessel() { const z = lies('zahlung'), secret = auf(z.secret || ''); return KEY.test(secret) ? { secret, webhook: auf(z.webhook || '') } : null; }
export const modus = () => { const k = schluessel(); return !k ? '' : k.secret.includes('_live_') ? 'live' : 'test'; };

/* Stripe takes form fields, nested with brackets:
   { line_items: [{ quantity: 1 }] } → line_items[0][quantity]=1 */
function pairs(params, prefix) {
  return Object.keys(params).flatMap((name) => {
    const value = params[name];
    const key = prefix ? `${prefix}[${name}]` : name;
    if (value === undefined || value === null) return [];
    if (typeof value === 'object') return pairs(value, key);
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`];
  });
}

/* One call to Stripe. Throws an Error with .code:
     'keys'         Stripe does not accept the key (or it may not do this)
     'missing'      what was asked for does not exist (any more)
     'refused'      Stripe understood but said no — .reason holds its words
                    (e.g. a payment method that is not switched on)
     'unreachable'  no answer, or one that makes no sense */
async function call(method, resource, params, using, idempotencyKey) {
  const { secret } = using || schluessel() || {};
  const fail = (code, detail, reason) => Object.assign(new Error(`stripe: ${detail || code}`), { code, reason: reason || '' });
  if (!secret) throw fail('keys', 'not connected');
  const fields = params ? pairs(params).join('&') : '';
  const query = method === 'GET' && fields ? `?${fields}` : '';
  const body = method !== 'GET' && fields ? fields : undefined;
  let response;
  let reply = null;
  try {
    response = await fetch(`${API}/${resource}${query}`, {
      method,
      headers: Object.assign(
        { Authorization: `Bearer ${secret}`, Accept: 'application/json' },
        body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {},
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}
      ),
      body,
      signal: AbortSignal.timeout(TIMEOUT)
    });
    reply = await response.json().catch(() => null);
  } catch (error) {
    throw fail('unreachable', error.message);
  }
  if (response.ok && reply && !reply.error) return reply;
  const problem = (reply && reply.error) || {};
  const detail = `HTTP ${response.status}${problem.message ? ` — ${problem.message}` : ''}`;
  if (response.status === 401 || response.status === 403) throw fail('keys', detail);
  if (response.status === 404 || problem.code === 'resource_missing') throw fail('missing', detail);
  if (response.status === 400 || response.status === 402) throw fail('refused', detail, String(problem.message || '').slice(0, 300));
  throw fail('unreachable', detail);
}

// Is this the key of a real account that may make payment pages? Throws like call().
const check = (secret) => call('GET', 'checkout/sessions', { limit: 1 }, { secret });


/* A payment page for one order: exactly the order's total, with its lines as the buyer
   knows them, open for `minutes` (at least Stripe's 31). Returns { id, link }. */
async function createGateway({ id, number, total, currency, lang, minutes, back, zurueck, email, lines, methods }, using) {
  const items = (lines || []).filter((line) => line.amount > 0).map((line) => ({
    quantity: line.quantity,
    price_data: { currency: currency.toLowerCase(), unit_amount: line.amount, product_data: { name: line.name } }
  }));
  // The lines must add up to the total; if they do not, one line with the total is safer.
  const added = items.reduce((sum, item) => sum + item.quantity * item.price_data.unit_amount, 0);
  const lineItems = added === total ? items : [{ quantity: 1, price_data: { currency: currency.toLowerCase(), unit_amount: total, product_data: { name: `Rasp ${number}` } } }];
  const session = await call('POST', 'checkout/sessions', {
    mode: 'payment',
    payment_method_types: methods,
    line_items: lineItems,
    client_reference_id: number,
    metadata: { order: number },
    payment_intent_data: { description: `Rasp ${number}`, metadata: { order: number } },
    customer_email: EMAIL.test(String(email || '')) ? email : undefined,
    locale: lang,
    expires_at: Math.floor(Date.now() / 1000) + Math.max(Math.round(minutes * 60), SHORTEST_OPEN),
    success_url: back,
    cancel_url: zurueck
  }, using, id ? `rasp-order-${id}` : undefined);
  // The buyer is sent to this link: nothing but a secure address is passed on.
  const linkFine = session && (/^https:\/\//.test(String(session.url)) || Boolean(process.env.RASP_STRIPE_API));
  if (!session || !session.id || !linkFine) {
    throw Object.assign(new Error('stripe: session without id or link'), { code: 'unreachable' });
  }
  return { id: session.id, link: String(session.url) };
}

/* Where does this order's payment page stand?
     'paid'     Stripe says the session is complete and paid, for this order number and
                at least the order's amount in its currency
     'pending'  finished on Stripe's side, but the (whole) money is not there yet
     'open'     can still be paid
     'over'     run out, closed or gone */
async function look(order) {
  let session;
  try {
    session = await call('GET', `checkout/sessions/${encodeURIComponent(order.stripe)}`);
  } catch (error) {
    if (error.code === 'missing') return 'over';
    throw error;
  }
  const ours = String(session.client_reference_id) === order.nummer
    && String(session.currency).toUpperCase() === 'CHF';
  if (ours && session.status === 'complete' && session.payment_status === 'paid' && Number(session.amount_total) >= order.total) return 'paid';
  if (session.status === 'complete') return 'pending'; // never written off at once: somebody has paid something here
  return session.status === 'open' ? 'open' : 'over';
}

// Closes a payment page so it can no longer be paid. One that is already closed is fine.
async function closeGateway(id) {
  try {
    await call('POST', `checkout/sessions/${encodeURIComponent(id)}/expire`);
  } catch (error) {
    // 'refused': Stripe only closes an open page — this one is complete or run out already.
    if (error.code !== 'missing' && error.code !== 'refused') throw error;
  }
}

/* Does the call to the webhook really come from Stripe? The header reads
   "t=<seconds>,v1=<hmac>[,v1=…]"; signed is "<t>.<body as it came>". */
function signatureFine(raw, header, secret) {
  const parts = String(header || '').split(',').map((entry) => entry.trim().split('='));
  const time = (parts.find(([name]) => name === 't') || [])[1] || '';
  if (!/^\d{1,12}$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${time}.`).update(raw).digest();
  return parts.some(([name, value]) => name === 'v1' && /^[a-f0-9]{64}$/.test(value || '')
    && crypto.timingSafeEqual(Buffer.from(value, 'hex'), expected));
}


export { check, createGateway, look, closeGateway, signatureFine };
