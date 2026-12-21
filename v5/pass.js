/* Personal entry pass: signed guest token + time-rotating QR payload.
   Token  = base64url("id|name|sig"), sig = HMAC-SHA256(key, "ZS1|id|name") (first 12 bytes)
   QR     = "ZS1|id|sig|slot|chk|name", slot changes every 15 s, chk ties slot to the token. */
(function (W) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const SLOT = 15000;
  const b64u = (bytes) => { let s = ''; bytes.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const r = atob(s); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function deriveKey(pass) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pass.trim()), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('zafaf-ziad-sidra-2027'), iterations: 120000, hash: 'SHA-256' }, base, 256);
    return b64u(new Uint8Array(bits));
  }
  async function hmac(keyB64, msg) {
    const k = await crypto.subtle.importKey('raw', unb64u(keyB64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
  }
  const clean = (n) => n.replace(/[|\n\r]/g, ' ').replace(/\s+/g, ' ').trim();
  async function sign(keyB64, id, name) { return b64u((await hmac(keyB64, 'ZS1|' + id + '|' + clean(name))).slice(0, 12)); }
  function newId() { const a = crypto.getRandomValues(new Uint8Array(6)); return b64u(a); }
  async function makeToken(keyB64, name) { name = clean(name); const id = newId(); const sig = await sign(keyB64, id, name); return { id, name, sig, token: b64u(enc.encode(id + '|' + name + '|' + sig)) }; }
  function readToken(tok) { try { const p = dec.decode(unb64u(tok)).split('|'); if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null; return { id: p[0], name: p[1], sig: p[2] }; } catch (e) { return null; } }
  const slotNow = () => Math.floor(Date.now() / SLOT);
  async function chk(id, sig, slot) { return hex(await crypto.subtle.digest('SHA-256', enc.encode('zs|' + id + '|' + sig + '|' + slot))).slice(0, 8); }
  async function payload(g, slot) { return 'ZS1|' + g.id + '|' + g.sig + '|' + slot + '|' + (await chk(g.id, g.sig, slot)) + '|' + g.name; }
  /* returns {ok, reason: 'bad'|'forged'|'stale', id, name, age} */
  async function verify(keyB64, text) {
    const p = String(text).split('|');
    if (p.length < 6 || p[0] !== 'ZS1') return { ok: false, reason: 'bad' };
    const [, id, sig, slotS, c] = p; const name = p.slice(5).join('|'); const slot = +slotS;
    if (!Number.isFinite(slot) || (await chk(id, sig, slot)) !== c) return { ok: false, reason: 'forged', id, name };
    if ((await sign(keyB64, id, name)) !== sig) return { ok: false, reason: 'forged', id, name };
    const age = Math.abs(slotNow() - slot);
    if (age > 2) return { ok: false, reason: 'stale', id, name, age };
    return { ok: true, id, name };
  }
  /* the QR holds a link to the organiser page, so any phone camera or QR app opens it */
  const DOOR = 'https://s0557979000n-cloud.github.io/zafaf/v3/door.html';
  const wrap = (p) => DOOR + '#c=' + b64u(enc.encode(p));
  function unwrap(text) {
    text = String(text || '').trim();
    const i = text.indexOf('#c=');
    if (i >= 0) { try { return dec.decode(unb64u(decodeURIComponent(text.slice(i + 3)))); } catch (e) { return ''; } }
    return text;
  }
  W.ZPass = { SLOT, deriveKey, makeToken, readToken, slotNow, payload, verify, clean, wrap, unwrap, DOOR };
})(window);
