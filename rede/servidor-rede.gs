/**
 * Servidor grátis da Rede Hermes (Google Planilhas + Apps Script).
 *
 * Guarda a lista de sites que usam o Hermes e as matérias enviadas pelo painel.
 * Não tem senha: só o seu arquivo de chave (o mesmo dos códigos de licença) consegue
 * listar os sites e enviar matérias, e os sites só publicam o que tem a sua assinatura.
 *
 * Instalação: veja rede/LEIA-ME.md no repositório.
 */

var ABAS = {
  sites: ['dominio', 'url', 'versao', 'rede', 'licenca', 'primeiro_contato', 'ultimo_contato', 'nome', 'tema', 'categorias'],
  materias: ['id', 'criada', 'titulo', 'alvos', 'p', 's'],
  entregas: ['id', 'dominio', 'link', 'quando'],
  imagens: ['id', 'parte', 'dados', 'quando']
};
var PEDACO = 45000;
var DIAS_MATERIA = 7;
var CHAVE_PUBLICA = 'K4Gvix9Xe+p2Lk+J8/im5T3f7+1SdJehtcoy55uWhds=';

function bytes_(b64) {
  var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(Utilities.base64Decode(s), function (x) { return x & 255; });
}

function confere_(mensagemBytes, assinatura) {
  try {
    var sig = bytes_(assinatura);
    return sig.length === 64 && nacl.sign.detached.verify(mensagemBytes, sig, bytes_(CHAVE_PUBLICA));
  } catch (e) {
    return false;
  }
}

/** Pedido do painel: assinatura de "acao:hora" com a chave do dono, válida por 10 minutos. */
function donoOk_(b) {
  var ts = Number(b.ts || 0);
  if (Math.abs(Date.now() / 1000 - ts) > 600) return false;
  var msg = Uint8Array.from(Utilities.newBlob(b.acao + ':' + ts).getBytes(), function (x) { return x & 255; });
  return confere_(msg, b.assinatura);
}

