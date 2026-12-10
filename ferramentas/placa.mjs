// Consulta de placa pelo Placa FIPE, no PC da oficina. O site tem a protecao da Cloudflare, que recusa
// pedido direto (curl, fetch, celular de outro site): por isso um Chrome sem janela abre a pagina.
// Para ficar rapido: um Chrome so, uma aba so, sempre aberta enquanto houver uso; imagens, fontes e
// anuncios nao baixam; a pagina e lida assim que o texto aparece; placa ja vista volta da memoria
// (e de um arquivo, que sobrevive a reiniciar); dois pedidos da mesma placa viram um.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { lerPaginaDaPlaca, dadosParaOS, limparPlaca, placaValida } from '../js/placa.js';
import { montarIndice } from '../js/carros.js';

const CANDIDATOS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SITE = 'https://placafipe.com';
const PERFIL = join(process.env.TEMP || process.env.TMP || tmpdir(), 'stilocar-placa');
const ARQUIVO_CACHE = join(PERFIL, 'placas.json');
const OCIOSO_MS = 10 * 60 * 1000; // o Chrome fecha depois de 10 min sem consulta
const LIMITE_MS = 20000;
const VALE_ACHADA = 60 * 24 * 60 * 60 * 1000;
const VALE_NAO_ACHADA = 6 * 60 * 60 * 1000;
const NAO_BAIXAR = ['*.png*', '*.jpg*', '*.jpeg*', '*.gif*', '*.webp*', '*.avif*', '*.svg*', '*.ico*', '*.woff*', '*.ttf*', '*.otf*',
  '*.mp4*', '*.webm*', '*googlesyndication*', '*doubleclick*', '*google-analytics*', '*googletagmanager*', '*adservice*',
  '*facebook*', '*hotjar*', '*clarity.ms*', '*amazon-adsystem*', '*adnxs*', '*criteo*', '*taboola*', '*outbrain*'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const indice = (() => {
  try { return montarIndice(JSON.parse(readFileSync(new URL('../data/carros.json', import.meta.url), 'utf8'))); } catch { return null; }
})();

// ---------- memoria das placas ----------
let cache = new Map();
try { cache = new Map(Object.entries(JSON.parse(readFileSync(ARQUIVO_CACHE, 'utf8')))); } catch { /* primeira vez */ }
let gravarDepois = null;
function guardar(placa, item) {
  cache.set(placa, { ...item, quando: Date.now() });
  clearTimeout(gravarDepois);
  gravarDepois = setTimeout(() => {
    try { mkdirSync(PERFIL, { recursive: true }); writeFileSync(ARQUIVO_CACHE, JSON.stringify(Object.fromEntries(cache))); } catch { /* sem disco */ }
  }, 500);
  gravarDepois.unref?.();
}
function lembrar(placa) {
  const c = cache.get(placa);
  if (!c) return null;
  if (Date.now() - c.quando > (c.dados ? VALE_ACHADA : VALE_NAO_ACHADA)) { cache.delete(placa); return null; }
  return c;
}

// ---------- o Chrome ----------
function acharChrome() {
  for (const c of CANDIDATOS) if (existsSync(c)) return c;
  return null;
}

async function esperarJson(url, tentativas = 60) {
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (r.ok) return await r.json();
    } catch { /* ainda subindo */ }
    await sleep(100);
  }
  throw new Error('O Chrome da consulta não respondeu.');
}

let navegador = null; // { proc, ws, send, aba: { targetId, sessionId } }
let abrindo = null;
let timerOcioso = null;

function agendarFechamento() {
  clearTimeout(timerOcioso);
  timerOcioso = setTimeout(fecharNavegador, OCIOSO_MS);
  timerOcioso.unref?.();
}

export function fecharNavegador() {
  clearTimeout(timerOcioso);
  const nav = navegador;
  navegador = null;
  if (!nav) return;
  try { nav.ws.close(); } catch { /* ja fechado */ }
  try { nav.proc.kill(); } catch { /* ja saiu */ }
}

