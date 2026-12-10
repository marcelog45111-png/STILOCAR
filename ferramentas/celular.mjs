// Abre o Stilo Car no celular.
//
// Uso:  node ferramentas/celular.mjs [porta]
//
// 1. Confere se o servidor local está rodando (node ferramentas/servir.mjs).
// 2. Cria um túnel público com o Cloudflare (cloudflared), para o celular
//    abrir o app em qualquer rede (Wi-Fi ou 4G).
// 3. Gera uma página com dois QR Codes (rede local e link público) e abre
//    no navegador do PC.
//
// Na primeira vez baixa o cloudflared (~55 MB) para %LOCALAPPDATA%\stilocar.
// Deixe esta janela aberta enquanto usa o celular. Ctrl+C encerra o túnel.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir, networkInterfaces } from 'node:os';
import { join } from 'node:path';

const porta = Number(process.argv[2]) || 8640;
const base = `http://127.0.0.1:${porta}`;
const pastaLocal = join(process.env.LOCALAPPDATA || homedir(), 'stilocar');
const exeCloudflared = join(pastaLocal, 'cloudflared.exe');

function ipsLocais() {
  const ips = [];
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) ips.push(i.address);
  }
  return ips;
}

async function servidorNoAr() {
  try {
    const r = await fetch(`${base}/api/ping`, { signal: AbortSignal.timeout(4000) });
    const d = await r.json();
    return d?.ok ? d : null;
  } catch {
    return null;
  }
}

function abrirNoNavegador(arquivo) {
  const comando = process.platform === 'win32' ? `start "" "${arquivo}"`
    : process.platform === 'darwin' ? `open "${arquivo}"` : `xdg-open "${arquivo}"`;
  spawn(comando, { shell: true, stdio: 'ignore', detached: true }).unref();
}