function aba_(nome) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.appendRow(ABAS[nome]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function linhas_(nome) {
  var v = aba_(nome).getDataRange().getValues();
  var cab = v.shift() || [];
  return v.map(function (r) {
    var o = {};
    cab.forEach(function (c, i) { o[c] = r[i]; });
    return o;
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function dominio_(d) {
  return String(d || '').toLowerCase().trim()
    .replace(/^[a-z]+:\/\//, '').replace(/[\/?#].*$/, '').replace(/:\d+$/, '').replace(/^www\./, '').replace(/\.$/, '');
}

function doGet(e) {
  var p = e.parameter || {};
  if (p.acao === 'materias') {
    var dom = dominio_(p.dominio);
    var limite = Date.now() / 1000 - DIAS_MATERIA * 86400;
    var out = linhas_('materias').filter(function (m) {
      if (Number(m.criada) < limite) return false;
      var alvos = String(m.alvos);
      return alvos === '*' || alvos.split(',').indexOf(dom) >= 0;
    }).map(function (m) { return { p: m.p, s: m.s }; });
    return json_({ ok: true, materias: out });
  }
  if (p.acao === 'imagem') {
    var id = String(p.id || '');
    var partes = linhas_('imagens').filter(function (r) { return r.id === id; })
      .sort(function (a, b) { return a.parte - b.parte; }).map(function (r) { return r.dados; });
    return json_({ ok: partes.length > 0, dados: partes.join('') });
  }
  return json_({ ok: true, rede: 'Hermes' });
}

function doPost(e) {
  var b = {};
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, erro: 'json' }); }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (b.acao === 'registrar') return registrar_(b);
    if (b.acao === 'entregue') return entregue_(b);
    if (b.acao === 'listar') return listar_(b);
    if (b.acao === 'enviar') return enviar_(b);
    if (b.acao === 'imagem') return imagem_(b);
    return json_({ ok: false, erro: 'acao' });
  } finally {
    lock.releaseLock();
  }
}

function registrar_(b) {
  var dom = dominio_(b.dominio);
  if (!dom) return json_({ ok: false });
  var sh = aba_('sites');
  // Planilhas criadas antes destas colunas: completa o cabeçalho.
  if (sh.getRange(1, 8).getValue() !== 'nome') sh.getRange(1, 8, 1, 3).setValues([['nome', 'tema', 'categorias']]);
  var extra = [String(b.nome || '').slice(0, 120), String(b.tema || '').slice(0, 200),
    (Array.isArray(b.categorias) ? b.categorias : []).map(function (c) { return String(c).replace(/\|/g, ' ').slice(0, 60); }).slice(0, 40).join('|')];
  var v = sh.getDataRange().getValues();
  var agora = new Date();
  var linha = [dom, String(b.url || '').slice(0, 200), String(b.versao || '').slice(0, 20), b.rede ? 1 : 0, String(b.licenca || '').slice(0, 20)];
  for (var i = 1; i < v.length; i++) {
    if (v[i][0] === dom) {
      sh.getRange(i + 1, 1, 1, 5).setValues([linha]);
      sh.getRange(i + 1, 7, 1, 4).setValues([[agora].concat(extra)]);
      return json_({ ok: true });
    }
  }
  sh.appendRow(linha.concat([agora, agora]).concat(extra));
  return json_({ ok: true });
}

function entregue_(b) {
  aba_('entregas').appendRow([String(b.id || '').slice(0, 40), dominio_(b.dominio), String(b.link || '').slice(0, 300), new Date()]);
  return json_({ ok: true });
}

function listar_(b) {
  if (!donoOk_(b)) return json_({ ok: false, erro: 'assinatura' });
  var entregas = linhas_('entregas');
  var materias = linhas_('materias').slice(-30).reverse().map(function (m) {
    var alvos = String(m.alvos);
    return {
      id: m.id, titulo: m.titulo, criada: m.criada,
      alvos: alvos === '*' ? 'todos' : alvos.split(',').length,
      entregues: entregas.filter(function (x) { return x.id === m.id; }).length
    };
  });
  return json_({ ok: true, sites: linhas_('sites'), materias: materias });
}

function enviar_(b) {
  var m = b.materia || {};
  var pb = bytes_(m.p);
  if (!m.p || !m.s || !confere_(pb, m.s)) return json_({ ok: false, erro: 'assinatura' });
  var d = JSON.parse(Utilities.newBlob(Array.prototype.slice.call(pb).map(function (x) { return x > 127 ? x - 256 : x; })).getDataAsString('UTF-8'));
  if (d.k !== 'rede' || !d.id) return json_({ ok: false, erro: 'materia' });
  var alvos = d.alvos === '*' ? '*' : (d.alvos || []).map(dominio_).join(',');
  aba_('materias').appendRow([d.id, Number(d.criada) || Math.floor(Date.now() / 1000), String(d.titulo || '').slice(0, 200), alvos, m.p, m.s]);
  return json_({ ok: true });
}

/** Foto enviada pelo painel (só com a assinatura do dono). Guardada em pedaços, porque cada célula aceita até 50 mil letras. */
function imagem_(b) {
  if (!donoOk_(b)) return json_({ ok: false, erro: 'assinatura' });
  var id = String(b.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  var dados = String(b.dados || '');
  if (!id || !dados || dados.length > 8000000) return json_({ ok: false, erro: 'imagem' });
  var sh = aba_('imagens');
  var ja = linhas_('imagens').some(function (r) { return r.id === id; });
  if (ja) return json_({ ok: true });
  var agora = new Date(), linhas = [];
  for (var i = 0, n = 0; i < dados.length; i += PEDACO, n++) linhas.push([id, n, dados.slice(i, i + PEDACO), agora]);
  sh.getRange(sh.getLastRow() + 1, 1, linhas.length, 4).setValues(linhas);
  return json_({ ok: true });
}
