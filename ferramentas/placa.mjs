import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';

const CANDIDATOS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

function acharChrome() {
  for (const c of CANDIDATOS) if (existsSync(c)) return c;
  return null;
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Roda dentro da página já renderizada. Lê o texto visível e monta os dados.
function lerNoNavegador() {
  const body = document.body ? document.body.innerText : '';
  if (body.includes('Just a moment') || body.includes('You have been blocked')) return { bloqueado: true };
  if (!body.includes('Detalhes')) return null;

  const linhas = body.split('\n').map((t) => t.trim());

  // No site o rótulo vem antes do valor: "Marca" / "HONDA".
  function depois(rotulo) {
    for (let i = 0; i < linhas.length - 1; i++) {
      if (linhas[i] === rotulo) return linhas[i + 1] || '';
    }
    return '';
  }

  // Tabela FIPE: cabeçalho "Código FIPE  Modelo  Valor" e depois
  // "811133-2  CG 160 TITAN ...  R$ 17.647,00" (colunas separadas por tab).
  let modeloFipe = '';
  const iCab = linhas.findIndex((t) => /^Código FIPE/.test(t));
  if (iCab >= 0) {
    for (let j = iCab + 1; j < Math.min(linhas.length, iCab + 5); j++) {
      const cels = linhas[j].split('\t').map((c) => c.trim());
      if (cels.length >= 2 && /\d/.test(cels[0])) { modeloFipe = cels[1] || ''; break; }
    }
  }

  return {
    marca: depois('Marca'),
    generico: depois('Genérico'),
    modelo: depois('Modelo'),
    ano: depois('Ano'),
    anoModelo: depois('Ano Modelo'),
    cor: depois('Cor'),
    combustivel: depois('Combustível'),
    uf: depois('UF'),
    municipio: depois('Município'),
    modeloFipe,
  };
}

async function esperarJson(url, tentativas = 40) {
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (r.ok) return await r.json();
    } catch { /* ainda subindo */ }
    await sleep(250);
  }
  throw new Error('Navegador não respondeu ao controle (CDP).');
}

function limparPlaca(t) {
  return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

const SIGLAS = new Set(['HR', 'HRV', 'SUV', 'ABS', 'GTI', 'GTS', 'GLI', 'GT', 'TSI', 'MPI', 'TDI', 'MPFI', 'DOHC', 'SOHC']);

function tituloCase(s) {
  return String(s || '').trim().split(/(\s+)/).map((parte) => {
    if (!parte || /^\s+$/.test(parte)) return parte;
    const nucleo = parte.replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
    const todoMaiusculo = nucleo && nucleo === nucleo.toUpperCase();
    // mantém siglas curtas e códigos com número em caixa alta: CG, HB20, HR-V, S10
    if (todoMaiusculo && (/\d/.test(nucleo) || nucleo.length <= 2 || SIGLAS.has(nucleo))) return parte;
    return parte.toLowerCase().replace(/(^|[-/.])([a-zà-ú])/g, (_, a, b) => a + b.toUpperCase());
  }).join('');
}

// ---------------------------------------------------------------
// Um único navegador reaproveitado (bem mais leve que abrir um
// Chrome por consulta). Fecha sozinho depois de um tempo ocioso.
// ---------------------------------------------------------------
let navegador = null;
let fila = Promise.resolve();
let timerOcioso = null;

function agendarFechamento() {
  clearTimeout(timerOcioso);
  timerOcioso = setTimeout(fecharNavegador, 90000);
  timerOcioso.unref?.();
}

function fecharNavegador() {
  clearTimeout(timerOcioso);
  timerOcioso = null;
  const nav = navegador;
  navegador = null;
  if (!nav) return;
  try { nav.ws?.close(); } catch { /* já fechado */ }
  try { nav.proc?.kill(); } catch { /* já saiu */ }
  if (nav.perfil) { try { rmSync(nav.perfil, { recursive: true, force: true }); } catch { /* em uso */ } }
}

async function abrirNavegador() {
  if (navegador && navegador.ws?.readyState === 1) return navegador;
  if (navegador) fecharNavegador();
  const chrome = acharChrome();
  if (!chrome) throw new Error('Chrome ou Edge não encontrado neste computador.');

  let ultimoErro = null;
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const port = 9300 + Math.floor(Math.random() * 400);
    // Perfil novo a cada abertura: nunca fica preso a um Chrome antigo.
    const perfil = `${process.env.TEMP || process.env.TMP || '.'}\\stilocar-placa-${port}-${Date.now().toString(36)}`;
    const args = [
      '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--disable-blink-features=AutomationControlled', '--disable-extensions',
      '--disable-background-networking', '--disable-sync', '--metrics-recording-only',
      '--mute-audio', '--hide-scrollbars', '--lang=pt-BR', '--window-size=1280,720',
      `--user-agent=${UA}`, `--remote-debugging-port=${port}`, `--user-data-dir=${perfil}`,
      'about:blank',
    ];
    const proc = spawn(chrome, args, { stdio: 'ignore' });
    proc.on('exit', () => { if (navegador?.proc === proc) navegador = null; });

    try {
      const ver = await esperarJson(`http://127.0.0.1:${port}/json/version`);
      const ws = new WebSocket(ver.webSocketDebuggerUrl);
      let id = 0;
      const pending = new Map();
      ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      });
      ws.addEventListener('error', () => {});
      ws.addEventListener('close', () => {
        if (navegador?.ws === ws) { try { navegador.proc?.kill(); } catch { /* ok */ } navegador = null; }
      });
      await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });

      const send = (method, params = {}, sessionId) => new Promise((res) => {
        const msg = { id: ++id, method, params };
        if (sessionId) msg.sessionId = sessionId;
        pending.set(msg.id, res);
        try { ws.send(JSON.stringify(msg)); } catch { pending.delete(msg.id); res(null); return; }
        setTimeout(() => { if (pending.has(msg.id)) { pending.delete(msg.id); res(null); } }, 20000);
      });

      navegador = { proc, ws, send, port, perfil };
      return navegador;
    } catch (e) {
      ultimoErro = e;
      try { proc.kill(); } catch { /* ok */ }
      try { rmSync(perfil, { recursive: true, force: true }); } catch { /* ok */ }
    }
  }
  throw ultimoErro || new Error('Navegador não respondeu ao controle (CDP).');
}

