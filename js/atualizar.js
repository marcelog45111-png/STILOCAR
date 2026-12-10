// O celular pega a versao nova sozinho.
// O GitHub Pages manda guardar cada arquivo por 10 minutos, e o app da Tela de Inicio do iPhone volta do segundo
// plano sem recarregar: o mecanico ficava com o codigo velho. Aqui o app guarda a marca (ETag) de cada arquivo que
// carregou e, ao abrir, ao voltar para a frente e a cada 5 minutos, pergunta ao servidor se mudou (resposta 304 e
// barata). Mudou: o navegador ja guarda o arquivo novo nessa mesma pergunta, o app salva o que estava aberto e recarrega
// quando nao ha folha aberta nem campo sendo digitado.

const meus = () => {
  const urls = performance.getEntriesByType('resource').map((e) => e.name)
    .filter((u) => u.startsWith(location.origin) && /\.(js|css|json)(\?|$)/.test(u) && !/\/data\//.test(u));
  urls.push(location.origin + location.pathname); // o index.html
  return [...new Set(urls)];
};
const marca = (r) => (r && r.ok ? r.headers.get('etag') || r.headers.get('last-modified') : null);

export function ligarAtualizacao({ podeRecarregar = () => true, antesDeRecarregar = async () => {}, avisar = () => {} } = {}) {
  if (!('fetch' in globalThis) || location.protocol === 'file:') return;
  let marcas = null;
  let conferindo = false;
  let pronta = false;

  const lerMarcas = async () => {
    const m = new Map();
    await Promise.all(meus().map(async (u) => {
      try { m.set(u, marca(await fetch(u, { cache: 'force-cache' }))); } catch { m.set(u, null); }
    }));
    return m;
  };

  const recarregar = async () => {
    if (!podeRecarregar()) { setTimeout(recarregar, 2000); return; }
    avisar('Versão nova do app. Atualizando…');
    try { await antesDeRecarregar(); } catch {}
    setTimeout(() => location.reload(), 700);
  };

  const conferir = async () => {
    if (conferindo || pronta || document.visibilityState !== 'visible') return;
    conferindo = true;
    try {
      marcas ??= await lerMarcas();
      // arquivos carregados depois (uma tela nova) entram na conta
      for (const u of meus()) if (!marcas.has(u)) { try { marcas.set(u, marca(await fetch(u, { cache: 'force-cache' }))); } catch {} }
      let mudou = false;
      await Promise.all([...marcas].map(async ([u, antes]) => {
        try {
          const agora = marca(await fetch(u, { cache: 'no-cache' }));
          if (antes && agora && antes !== agora) mudou = true;
        } catch {}
      }));
      if (mudou) {
        // nao fica recarregando sem fim se algo der errado
        const vezes = Number(sessionStorage.getItem('stilocar:recarregou') || 0);
        if (vezes >= 2) return;
        sessionStorage.setItem('stilocar:recarregou', String(vezes + 1));
        pronta = true;
        recarregar();
      } else {
        sessionStorage.removeItem('stilocar:recarregou');
      }
    } finally { conferindo = false; }
  };

  setTimeout(conferir, 2500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(conferir, 300); });
  addEventListener('pageshow', (e) => { if (e.persisted) setTimeout(conferir, 300); });
  setInterval(conferir, 5 * 60 * 1000);
}