async function subirNavegador() {
  const chrome = acharChrome();
  if (!chrome) throw new Error('Chrome ou Edge não encontrado neste computador.');
  const porta = 9300 + Math.floor(Math.random() * 400);
  const proc = spawn(chrome, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-blink-features=AutomationControlled', '--disable-extensions',
    '--disable-background-networking', '--disable-sync', '--metrics-recording-only',
    '--mute-audio', '--hide-scrollbars', '--lang=pt-BR', '--window-size=1280,720',
    '--blink-settings=imagesEnabled=false',
    `--user-agent=${UA}`, `--remote-debugging-port=${porta}`, `--user-data-dir=${PERFIL}`,
    'about:blank',
  ], { stdio: 'ignore' });
  proc.on('exit', () => { if (navegador?.proc === proc) navegador = null; });

  try {
    const ver = await esperarJson(`http://127.0.0.1:${porta}/json/version`);
    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    let id = 0;
    const pendentes = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      const resolver = msg.id && pendentes.get(msg.id);
      if (resolver) { pendentes.delete(msg.id); resolver(msg); }
    });
    ws.addEventListener('close', () => { if (navegador?.ws === ws) fecharNavegador(); });
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });

    const send = (method, params = {}, sessionId) => new Promise((res) => {
      const msg = { id: ++id, method, params };
      if (sessionId) msg.sessionId = sessionId;
      pendentes.set(msg.id, res);
      try { ws.send(JSON.stringify(msg)); } catch { pendentes.delete(msg.id); res(null); return; }
      setTimeout(() => { if (pendentes.delete(msg.id)) res(null); }, 15000);
    });

    // Uma aba so, preparada uma vez
    const alvo = await send('Target.createTarget', { url: 'about:blank' });
    const targetId = alvo?.result?.targetId;
    const anexo = targetId && await send('Target.attachToTarget', { targetId, flatten: true });
    const sessionId = anexo?.result?.sessionId;
    if (!sessionId) throw new Error('O Chrome da consulta não abriu a aba.');
    await Promise.all([
      send('Page.enable', {}, sessionId),
      send('Network.enable', {}, sessionId),
      send('Network.setUserAgentOverride', { userAgent: UA, acceptLanguage: 'pt-BR,pt;q=0.9' }, sessionId),
      send('Network.setBlockedURLs', { urls: NAO_BAIXAR }, sessionId),
      send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(navigator,'webdriver',{get:()=>undefined});" }, sessionId),
    ]);
    return { proc, ws, send, aba: { targetId, sessionId } };
  } catch (e) {
    try { proc.kill(); } catch { /* ok */ }
    throw e;
  }
}

async function abrirNavegador() {
  if (navegador) return navegador;
  abrindo ??= subirNavegador().then((nav) => { navegador = nav; return nav; }).finally(() => { abrindo = null; });
  return abrindo;
}

// O endereco vem junto: logo depois de navegar, a aba ainda pode mostrar a placa anterior
const TEXTO = "[location.href, document.title + '\\n' + (document.body ? document.body.innerText : '')]";

async function lerPagina(nav, url, aceitar) {
  const { send, aba } = nav;
  const ida = await send('Page.navigate', { url }, aba.sessionId);
  if (!ida?.result) throw new Error('O Chrome da consulta parou de responder.');
  const fim = Date.now() + LIMITE_MS;
  let ultima = 'carregando';
  while (Date.now() < fim) {
    await sleep(120);
    const r = await send('Runtime.evaluate', { expression: TEXTO, returnByValue: true }, aba.sessionId);
    const [onde = '', texto = ''] = r?.result?.result?.value || [];
    if (!onde.startsWith(url)) continue;
    const pagina = lerPaginaDaPlaca(texto);
    ultima = pagina.situacao;
    if (aceitar(pagina)) return pagina;
  }
  if (ultima === 'bloqueado') throw new Error('O Placa FIPE pediu verificação e não liberou. Tente de novo em um minuto.');
  throw new Error('O Placa FIPE demorou demais. Tente de novo.');
}

// Fila: o Chrome tem uma aba so, as consultas vao uma de cada vez
let fila = Promise.resolve();
function naFila(tarefa) {
  const t = fila.then(tarefa);
  fila = t.then(() => {}, () => {});
  return t;
}

async function consultarAgora(placa) {
  clearTimeout(timerOcioso);
  try {
    const nav = await abrirNavegador();
    try {
      const pagina = await lerPagina(nav, `${SITE}/placa/${placa}`, (p) => p.situacao === 'ok' || p.situacao === 'naoEncontrada');
      if (pagina.situacao === 'naoEncontrada') {
        guardar(placa, { dados: null });
        return null;
      }
      const dados = dadosParaOS(placa, pagina.lido, indice);
      guardar(placa, { dados });
      return dados;
    } catch (e) {
      if (/parou de responder|não abriu/.test(e.message)) fecharNavegador();
      throw e;
    }
  } finally {
    agendarFechamento();
  }
}

const emAndamento = new Map();

/** Resolve com os dados da placa, ou null quando o site nao tem a placa. */
export function consultarPlaca(placaCrua) {
  const placa = limparPlaca(placaCrua);
  if (!placaValida(placa)) return Promise.reject(new Error('Placa inválida. Use 7 caracteres, como ABC1234 ou ABC1D23.'));
  const lembrada = lembrar(placa);
  if (lembrada) return Promise.resolve(lembrada.dados);
  if (emAndamento.has(placa)) return emAndamento.get(placa);
  const p = naFila(() => consultarAgora(placa)).finally(() => emAndamento.delete(placa));
  emAndamento.set(placa, p);
  return p;
}

/** Abre o Chrome e passa pela verificacao da Cloudflare antes da primeira placa (o app chama ao abrir a OS). */
export function aquecer() {
  if (navegador) { agendarFechamento(); return Promise.resolve(); }
  return naFila(async () => {
    if (navegador) return;
    const nav = await abrirNavegador();
    await lerPagina(nav, `${SITE}/`, (p) => p.situacao !== 'bloqueado').catch(() => {});
    agendarFechamento();
  });
}