function pagina(local, publico) {
  const qr = (url) => `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(url)}`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Abrir o Stilo Car no celular</title>
<style>
  :root { color-scheme: light; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; font-family:system-ui,-apple-system,Segoe UI,sans-serif; background:#f4f2ed; color:#1c1b19; }
  main { width:min(920px,94vw); padding:28px 0; }
  h1 { font-size:24px; margin:0 0 6px; text-align:center; }
  p.sub { margin:0 0 22px; text-align:center; color:#6b665e; }
  .cartoes { display:grid; gap:18px; grid-template-columns:repeat(auto-fit,minmax(300px,1fr)); }
  .cartao { background:#fff; border:1px solid #e2ddd3; border-radius:16px; padding:20px; text-align:center; box-shadow:0 6px 24px rgba(28,27,25,.06); }
  .cartao h2 { font-size:16px; margin:0 0 4px; }
  .cartao p { font-size:13px; color:#6b665e; margin:0 0 14px; min-height:34px; }
  .cartao img { width:240px; height:240px; display:block; margin:0 auto 12px; }
  .cartao a { font-size:13px; color:#0b57d0; word-break:break-all; }
  .selo { display:inline-block; font-size:11px; font-weight:700; letter-spacing:.04em; text-transform:uppercase; border-radius:999px; padding:4px 10px; margin-bottom:10px; }
  .local { background:#e7f3e9; color:#1d6b32; }
  .net { background:#e8eefc; color:#1b4bb8; }
  footer { margin-top:22px; text-align:center; color:#6b665e; font-size:12px; line-height:1.6; }
</style>
</head>
<body>
<main>
  <h1>Abrir o Stilo Car no celular</h1>
  <p class="sub">Aponte a câmera do celular para um dos códigos.</p>
  <div class="cartoes">
    <section class="cartao">
      <span class="selo local">Mesma rede Wi-Fi</span>
      <h2>Link local (mais rápido)</h2>
      <p>Use se o celular está no mesmo Wi-Fi do PC. O PC precisa estar ligado.</p>
      <img src="${qr(local)}" alt="QR do link local">
      <a href="${local}">${local}</a>
    </section>
    <section class="cartao">
      <span class="selo net">Funciona em qualquer rede</span>
      <h2>Link público (temporário)</h2>
      <p>Use no 4G ou fora do Wi-Fi. O endereço muda quando o túnel reinicia.</p>
      <img src="${qr(publico)}" alt="QR do link público">
      <a href="${publico}">${publico}</a>
    </section>
  </div>
  <footer>
    Deixe a janela do túnel aberta enquanto usa o celular.<br>
    Os dados ficam salvos no navegador de cada endereço usado.
  </footer>
</main>
</body>
</html>`;
}

// Espera um processo imprimir uma URL que combine com o padrão.
function esperarUrl(proc, padrao, segundos, dica) {
  return new Promise((resolver, rejeitar) => {
    let saida = '';
    let achou = false;
    const prazo = setTimeout(() => {
      if (!achou) { try { proc.kill(); } catch { /* ok */ } rejeitar(new Error(dica)); }
    }, segundos * 1000);
    const ler = (pedaco) => {
      saida += pedaco.toString();
      const m = saida.match(padrao);
      if (m && !achou) { achou = true; clearTimeout(prazo); resolver(m[0]); }
    };
    proc.stdout?.on('data', ler);
    proc.stderr?.on('data', ler);
    proc.on('error', (e) => { clearTimeout(prazo); if (!achou) rejeitar(e); });
    proc.on('exit', (code) => {
      if (!achou) { clearTimeout(prazo); rejeitar(new Error(`O túnel saiu com código ${code}.`)); }
    });
  });
}

async function baixarCloudflared() {
  if (existsSync(exeCloudflared)) return;
  mkdirSync(pastaLocal, { recursive: true });
  const url = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
  console.log('Baixando o cloudflared (uma vez só, ~55 MB)...');
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`download falhou (HTTP ${r.status})`);
  const dados = Buffer.from(await r.arrayBuffer());
  writeFileSync(exeCloudflared, dados);
}

function abrirCloudflared() {
  return new Promise(async (resolver, rejeitar) => {
    try {
      await baixarCloudflared();
    } catch (e) {
      return rejeitar(new Error(`cloudflared indisponível: ${e.message}`));
    }
    const proc = spawn(exeCloudflared, ['tunnel', '--url', base, '--no-autoupdate'], { stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      const url = await esperarUrl(proc, /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i, 45,
        'O Cloudflare demorou para responder.');
      resolver({ nome: 'cloudflared', url, matar: () => { try { proc.kill(); } catch { /* ok */ } } });
    } catch (e) {
      rejeitar(e);
    }
  });
}

function abrirServeo() {
  return new Promise((resolver, rejeitar) => {
    const chave = join(homedir(), '.ssh', 'id_ed25519');
    const args = ['-o', 'StrictHostKeyChecking=no', '-o', 'UserKnownHostsFile=NUL',
      '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=3'];
    if (existsSync(chave)) args.push('-i', chave);
    args.push('-R', `80:127.0.0.1:${porta}`, 'serveo.net');

    const proc = spawn('ssh', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    esperarUrl(proc, /https:\/\/[a-z0-9-]+\.serveousercontent\.com/i, 45, 'O Serveo demorou para responder.')
      .then((url) => resolver({ nome: 'serveo', url, matar: () => { try { proc.kill(); } catch { /* ok */ } } }))
      .catch(rejeitar);
  });
}

async function criarTunel() {
  try {
    return await abrirCloudflared();
  } catch (e) {
    console.log(`Cloudflare não deu certo (${e.message}). Tentando o Serveo...`);
    return abrirServeo();
  }
}

const ping = await servidorNoAr();
if (!ping) {
  console.error(`\nO servidor não está rodando em ${base}.`);
  console.error('Abra outro terminal e rode:  node ferramentas/servir.mjs\n');
  process.exit(1);
}

const ip = ipsLocais()[0] || '127.0.0.1';
const local = `http://${ip}:${porta}/`;

console.log(`Servidor no ar (${ping.app}). Link local: ${local}`);
console.log('Criando túnel público...');

let tunel;
try {
  tunel = await criarTunel();
} catch (e) {
  console.error(`\nNão deu para criar o túnel público: ${e.message}`);
  console.error(`Mesmo assim, no mesmo Wi-Fi do PC o celular pode abrir: ${local}\n`);
  process.exit(1);
}

const arquivo = join(process.cwd(), '.celular.html');
writeFileSync(arquivo, pagina(local, tunel.url));

console.log(`\nTúnel: ${tunel.nome}`);
console.log(`Link público: ${tunel.url}`);
console.log(`Página dos QR Codes: ${arquivo}`);
console.log('Ctrl+C encerra o túnel.\n');

abrirNoNavegador(arquivo);

const encerrar = () => { tunel.matar(); process.exit(0); };
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
process.on('exit', () => tunel.matar());
