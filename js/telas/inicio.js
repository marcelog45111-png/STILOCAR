// Inicio: a lista de orcamentos e ordens de servico, com busca e filtro.
import motion from '../../assets/motion/motion.js';
import { banco } from '../dados.js';
import * as c from '../conta.js';
import { ICONE, MARCA, RISCO, esc } from '../ui.js';
import { app, placa, selo, situacaoDoCartao } from './comum.js';

let filtro = 'todos';
let busca = '';
let primeiraVez = true;

export async function telaInicio() {
  const [of, lista] = await Promise.all([banco.oficina(), banco.listar()]);
  document.title = `${of.nome}: orçamentos e ordens de serviço`;
  const orcs = lista.filter((o) => o.situacao === 'orcamento');
  const esperando = orcs.filter((o) => o.enviadoEm && !c.orcamentoVencido(o)).length;
  const emAberto = orcs.filter((o) => !c.orcamentoVencido(o)).reduce((s, o) => s + c.totais(o).total, 0);
  const nOs = lista.length - orcs.length;
  const fatos = lista.length
    ? [esperando && `<span><b class="num">${esperando}</b> esperando assinatura</span>`,
       emAberto && `<span><b class="num">${c.dinheiro(emAberto)}</b> em orçamento</span>`,
       nOs && `<span><b class="num">${nOs}</b> ${nOs === 1 ? 'OS aprovada' : 'OS aprovadas'}</span>`].filter(Boolean).join('') || '<span>Nenhum orçamento esperando assinatura.</span>'
    : '<span>Faça o orçamento no celular e o cliente aprova pelo WhatsApp.</span>';

  app.innerHTML = `
  <div class="tela">
    <section class="hero" ${primeiraVez ? 'data-enter' : ''} aria-labelledby="h-inicio">
      ${RISCO()}
      <div class="hero__topo">
        ${MARCA(of, true)}
        <span class="hero__acoes">
          <a class="btn btn--icone" href="#/clientes" aria-label="Clientes">${ICONE.pessoas}</a>
          <a class="btn btn--icone" href="#/ajustes" aria-label="Ajustes da oficina">${ICONE.ajustes}</a>
        </span>
      </div>
      <h1 id="h-inicio">Orçamentos e ordens de serviço</h1>
      <p class="hero__fatos">${fatos}</p>
      <div class="btn-row"><button class="btn btn--claro btn--largo" id="novo">${ICONE.mais} Novo orçamento</button></div>
    </section>
    <div class="ferramentas" ${lista.length ? '' : 'hidden'}>
      <label class="sr" for="busca">Buscar por placa, cliente ou carro</label>
      <input class="entrada" id="busca" type="search" placeholder="Buscar placa, cliente ou carro" value="${esc(busca)}" autocomplete="off">
      <div class="segmentos" role="group" aria-label="Mostrar">
        <button class="segmento" data-filtro="todos" aria-pressed="${filtro === 'todos'}">Todos<span class="num">${lista.length}</span></button>
        <button class="segmento" data-filtro="orcamento" aria-pressed="${filtro === 'orcamento'}">Orçamentos<span class="num">${orcs.length}</span></button>
        <button class="segmento" data-filtro="os" aria-pressed="${filtro === 'os'}" aria-label="Ordens de serviço, ${nOs}">OS<span class="num">${nOs}</span></button>
      </div>
    </div>
    <main class="pagina pagina--sem-barra" style="padding-top:8px"><div class="lista" id="lista"></div></main>
  </div>`;

  const desenhar = () => {
    const q = c.normalizar(busca);
    const vis = lista.filter((o) => filtro === 'todos' || o.situacao === filtro).filter((o) => !q ||
      c.normalizar([o.cliente.nome, o.veiculo.modelo, o.veiculo.placa, o.veiculo.placa.replace('-', ''), o.numero].join(' ')).includes(q));
    const el = document.getElementById('lista');
    if (!lista.length) {
      el.innerHTML = `<div class="vazio">
        <svg viewBox="0 0 120 80" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="30" y="8" width="60" height="68" rx="6"/><path d="M48 8v-2h24v2M42 28h36M42 40h36M42 52h22"/><path d="M80 60l8 8M74 64a8 8 0 1 0 0-.1" stroke="#f2a93b"/></svg>
        <h2>Seu primeiro orçamento</h2><p>Toque em Novo orçamento, escreva as peças e mande para o cliente aprovar.</p></div>`;
      return;
    }
    if (!vis.length) { el.innerHTML = `<div class="vazio"><p>Nada encontrado para “${esc(busca)}”.</p></div>`; return; }
    el.innerHTML = vis.map((o, i) => `
      <a class="card" href="#/os/${o.id}" data-situacao="${situacaoDoCartao(o)}" style="--i:${Math.min(i, 8)}">
        <div class="card__linha"><span class="card__nome">${esc(o.cliente.nome || 'Sem nome')}</span>${selo(o)}</div>
        <div class="card__carro">${placa(o.veiculo.placa)}<span>${esc(o.veiculo.modelo || 'Carro não informado')}</span></div>
        <div class="card__pe"><span class="card__total num">${c.dinheiro(c.totais(o).total)}</span><span class="card__num">Nº ${o.numero} · ${c.dataCurta(o.data)}</span></div>
      </a>`).join('');
  };
  desenhar();
  if (primeiraVez) { primeiraVez = false; motion.refresh(); }

  document.getElementById('novo').onclick = async () => {
    const os = await banco.criar();
    location.hash = `#/os/${os.id}`;
  };
  const b = document.getElementById('busca');
  if (b) b.oninput = (e) => { busca = e.target.value; desenhar(); };
  app.querySelectorAll('[data-filtro]').forEach((bt) => (bt.onclick = () => {
    filtro = bt.dataset.filtro;
    app.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === bt)));
    desenhar();
  }));
}
