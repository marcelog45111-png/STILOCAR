// Servidor local para testar no navegador: node ferramentas/servir.mjs [porta]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { gzipSync } from 'node:zlib';
import { consultarPlaca, aquecer } from './placa.mjs';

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

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const caminho = decodeURIComponent(url.pathname).replace(/^\/+/, '');

  // API: consulta placa em segundo plano (scraper placafipe.com)
  if (caminho === 'api/placa/aquecer') {
    aquecer().catch(() => {});
    return json(req, res, 200, { ok: true });
  }
  if (caminho.startsWith('api/placa/')) {
    const placa = caminho.slice('api/placa/'.length).replace(/[^a-zA-Z0-9]/g, '');
    const t = Date.now();
    try {
      const dados = await consultarPlaca(placa);
      console.log(`placa ${placa}: ${dados ? `${dados.marca} ${dados.modeloBase} ${dados.ano ?? ''}` : 'não encontrada'} em ${Date.now() - t} ms`);
      if (!dados) return json(req, res, 404, { ok: false, naoEncontrada: true, erro: 'O Placa FIPE não tem essa placa. Confira as letras e os números.' });
      return json(req, res, 200, { ok: true, dados });
    } catch (e) {
      console.log(`placa ${placa}: erro em ${Date.now() - t} ms: ${e.message}`);
      return json(req, res, 502, { ok: false, erro: e.message || 'Não foi possível consultar a placa.' });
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
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista || []) {
      if (i.family === 'IPv4' && !i.internal) console.log(`No celular (mesma rede): http://${i.address}:${porta}/`);
    }
  }
});