async function consultarNoNavegador(nav, placa) {
  const { send } = nav;
  const alvo = await send('Target.createTarget', { url: 'about:blank' });
  const targetId = alvo?.result?.targetId;
  if (!targetId) throw new Error('Navegador não abriu a aba.');

  const anexo = await send('Target.attachToTarget', { targetId, flatten: true });
  const sessionId = anexo?.result?.sessionId;
  if (!sessionId) { send('Target.closeTarget', { targetId }); throw new Error('Navegador não respondeu.'); }

  try {
    await send('Page.enable', {}, sessionId);
    await send('Network.setUserAgentOverride', { userAgent: UA, acceptLanguage: 'pt-BR,pt;q=0.9' }, sessionId);
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: "Object.defineProperty(navigator,'webdriver',{get:()=>undefined});",
    }, sessionId);
    await send('Page.navigate', { url: `https://placafipe.com/placa/${placa}` }, sessionId);

    const fim = Date.now() + 28000;
    while (Date.now() < fim) {
      await sleep(600);
      const aval = await send('Runtime.evaluate', {
        expression: `(${lerNoNavegador.toString()})()`,
        returnByValue: true,
      }, sessionId);
      const val = aval?.result?.result?.value;
      if (val?.bloqueado) continue;
      if (val && (val.marca || val.modelo)) return val;
    }
    throw new Error('Não achei dados para essa placa. Confira a placa ou tente de novo.');
  } finally {
    send('Target.closeTarget', { targetId });
  }
}

async function executar(placa) {
  clearTimeout(timerOcioso);
  timerOcioso = null;
  const nav = await abrirNavegador();
  let dados;
  try {
    dados = await consultarNoNavegador(nav, placa);
  } catch (e) {
    const msg = String(e?.message || '');
    if (navegador === nav && !/Não achei dados|Placa inválida/.test(msg)) fecharNavegador();
    throw e;
  } finally {
    agendarFechamento();
  }

  const marca = tituloCase(dados.marca);
  const modeloBase = tituloCase(dados.modelo || dados.generico || '');
  const ano = Number(dados.anoModelo || dados.ano) || null;
  const versaoBruta = dados.modeloFipe || [dados.generico, dados.modelo].filter(Boolean).join(' ');

  // Só o que o app usa, para a resposta ficar pequena no celular.
  return {
    placa,
    marca,
    modeloBase,
    ano,
    versao: tituloCase(versaoBruta),
    cor: tituloCase(dados.cor),
    combustivel: tituloCase(dados.combustivel),
    municipio: tituloCase(dados.municipio),
    uf: String(dados.uf || '').toUpperCase(),
  };
}

export function consultarPlaca(placaCrua) {
  const placa = limparPlaca(placaCrua);
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa)) {
    return Promise.reject(new Error('Placa inválida. Use 7 caracteres, como ABC1D23.'));
  }
  const tarefa = fila.then(() => executar(placa));
  fila = tarefa.then(() => {}, () => {});
  return tarefa;
}

// Fecha o Chrome junto com o servidor (Ctrl+C, terminal fechado, etc.).
process.on('exit', fecharNavegador);
for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sinal, () => { fecharNavegador(); process.exit(0); });
}
