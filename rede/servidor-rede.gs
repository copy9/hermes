/**
 * Servidor grátis da Rede Hermes (Google Planilhas + Apps Script).
 *
 * Guarda a lista de sites que usam o Hermes e as matérias enviadas pelo painel.
 * Os sites só publicam matérias assinadas com a sua chave privada, então mesmo que
 * alguém descubra este endereço, não consegue publicar nada nos sites.
 *
 * Instalação: veja rede/LEIA-ME.md no repositório.
 */

var ABAS = {
  sites: ['dominio', 'url', 'versao', 'rede', 'licenca', 'primeiro_contato', 'ultimo_contato'],
  materias: ['id', 'criada', 'titulo', 'alvos', 'p', 's'],
  entregas: ['id', 'dominio', 'link', 'quando']
};
var DIAS_MATERIA = 7;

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

function senhaOk_(senha) {
  var certa = PropertiesService.getScriptProperties().getProperty('SENHA_ADMIN');
  return !!certa && String(senha || '') === certa;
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
    return json_({ ok: false, erro: 'acao' });
  } finally {
    lock.releaseLock();
  }
}

function registrar_(b) {
  var dom = dominio_(b.dominio);
  if (!dom) return json_({ ok: false });
  var sh = aba_('sites');
  var v = sh.getDataRange().getValues();
  var agora = new Date();
  var linha = [dom, String(b.url || '').slice(0, 200), String(b.versao || '').slice(0, 20), b.rede ? 1 : 0, String(b.licenca || '').slice(0, 20)];
  for (var i = 1; i < v.length; i++) {
    if (v[i][0] === dom) {
      sh.getRange(i + 1, 1, 1, 5).setValues([linha]);
      sh.getRange(i + 1, 7).setValue(agora);
      return json_({ ok: true });
    }
  }
  sh.appendRow(linha.concat([agora, agora]));
  return json_({ ok: true });
}

function entregue_(b) {
  aba_('entregas').appendRow([String(b.id || '').slice(0, 40), dominio_(b.dominio), String(b.link || '').slice(0, 300), new Date()]);
  return json_({ ok: true });
}

function listar_(b) {
  if (!senhaOk_(b.senha)) return json_({ ok: false, erro: 'senha' });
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
  if (!senhaOk_(b.senha)) return json_({ ok: false, erro: 'senha' });
  var m = b.materia || {};
  if (!m.p || !m.s || !m.id) return json_({ ok: false, erro: 'materia' });
  var alvos = b.alvos === '*' ? '*' : (b.alvos || []).map(dominio_).join(',');
  aba_('materias').appendRow([m.id, Math.floor(Date.now() / 1000), String(b.titulo || '').slice(0, 200), alvos, m.p, m.s]);
  return json_({ ok: true });
}
