// Servidor local para testar no navegador: node ferramentas/servir.mjs [porta]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { gzipSync } from 'node:zlib';
import { consultarPlaca } from './placa.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const porta = Number(process.argv[2]) || 8640;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const comprimivel = /^(text\/|application\/(json|javascript|manifest\+json|xml)|image\/svg)/;

// Envia comprimido quando o celular aceita gzip e o arquivo compensa.
function enviar(req, res, status, tipo, dados, extra = {}) {
  const corpo = Buffer.isBuffer(dados) ? dados : Buffer.from(dados);
  const cabecalhos = { 'content-type': tipo, vary: 'Accept-Encoding', ...extra };
  let final = corpo;
  if (corpo.length > 512 && comprimivel.test(tipo) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
    final = gzipSync(corpo);
    cabecalhos['content-encoding'] = 'gzip';
  }
  cabecalhos['content-length'] = final.length;
  res.writeHead(status, cabecalhos);
  res.end(final);
}

function json(req, res, status, body, cache = 'no-store') {
  enviar(req, res, status, 'application/json; charset=utf-8', JSON.stringify(body), {
    'cache-control': cache,
    'access-control-allow-origin': '*',
  });
}

function ipsLocais() {
  const ips = [];
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) ips.push(i.address);
  }
  return ips;
}

function paginaCelular() {
  const ip = ipsLocais()[0] || '127.0.0.1';
  const url = `http://${ip}:${porta}/`;
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}`;
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Abrir no celular</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f4f2ed;color:#1c1b19">
<main style="text-align:center;padding:28px;max-width:420px">
<h1 style="font-size:22px;margin:0 0 4px">Abra no celular</h1>
<p style="margin:0 0 18px;color:#6b665e">O celular precisa estar no mesmo Wi-Fi do PC.</p>
<img src="${qr}" width="300" height="300" alt="QR para abrir no celular" style="border-radius:12px;background:#fff;padding:8px">
<p style="margin:18px 0 8px"><a href="${url}" style="font-size:18px;font-weight:600;color:#0b57d0">${url}</a></p>
<p style="margin:0 0 6px;color:#6b665e;font-size:13px">Se não abrir, desligue o “isolamento de clientes” (AP isolation) no roteador.</p>
<p style="margin:0;color:#6b665e;font-size:13px">Fora do Wi-Fi (4G), rode <b>node ferramentas/celular.mjs</b> no PC e use o link público.</p>
</main></body></html>`;
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const caminho = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const ip = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');

  if (caminho === '' || caminho === 'index.html' || caminho === 'celular' || caminho.startsWith('api/')) {
    console.log(`${new Date().toLocaleTimeString('pt-BR')} ${ip} ${req.method} ${url.pathname}`);
  }

  // Diagnóstico rápido para ver se o celular está chegando no servidor.
  if (caminho === 'api/ping') {
    return json(req, res, 200, { ok: true, app: 'stilo-car', ip, ips: ipsLocais(), porta });
  }

  // Página com QR para abrir no celular.
  if (caminho === 'celular' || caminho === 'celular/') {
    return enviar(req, res, 200, 'text/html; charset=utf-8', paginaCelular(), { 'cache-control': 'no-store' });
  }

  // API: consulta placa em segundo plano (scraper placafipe.com)
  if (caminho.startsWith('api/placa/')) {
    const placa = caminho.slice('api/placa/'.length).replace(/[^a-zA-Z0-9]/g, '');
    try {
      const dados = await consultarPlaca(placa);
      return json(req, res, 200, { ok: true, dados });
    } catch (e) {
      return json(req, res, 400, { ok: false, erro: e.message || 'Não foi possível consultar a placa.' });
    }
  }

  const arquivo = join(raiz, caminho || 'index.html');
  if (!arquivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
  try {
    const info = await stat(arquivo);
    if (!info.isFile()) throw new Error('não é arquivo');
    const etag = `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { etag, 'cache-control': 'no-cache' });
      return res.end();
    }
    const dados = await readFile(arquivo);
    // no-cache: o celular guarda e só pergunta se mudou (304 é rapidinho).
    enviar(req, res, 200, tipos[extname(arquivo)] || 'application/octet-stream', dados, {
      etag,
      'cache-control': 'no-cache',
    });
  } catch {
    enviar(req, res, 404, 'text/plain; charset=utf-8', 'nao achei');
  }
}).listen(porta, '0.0.0.0', () => {
  console.log(`Stilo Car OS em http://127.0.0.1:${porta}/`);
  for (const ip of ipsLocais()) console.log(`No celular (mesma rede): http://${ip}:${porta}/`);
  console.log(`QR para o celular: http://127.0.0.1:${porta}/celular`);
});
