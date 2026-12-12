/* Hermes – gerador de tokens (roda só no navegador; nada é enviado para a internet). */
(function (root) {
  'use strict';
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));
  const b64u = (u8) => b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  function normalizeDomain(d) {
    d = String(d || '').trim().toLowerCase();
    d = d.replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/^www\./, '');
    return d.replace(/\.$/, '');
  }

  async function generateKeyPair() {
    const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    const priv = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
    return {
      file: { formato: 'hermes-chave-privada', versao: 1, alg: 'Ed25519', publica: b64(pub), privada_pkcs8: b64(priv), criada: new Date().toISOString() },
      publicKey: b64(pub),
    };
  }

  async function loadPrivateKey(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (!data || data.formato !== 'hermes-chave-privada' || !data.privada_pkcs8) throw new Error('Arquivo de chave inválido.');
    const key = await crypto.subtle.importKey('pkcs8', unb64(data.privada_pkcs8), { name: 'Ed25519' }, false, ['sign']);
    return { key, publicKey: data.publica, raw: data };
  }

  async function makeToken(privateKey, { domain, type, months, client, now }) {
    const d = normalizeDomain(domain);
    if (!/^[a-z0-9.-]+$/.test(d) || (d.indexOf('.') === -1 && d !== 'localhost')) throw new Error('Informe um domínio válido, por exemplo: portaldocliente.com.br');
    const t = type === 'vitalicio' ? 'v' : type === 'anual' ? 'a' : 'm';
    const i = Math.floor((now || Date.now()) / 1000);
    const m = Math.max(1, Math.min(24, parseInt(months, 10) || 1));
    const dias = t === 'a' ? 365 : m * 30;
    const payload = { d, t, e: t === 'v' ? 0 : i + dias * 86400, i, c: String(client || '').slice(0, 60) };
    const bytes = enc.encode(JSON.stringify(payload));
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, bytes));
    return { token: 'HERMES-' + b64u(bytes) + '.' + b64u(sig), payload };
  }

  /* ---------- Rede Hermes: matéria assinada (os sites só publicam o que tem esta assinatura) ---------- */
  async function signArticle(privateKey, a) {
    const html = /<(p|h[1-6]|ul|ol|div|blockquote)[\s>]/i.test(a.texto)
      ? a.texto
      : a.texto.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
          .map((p) => '<p>' + p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>') + '</p>').join('\n');
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const payload = {
      k: 'rede', id, criada: Math.floor(Date.now() / 1000),
      titulo: String(a.titulo).trim(), html, resumo: String(a.resumo || '').trim(),
      tags: (a.tags || []).filter(Boolean), categoria: String(a.categoria || '').trim(),
      imagem: String(a.imagem || '').trim(), credito: String(a.credito || '').trim(),
      imagens: (a.imagens || []).map((f) => ({ id: String(f.id), sha256: String(f.sha256), credito: String(f.credito || '').slice(0, 120) })),
      alvos: a.alvos === '*' ? '*' : a.alvos.map(normalizeDomain),
    };
    const bytes = enc.encode(JSON.stringify(payload));
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, bytes));
    return { id, p: b64u(bytes), s: b64u(sig), payload };
  }

  async function signAdmin(privateKey, acao, ts) {
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, enc.encode(acao + ':' + ts)));
    return b64u(sig);
  }

  /* ---------- ZIP: lê o hermes.zip, troca a chave pública e devolve um zip novo ---------- */
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

  async function inflateRaw(u8) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([u8]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function readZip(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Arquivo .zip inválido.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = [];
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Arquivo .zip inválido.');
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      const lnlen = dv.getUint16(lho + 26, true), lxlen = dv.getUint16(lho + 28, true);
      const start = lho + 30 + lnlen + lxlen;
      const raw = u8.subarray(start, start + csize);
      let data;
      if (method === 0) data = raw.slice();
      else if (method === 8) data = await inflateRaw(raw);
      else throw new Error('Compressão não suportada no zip: ' + method);
      files.push({ name, data });
      p += 46 + nlen + xlen + clen;
    }
    return files;
  }

  function writeZip(files) {
    const parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const crc = crc32(f.data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true);
      h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, f.data.length, true); c.setUint32(24, f.data.length, true);
      c.setUint16(28, name.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
      c.setUint32(38, f.name.endsWith('/') ? 0x10 : 0, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + f.data.length;
    }
    const csize = central.reduce((s, a) => s + a.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    const out = new Uint8Array(offset + csize + 22);
    let pos = 0;
    for (const a of [...parts, ...central, new Uint8Array(e.buffer)]) { out.set(a, pos); pos += a.length; }
    return out;
  }

  async function injectPublicKey(zipBytes, publicKey) {
    const files = await readZip(zipBytes);
    const target = files.find((f) => /(^|\/)includes\/class-hermes-license\.php$/.test(f.name));
    if (!target) throw new Error('Não encontrei includes/class-hermes-license.php dentro do zip. Use o hermes.zip versão 1.7 ou mais nova.');
    const src = dec.decode(target.data);
    if (!/const PUBLIC_KEY = '[^']*';/.test(src)) throw new Error('O arquivo de licença do plugin não tem o campo PUBLIC_KEY.');
    target.data = enc.encode(src.replace(/const PUBLIC_KEY = '[^']*';/, "const PUBLIC_KEY = '" + publicKey + "';"));
    return writeZip(files);
  }

  root.HermesTokens = { normalizeDomain, generateKeyPair, loadPrivateKey, makeToken, signArticle, signAdmin, injectPublicKey, readZip };
})(typeof window !== 'undefined' ? window : globalThis);
