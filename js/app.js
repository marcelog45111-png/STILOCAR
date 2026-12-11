// App do mecanico: inicio, orcamento/OS, folha (imprimir/PDF) e ajustes.
import { banco } from './dados.js';
import * as c from './conta.js';
import { folhaHtml, provaHtml } from './folha.js';
import { ICONE, MARCA, RISCO, esc, recado, rolar } from './ui.js';
import motion from '../assets/motion/motion.js';
import { escolherCarro } from './escolher-carro.js';
import { nomeDoCarro, restoDaVersao } from './carros.js';
import { formatarCpf, cpfValido, buscarClientes, clientePorPlaca, historicoDoCliente, novoCliente } from './clientes.js';
import { SISTEMAS, POR_ID, nomeDoSistema, sistemaDaPeca } from './sistemas.js';
import { falarPecas, MICROFONE } from './falar-pecas.js';
import { ligarAtualizacao } from './atualizar.js';

const app = document.getElementById('app');
const html = document.documentElement;

function selo(os) {
  if (os.situacao === 'os') return '<span class="selo selo--os">Ordem de serviço</span>';
  if (c.orcamentoVencido(os)) return '<span class="selo selo--vencido">Vencido</span>';
  return `<span class="selo selo--orcamento">${os.enviadoEm ? 'Esperando assinatura' : 'Orçamento'}</span>`;
}
const situacaoDoCartao = (os) => (os.situacao === 'os' ? 'os' : c.orcamentoVencido(os) ? 'vencido' : 'orcamento');
const placa = (p) => (p ? `<span class="placa" aria-label="Placa ${esc(p)}"><span>${esc(p)}</span></span>` : '');
const tituloDa = (os) => `${os.situacao === 'os' ? 'OS' : 'Orçamento'} nº ${os.numero}${os.versao > 1 ? ` · v${os.versao}` : ''}`;

// ================= INICIO =================
let filtro = 'todos';
let busca = '';
let primeiraVez = true;

async function telaInicio() {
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

// ================= ORCAMENTO / OS =================
let atual = null; // { os, oficina, precos }
let ouvintes = null; // ouvintes da tela da OS; saem ao trocar de tela
let tempoSalvar;

function por(obj, caminho, valor) {
  const ks = caminho.split('.');
  const ult = ks.pop();
  ks.reduce((o, k) => (o[k] ??= {}), obj)[ult] = valor;
}

function estadoSalvo(texto, estado) {
  const s = document.getElementById('salvo');
  if (!s) return;
  s.textContent = texto;
  s.dataset.estado = estado;
}

function agendarSalvar() {
  estadoSalvo('Salvando', 'salvando');
  clearTimeout(tempoSalvar);
  tempoSalvar = setTimeout(salvarAgora, 450);
  passos();
}

async function salvarAgora() {
  clearTimeout(tempoSalvar);
  if (!atual) return;
  try {
    // mantem o mesmo objeto: os ouvintes da tela seguram esta referencia
    Object.assign(atual.os, await banco.salvar(atual.os));
    estadoSalvo('Salvo', 'salvo');
  } catch (e) {
    recado(e.message, 4000);
  }
}

async function aprenderPrecos() {
  if (!atual) return;
  await banco.aprender(atual.os.itens);
  atual.precos = await banco.precos();
}

const GARANTIAS = [[null, 'Igual à da OS'], [0, 'Sem garantia'], [30, '1 mês'], [90, '3 meses'], [180, '6 meses'], [365, '1 ano']];

const FECHAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

// A etiqueta da linha: o que o mecanico precisa ver sem abrir a peca
function etiquetaDoItem(it) {
  if (it.doCliente) return '<span class="etiqueta etiqueta--cliente">Cliente traz · sem garantia</span>';
  if (it.comprada) return `<span class="etiqueta etiqueta--feito">${ICONE.check}Comprada</span>`;
  if (it.garantiaDias != null) return `<span class="etiqueta etiqueta--acao">Garantia ${c.textoDaGarantia(it.garantiaDias)}</span>`;
  return '';
}

// Uma linha da lista: so leitura; tocar abre a folha de editar
function linhaHtml(it, i, novo = false) {
  const qtd = it.qtd > 1 ? `<span class="num">${it.qtd} × ${it.valor > 0 ? c.dinheiro(it.valor / it.qtd) : ''}</span>` : '';
  const meta = [qtd, etiquetaDoItem(it)].filter(Boolean).join('');
  const preco = it.valor > 0 ? `<span class="linha__valor num">${c.dinheiro(it.valor)}</span>`
    : it.doCliente ? '<span class="linha__valor linha__valor--vazio">—</span>'
    : '<span class="linha__valor linha__valor--falta">Falta o valor</span>';
  return `<button type="button" class="linha ${novo ? 'chegou' : ''}" id="linha-${i}" data-acao="abrir-item" data-i="${i}">
    <span class="linha__texto"><span class="linha__nome">${esc(it.descricao.trim() || 'Peça sem nome')}</span>${meta ? `<span class="linha__meta">${meta}</span>` : ''}</span>
    ${preco}${SETA}</button>`;
}

// O que vai dentro da folha de editar uma peca. Os ids e data-* sao os mesmos de antes: os ouvintes da tela servem.
function editorHtml(it, i, travado) {
  const ro = travado ? 'readonly' : '';
  const dis = travado ? 'disabled' : '';
  const sis = sistemaDoItem(it);
  const partes = SISTEMAS.map((p) => `<option value="${p.id}" ${p.id === sis ? 'selected' : ''}>${p.nome}</option>`).join('');
  const garantia = GARANTIAS.map(([v, t]) => `<option value="${v ?? ''}" ${(it.garantiaDias ?? null) === v ? 'selected' : ''}>${v === null ? `A da OS (${c.textoDaGarantia(atual.os.garantiaDias)})` : t}</option>`).join('');
  return `
    <div class="fc-topo">
      <span class="fc-vago"></span>
      <h2 id="fi-titulo">${it.descricao.trim() ? `Item ${i + 1}` : 'Nova peça'}${sis ? ` · ${nomeDoSistema(sis)}` : ''}</h2>
      <button type="button" class="btn btn--icone" data-acao="fechar-item" aria-label="Fechar">${FECHAR}</button>
    </div>
    <div class="fi-corpo">
      <div class="campo">
        <label for="desc-${i}">Peça ou serviço</label>
        <div class="combo">
          <input class="entrada" id="desc-${i}" data-item="${i}" data-k="descricao" value="${esc(it.descricao)}" placeholder="Disco de freio, alinhamento…" autocomplete="off" autocapitalize="sentences" ${ro}
            role="combobox" aria-expanded="false" aria-controls="sug-${i}" aria-autocomplete="list">
          <ul class="sugestoes sugestoes--cheia" id="sug-${i}" role="listbox" aria-label="Peças já usadas" hidden></ul>
        </div>
      </div>
      <div class="campo">
        <span class="rotulo" id="r-dono">Quem fornece a peça</span>
        <div class="segmento" role="group" aria-labelledby="r-dono">
          <button type="button" data-acao="do-cliente" data-quem="oficina" data-i="${i}" aria-pressed="${!it.doCliente}" ${dis}>A oficina</button>
          <button type="button" data-acao="do-cliente" data-quem="cliente" data-i="${i}" aria-pressed="${!!it.doCliente}" ${dis}>O cliente traz</button>
        </div>
      </div>
      <div class="fi-linha">
        <div class="campo">
          <span class="rotulo" id="r-qtd">Quantidade</span>
          <div class="passo" role="group" aria-labelledby="r-qtd">
            <button type="button" data-acao="menos" data-i="${i}" aria-label="Menos uma unidade" ${travado || it.qtd <= 1 ? 'disabled' : ''}>−</button>
            <output class="num" id="qtd-${i}" aria-live="polite">${it.qtd}</output>
            <button type="button" data-acao="mais" data-i="${i}" aria-label="Mais uma unidade" ${dis}>+</button>
          </div>
        </div>
        <div class="campo fi-valor">
          <label for="valor-${i}">Valor total</label>
          <div class="prefixo"><input class="entrada num" id="valor-${i}" data-item="${i}" data-k="valor" inputmode="decimal" value="${c.valorNoCampo(it.valor)}" placeholder="${it.doCliente ? 'Do cliente' : '0,00'}" ${ro}></div>
        </div>
      </div>
      ${it.doCliente
        ? '<p class="fi-aviso"><b>Sem garantia na peça.</b> Sai assim na folha e no que o cliente assina. O serviço de colocar segue a garantia da OS.</p>'
        : `<div class="caixa-opcoes">
          <div class="caixa-opcoes__linha">
            <label for="gar-${i}">Garantia</label>
            <select class="entrada entrada--curta" id="gar-${i}" data-item="${i}" data-k="garantiaDias" ${dis}>${garantia}</select>
          </div>
          <button type="button" class="caixa-opcoes__linha interruptor" data-acao="comprada" data-i="${i}" role="switch" aria-checked="${!!it.comprada}" ${dis}>
            <span>Já comprei a peça</span><span class="interruptor__trilho" aria-hidden="true"></span>
          </button>
        </div>`}
      <div class="campo">
        <label for="sis-${i}">Parte do carro</label>
        <select class="entrada" id="sis-${i}" data-item="${i}" data-k="sistema" ${dis}>${partes}</select>
      </div>
    </div>
    <div class="fv-rodape fi-rodape">
      <button type="button" class="btn btn--primary btn--largo" data-acao="fechar-item">Pronto</button>
      ${travado ? '' : `<button type="button" class="btn btn--texto btn--perigo btn--largo" data-acao="tirar" data-i="${i}">Tirar do orçamento</button>`}
    </div>`;
}

let itemAberto = null; // a peca que esta na folha de editar

function folhaDoItem() {
  let d = document.getElementById('folha-item');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'folha-item';
  d.className = 'folha-carro folha-item';
  d.setAttribute('aria-labelledby', 'fi-titulo');
  app.append(d); // dentro do app: os ouvintes da tela (digitar, mudar, sair) pegam os campos daqui
  d.addEventListener('cancel', (e) => { e.preventDefault(); fecharItem(); });
  d.addEventListener('click', (e) => { if (e.target === d) fecharItem(); });
  return d;
}

function desenharFolhaItem(foco = null) {
  const i = atual.os.itens.indexOf(itemAberto);
  const d = folhaDoItem();
  if (i < 0) { itemAberto = null; if (d.open) d.close(); return; }
  d.innerHTML = editorHtml(itemAberto, i, !!atual.os.assinatura);
  if (!d.open) d.showModal();
  if (foco) d.querySelector(foco)?.focus({ preventScroll: true });
}

function abrirItem(it, foco = null) {
  itemAberto = it;
  desenharFolhaItem(foco);
}

function fecharItem() {
  const d = document.getElementById('folha-item');
  const it = itemAberto;
  itemAberto = null;
  if (!atual) return;
  const { os } = atual;
  // peca nova que ficou em branco nao fica na lista
  if (it && !it.descricao.trim() && !(it.valor > 0) && !it.doCliente) os.itens.splice(os.itens.indexOf(it), 1);
  if (d?.open) {
    d.classList.add('saindo');
    setTimeout(() => { d.close(); d.classList.remove('saindo'); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 190);
  }
  desenharItens();
  atualizarTotais();
  agendarSalvar();
  const n = os.itens.indexOf(it);
  if (n >= 0) document.getElementById(`linha-${n}`)?.focus({ preventScroll: true });
}

// A parte do carro de um item: a escolhida (no grupo ou nas opcoes) ou a que o nome diz. Item em branco nao tem.
function sistemaDoItem(it) {
  if (it.sistema && POR_ID[it.sistema]) return it.sistema;
  return it.descricao.trim() ? sistemaDaPeca(it.descricao, atual?.precos) : null;
}
const ordemDoItem = (it) => { const s = sistemaDoItem(it); return s ? POR_ID[s].ordem : 999; };

// novo = indice ou o proprio item que acabou de entrar (a lista e reordenada por parte do carro)
function desenharItens(novo = -1) {
  const { os } = atual;
  const travado = !!os.assinatura;
  // a lista fica na ordem das partes do carro (o impresso sai igual a tela); depois de assinado nao mexe mais
  const novoItem = typeof novo === 'number' ? os.itens[novo] : novo;
  if (!travado) os.itens = os.itens.map((it, i) => [it, i]).sort((a, b) => ordemDoItem(a[0]) - ordemDoItem(b[0]) || a[1] - b[1]).map(([it]) => it);
  const el = document.getElementById('itens');
  if (!el) { if (itemAberto) desenharFolhaItem(); return; }
  if (!os.itens.length) {
    el.innerHTML = '<p class="itens__vazio">Nenhuma peça ainda. Fale a lista ou toque em Peça para escrever uma.</p>';
  } else {
    const grupos = [];
    os.itens.forEach((it, i) => {
      const id = sistemaDoItem(it);
      if (!grupos.length || grupos[grupos.length - 1].id !== id) grupos.push({ id, indices: [] });
      grupos[grupos.length - 1].indices.push(i);
    });
    el.innerHTML = grupos.map((g) => {
      const soma = g.indices.reduce((t, i) => t + (Number(os.itens[i].valor) || 0), 0);
      const linhas = g.indices.map((i) => linhaHtml(os.itens[i], i, os.itens[i] === novoItem)).join('');
      if (!g.id) return `<div class="grupo grupo--novo">${linhas}</div>`;
      return `<div class="grupo" data-sistema="${g.id}" role="group" aria-labelledby="g-${g.id}">
        <div class="grupo__cabeca">
          <h3 id="g-${g.id}">${nomeDoSistema(g.id)}</h3>
          <span class="grupo__soma num">${c.dinheiro(soma)}</span>
          ${travado ? '' : `<button type="button" class="btn btn--icone grupo__mais" data-acao="novo-item" data-sistema="${g.id}" aria-label="Adicionar peça em ${nomeDoSistema(g.id)}">${ICONE.mais}</button>`}
        </div>${linhas}</div>`;
    }).join('');
  }
  document.getElementById('n-itens').textContent = os.itens.length ? `${os.itens.length} ${os.itens.length === 1 ? 'item' : 'itens'}` : '';
  if (itemAberto) desenharFolhaItem();
}

let totalAntes = null;
function atualizarTotais() {
  const t = c.totais(atual.os);
  rolar(document.getElementById('t-pecas'), c.dinheiro(t.pecas));
  rolar(document.getElementById('t-total'), c.dinheiro(t.total), totalAntes != null && t.total < totalAntes);
  rolar(document.getElementById('b-total'), c.dinheiro(t.total), totalAntes != null && t.total < totalAntes);
  totalAntes = t.total;
}

// os numeros dos blocos acendem quando a parte esta completa
function passos() {
  if (!atual) return;
  const { os } = atual;
  const feito = {
    1: !!(os.veiculo.modelo.trim() && os.veiculo.placa.trim() && os.cliente.nome.trim()),
    2: os.itens.length > 0 && os.itens.every((i) => i.descricao.trim() && (i.valor > 0 || i.doCliente)),
    3: c.totais(os).total > 0,
    4: os.pagamento.formas.length > 0 && !!os.prazo,
  };
  for (const [n, ok] of Object.entries(feito)) {
    const el = document.getElementById(`passo-${n}`);
    if (!el || el.classList.contains('pronto') === ok) continue;
    el.classList.toggle('pronto', ok);
    el.innerHTML = ok ? ICONE.check : n;
    el.setAttribute('aria-label', ok ? 'Parte completa' : `Parte ${n}`);
  }
}

const ICONE_CARRO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h14M3 17v-4l2.2-5.2A2 2 0 0 1 7 6.5h10a2 2 0 0 1 1.8 1.3L21 13v4"/><path d="M3 13h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>';
const SETA_DIR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

function campoDoCarro(v, travado, manual = false) {
  if (v.marca && !manual) {
    const versao = v.versao ? restoDaVersao(v.versao, v.modeloBase) : '';
    return `<span class="rotulo" id="r-carro">Carro</span>
      <button type="button" class="carro-escolhido" data-acao="escolher-carro" aria-describedby="r-carro" ${travado ? 'disabled' : ''}>
        <span class="carro-escolhido__icone">${ICONE_CARRO}</span>
        <span class="carro-escolhido__texto"><small>${esc(v.marca)}</small><b>${esc(v.modeloBase || '')}${v.ano ? ` <span class="num">${v.ano}</span>` : ''}</b>
          <small>${esc(versao || 'Versão não informada')}</small></span>
        ${travado ? '' : '<span class="carro-escolhido__trocar">Trocar</span>'}
      </button>`;
  }
  if (v.modelo || manual) {
    return `<label for="modelo">Carro</label>
      <input class="entrada" id="modelo" data-campo="veiculo.modelo" value="${esc(v.modelo)}" placeholder="Marca, modelo e ano" autocapitalize="words" ${travado ? 'readonly' : ''}>
      ${travado ? '' : '<button type="button" class="btn btn--texto dica-botao" data-acao="escolher-carro">Escolher da lista de carros</button>'}`;
  }
  return `<span class="rotulo">Carro</span>
    <button type="button" class="carro-vazio" data-acao="escolher-carro">${ICONE_CARRO}<span>Escolher marca, modelo e ano</span>${SETA_DIR}</button>
    <button type="button" class="btn btn--texto dica-botao" data-acao="carro-manual">Escrever o carro à mão</button>`;
}

function clienteLigadoHtml(os, clientes = atual?.clientes || []) {
  const cli = clientes.find((x) => x.id === os.clienteId);
  if (!cli) return '';
  return `<span class="selo-cliente">${ICONE.check} Cliente cadastrado</span> <a class="link" href="#/cliente/${cli.id}">Ver ficha</a>`
    + (cli.carros.length > 1 && !os.assinatura ? `<span class="carros-do-cliente">${cli.carros.map((k, i) => `<button type="button" class="chip chip--carro" data-acao="carro-do-cliente" data-i="${i}" aria-pressed="${!!k.placa && k.placa === os.veiculo.placa}">${esc(k.modeloBase || k.modelo || 'Carro')}${k.placa ? ` · ${esc(k.placa)}` : ''}</button>`).join('')}</span>` : '');
}

const cabeca = (n, id, titulo, extra = '') => `
  <div class="bloco__cabeca"><span class="bloco__passo" id="passo-${n}" aria-label="Parte ${n}">${n}</span>
  <h2 id="${id}">${titulo}</h2>${extra}</div>`;

// O resumo do carro e do cliente, quando ja esta preenchido
function resumoCarroHtml(os) {
  const v = os.veiculo;
  const cl = os.cliente;
  const carro = v.modelo || [v.marca, v.modeloBase].filter(Boolean).join(' ') || 'Carro não informado';
  const extra = [v.ano, v.km && `${v.km} km`].filter(Boolean).join(' · ');
  const letras = cl.nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return `<div class="rc-linha">${v.placa ? placa(v.placa) : '<span class="rc-semplaca">Sem placa</span>'}
      <div class="rc-texto"><b>${esc(carro)}</b>${extra ? `<small class="num">${esc(extra)}</small>` : ''}</div></div>
    <div class="rc-linha rc-linha--cliente"><span class="rc-letras" aria-hidden="true">${esc(letras || '?')}</span>
      <div class="rc-texto"><b>${esc(cl.nome.trim() || 'Cliente não informado')}</b>${cl.telefone ? `<small class="num">${esc(cl.telefone)}</small>` : ''}</div></div>`;
}

function abrirCarro() {
  const campos = document.getElementById('carro-campos');
  if (!campos || !campos.hidden) return;
  campos.hidden = false;
  document.getElementById('resumo-carro').hidden = true;
  const b = document.getElementById('bt-carro');
  b.textContent = 'Pronto';
  b.setAttribute('aria-expanded', 'true');
}

function fecharCarro() {
  const campos = document.getElementById('carro-campos');
  if (!campos || campos.hidden) return;
  const r = document.getElementById('resumo-carro');
  r.innerHTML = resumoCarroHtml(atual.os);
  campos.hidden = true;
  r.hidden = false;
  const b = document.getElementById('bt-carro');
  b.textContent = atual.os.assinatura ? 'Ver tudo' : 'Editar';
  b.setAttribute('aria-expanded', 'false');
}

function avisosDaOS(os, travado) {
  const vencido = c.orcamentoVencido(os);
  return (travado ? provaHtml(os) : '')
    + (!travado && vencido ? `<p class="aviso aviso--erro">Este orçamento venceu em ${c.dataCurta(c.validadeDoOrcamento(os))}. Mude a data para hoje antes de mandar de novo.</p>` : '')
    + (!travado && os.enviadoEm && !vencido ? `<p class="aviso">Mandado para o cliente em ${new Date(os.enviadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Se mudar algo, mande de novo.</p>` : '');
}

let validarAoAbrir = null; // a etapa 2 achou algo faltando: a etapa 1 mostra onde

// etapa 'pecas': carro e cliente, pecas, valores. etapa 'fechar': pagamento, prazo, garantia, mandar.
async function telaOS(id, etapa = 'pecas') {
  const [os, oficina, precos, clientes] = await Promise.all([banco.ler(id), banco.oficina(), banco.precos(), banco.clientes()]);
  if (!os) { location.hash = '#/'; return; }
  os.cliente.cpf ??= '';
  atual = { os, oficina, precos, clientes };
  itemAberto = null;
  totalAntes = null;
  const travado = !!os.assinatura;
  document.title = `${tituloDa(os)} · ${oficina.nome}`;
  if (etapa === 'fechar') telaFechar(os, travado);
  else telaPecas(os, travado);
  atualizarTotais();
  passos();
  ligarOS();
  if (etapa !== 'fechar' && validarAoAbrir) { const p = validarAoAbrir; validarAoAbrir = null; validar(p); }
}

function telaPecas(os, travado) {
  const ro = travado ? 'readonly' : '';
  const fechado = travado || !!((os.veiculo.placa || os.veiculo.modelo) && os.cliente.nome.trim());
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/" aria-label="Voltar para a lista">${ICONE.voltar}</a>
      <span class="topo__titulo">${tituloDa(os)}</span>
      <span class="salvo" id="salvo" aria-live="polite"></span>
      <a class="btn btn--texto" href="#/folha/${os.id}">${ICONE.folha}<span>Folha</span></a>
    </header>
    <main class="pagina">
      ${avisosDaOS(os, travado)}

      <section class="bloco" aria-labelledby="h-carro">
        <div class="bloco__topo">
          <h2 id="h-carro" class="bloco__nome">Carro e cliente</h2>
          <button type="button" class="btn btn--texto" id="bt-carro" data-acao="editar-carro" aria-expanded="${!fechado}" aria-controls="carro-campos">${fechado ? (travado ? 'Ver tudo' : 'Editar') : 'Pronto'}</button>
        </div>
        <div class="resumo-carro" id="resumo-carro" ${fechado ? '' : 'hidden'}>${resumoCarroHtml(os)}</div>
        <div id="carro-campos" ${fechado ? 'hidden' : ''}>
        <div class="dupla">
          <div class="campo">
            <label for="placa">Placa</label>
            <div class="entrada-acao">
              <input class="entrada" id="placa" data-campo="veiculo.placa" data-formato="placa" value="${esc(os.veiculo.placa)}" placeholder="ABC1D23" autocapitalize="characters" autocomplete="off" aria-describedby="dica-placa" ${ro}>
              ${travado ? '' : `<button type="button" class="btn btn--icone btn--dentro" id="buscar-placa" data-acao="buscar-placa" aria-label="Buscar dados pela placa" title="Buscar dados pela placa">${ICONE.lupa}</button>`}
            </div>
          </div>
          <div class="campo">
            <label for="km">KM</label>
            <input class="entrada num" id="km" data-campo="veiculo.km" data-formato="km" inputmode="numeric" value="${esc(os.veiculo.km)}" placeholder="84.571" ${ro}>
          </div>
        </div>
        <p class="dica-campo" id="dica-placa">${travado ? '' : 'Toque na lupa para puxar o carro pela placa.'}</p>
        <div class="campo" id="campo-carro">${campoDoCarro(os.veiculo, travado)}</div>
        <div class="campo">
          <label for="cliente">Cliente</label>
          <div class="combo">
            <input class="entrada" id="cliente" data-campo="cliente.nome" value="${esc(os.cliente.nome)}" placeholder="Nome, telefone ou CPF" autocomplete="off" autocapitalize="words" aria-describedby="erro-cliente" ${ro}
              role="combobox" aria-expanded="false" aria-controls="sug-cliente" aria-autocomplete="list">
            <ul class="sugestoes sugestoes--cheia" id="sug-cliente" role="listbox" aria-label="Clientes já cadastrados" hidden></ul>
          </div>
          <p class="erro-campo" id="erro-cliente"></p>
          <p class="dica-campo dica-campo--cliente" id="cliente-ligado">${os.clienteId ? clienteLigadoHtml(os) : ''}</p>
        </div>
        <div class="dupla">
          <div class="campo">
            <label for="telefone">WhatsApp</label>
            <input class="entrada num" id="telefone" data-campo="cliente.telefone" data-formato="telefone" type="tel" inputmode="tel" value="${esc(os.cliente.telefone)}" placeholder="(12) 99999-9999" aria-describedby="erro-telefone" ${ro}>
            <p class="erro-campo" id="erro-telefone"></p>
          </div>
          <div class="campo">
            <label for="cpf">CPF <span class="apagado">(se tiver)</span></label>
            <input class="entrada num" id="cpf" data-campo="cliente.cpf" data-formato="cpf" inputmode="numeric" value="${esc(os.cliente.cpf || '')}" placeholder="000.000.000-00" autocomplete="off" aria-describedby="erro-cpf" ${ro}>
            <p class="erro-campo" id="erro-cpf"></p>
          </div>
        </div>
        </div>
      </section>

      <section class="bloco bloco--pecas" aria-labelledby="h-itens">
        <div class="bloco__topo">
          <h2 id="h-itens" class="bloco__nome">Peças e serviços</h2>
          <span class="rotulo num" id="n-itens"></span>
        </div>
        ${travado ? '' : `<div class="add-itens">
          <button type="button" class="btn btn--primary add-voz" data-acao="falar">${MICROFONE} Falar as peças</button>
          <button type="button" class="btn btn--secondary add-item" data-acao="novo-item">${ICONE.mais} Peça</button>
        </div>
        <p class="dica-fala">Ex.: “disco de freio 2 por 150, pastilha do cliente, mão de obra 450”</p>`}
        <p class="erro-campo" id="erro-itens"></p>
        <div class="itens" id="itens"></div>
      </section>

      <section class="bloco" aria-labelledby="h-totais">
        <h2 id="h-totais" class="bloco__nome">Valores</h2>
        <div class="totais">
          <div class="totais__linha"><span>Peças</span><b class="num rola" id="t-pecas" style="font-weight:500"></b></div>
          <div class="totais__linha">
            <label for="mao">Mão de obra</label>
            <div class="prefixo"><input class="entrada num" id="mao" data-campo="maoDeObra" data-formato="dinheiro" inputmode="decimal" value="${c.valorNoCampo(os.maoDeObra)}" placeholder="0,00" ${ro}></div>
          </div>
          <div class="totais__linha">
            <label for="desconto">Desconto</label>
            <div class="prefixo"><input class="entrada num" id="desconto" data-campo="desconto" data-formato="dinheiro" inputmode="decimal" value="${c.valorNoCampo(os.desconto)}" placeholder="0,00" ${ro}></div>
          </div>
          <div class="totais__linha totais__final"><span>Total</span><span class="num rola" id="t-total"></span></div>
        </div>
      </section>

      ${travado
        ? `<section class="bloco" aria-labelledby="h-mudar"><h2 id="h-mudar" style="margin-bottom:8px">Precisa mudar algo?</h2>
            <p class="apagado" style="margin-bottom:14px">A versão assinada fica guardada. A nova vira orçamento e o cliente assina outra vez.</p>
            <button type="button" class="btn btn--secondary btn--largo" data-acao="nova-versao">${ICONE.caneta} Abrir nova versão</button></section>`
        : '<div style="text-align:center;margin-top:12px"><button type="button" class="btn btn--texto btn--perigo" data-acao="apagar">Apagar este orçamento</button></div>'}
    </main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro">
      <div class="barra__total"><span class="rotulo">Total</span><b class="num rola" id="b-total"></b></div>
      <a class="btn btn--primary" href="#/os/${os.id}/fechar">${travado ? 'Ver o combinado' : 'Continuar'} ${SETA}</a>
    </div>
  </nav>`;
  desenharItens();
}

function telaFechar(os, travado) {
  const ro = travado ? 'readonly' : '';
  const p = os.pagamento || { formas: [] };
  const formas = Object.entries(c.FORMAS_DE_PAGAMENTO).map(([k, t]) =>
    `<button type="button" class="chip" data-forma="${k}" aria-pressed="${p.formas.includes(k)}" ${travado ? 'disabled' : ''}>${ICONE.check}${k === 'entrada' ? 'Entrada + resto' : t}</button>`).join('');
  const t = c.totais(os);
  const doCliente = os.itens.filter((i) => i.doCliente && i.descricao.trim());
  const carro = [os.veiculo.modeloBase || os.veiculo.modelo, os.veiculo.placa, os.cliente.nome.trim().split(/\s+/)[0]].filter(Boolean).join(' · ');
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/os/${os.id}" aria-label="Voltar para as peças">${ICONE.voltar}</a>
      <span class="topo__titulo">Fechar e mandar</span>
      <span class="salvo" id="salvo" aria-live="polite"></span>
      <a class="btn btn--texto" href="#/folha/${os.id}">${ICONE.folha}<span>Folha</span></a>
    </header>
    <main class="pagina pagina--barra-dupla">
      ${avisosDaOS(os, travado)}

      <a class="resumo-escuro" href="#/os/${os.id}">
        <span class="resumo-escuro__texto">
          <small>${esc(carro || tituloDa(os))}</small>
          <b class="num rola" id="t-total"></b>
          <small class="num">${os.itens.length} ${os.itens.length === 1 ? 'item' : 'itens'}${t.mao ? ` · mão de obra ${c.dinheiro(t.mao)}` : ''}</small>
        </span>
        <span class="resumo-escuro__ver">Ver peças</span>
      </a>

      <section class="bloco" aria-labelledby="h-pag">
        <h2 id="h-pag" class="bloco__nome">Pagamento</h2>
        <p class="dica-bloco">Marque todas as formas que o cliente pode usar.</p>
        <div class="chips chips--grade" role="group" aria-labelledby="h-pag">${formas}</div>
        <div class="campo revela campo--linha" id="campo-entrada" ${p.formas.includes('entrada') ? '' : 'hidden'}>
          <label for="entrada">Valor da entrada</label>
          <div class="prefixo"><input class="entrada num" id="entrada" data-campo="pagamento.entrada" data-formato="dinheiro" inputmode="decimal" value="${c.valorNoCampo(p.entrada)}" placeholder="0,00" ${ro}></div>
        </div>
      </section>

      <section class="bloco" aria-labelledby="h-prazo">
        <h2 id="h-prazo" class="bloco__nome">Prazo</h2>
        <div class="dupla">
          <div class="campo">
            <label for="inicio">Começa</label>
            <input class="entrada" id="inicio" type="date" data-campo="inicio" value="${esc(os.inicio || '')}" ${ro}>
          </div>
          <div class="campo">
            <label for="prazo">Entrega</label>
            <input class="entrada" id="prazo" type="date" data-campo="prazo" value="${esc(os.prazo)}" ${ro}>
          </div>
        </div>
        <div class="campo">
          <label for="data">Data do orçamento</label>
          <input class="entrada" id="data" type="date" data-campo="data" value="${esc(os.data)}" aria-describedby="dica-data" ${ro}>
          <p class="dica-campo" id="dica-data">Vale ${c.VALIDADE_ORCAMENTO_DIAS} dias, até ${c.dataCurta(c.validadeDoOrcamento(os))}.</p>
        </div>
      </section>

      <section class="bloco" aria-labelledby="h-gar">
        <h2 id="h-gar" class="bloco__nome">Garantia e peças</h2>
        <div class="caixa-opcoes">
          <div class="caixa-opcoes__linha">
            <label for="garantia">Garantia</label>
            <select class="entrada entrada--curta" id="garantia" data-campo="garantiaDias" ${travado ? 'disabled' : ''}>
              ${GARANTIAS.slice(1).map(([v, tx]) => `<option value="${v}" ${os.garantiaDias === v ? 'selected' : ''}>${tx}</option>`).join('')}
            </select>
          </div>
          <label class="caixa-opcoes__linha interruptor">
            <span>Peças originais de fábrica<small>Desligado: as peças da oficina são de reposição.</small></span>
            <input type="checkbox" class="sr" data-campo="pecasOriginais" role="switch" ${os.pecasOriginais !== false ? 'checked' : ''} ${travado ? 'disabled' : ''}>
            <span class="interruptor__trilho" aria-hidden="true"></span>
          </label>
          ${doCliente.length ? `<p class="caixa-opcoes__nota">${doCliente.length === 1 ? 'Peça trazida' : 'Peças trazidas'} pelo cliente, sem garantia: ${esc(doCliente.map((i) => i.descricao.trim()).join(', '))}.</p>` : ''}
        </div>
      </section>

      <section class="bloco" aria-labelledby="h-obs">
        <h2 class="bloco__nome" id="h-obs"><label for="obs">Observações</label></h2>
        <textarea class="entrada" id="obs" data-campo="observacoes" rows="2" placeholder="Barulho na suspensão dianteira; cliente traz o carro às 8h" aria-describedby="dica-obs" ${ro}>${esc(os.observacoes)}</textarea>
        <p class="dica-campo" id="dica-obs">Sai na folha e no que o cliente assina.</p>
      </section>
    </main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro barra__dentro--dupla">
      ${travado
        ? `<a class="btn btn--primary btn--largo" href="#/folha/${os.id}">${ICONE.folha} Folha e PDF</a>`
        : `<button type="button" class="btn btn--primary btn--zap btn--largo" data-acao="enviar">${ICONE.conversa} Mandar para o cliente assinar</button>
           <button type="button" class="btn btn--secondary btn--largo" data-acao="assinar-aqui">${ICONE.caneta} O cliente está aqui: assinar agora</button>`}
    </div>
  </nav>`;
}

function formatar(campo, valor) {
  switch (campo.dataset.formato) {
    case 'placa': return c.formatarPlaca(valor);
    case 'telefone': return c.formatarTelefone(valor);
    case 'km': return c.formatarKm(valor);
    case 'cpf': return formatarCpf(valor);
    default: return valor;
  }
}

function pulso(el) { if (!el) return; el.classList.remove('mudou'); void el.offsetWidth; el.classList.add('mudou'); }

function ligarOS() {
  const { os } = atual;
  ouvintes?.abort();
  ouvintes = new AbortController();
  const signal = ouvintes.signal;
  app.addEventListener('input', aoDigitar, { signal });
  app.addEventListener('change', aoMudar, { signal });
  document.addEventListener('click', aoClicar, { signal });
  app.addEventListener('focusout', aoSair, { signal });
  app.addEventListener('keydown', aoTeclar, { signal });

  function aoDigitar(e) {
    const t = e.target;
    if (t.dataset.campo) {
      if (t.type === 'checkbox' || t.tagName === 'SELECT') return;
      let v = t.value;
      if (t.dataset.formato === 'dinheiro') v = c.lerDinheiro(v);
      else if (['placa', 'telefone', 'km', 'cpf'].includes(t.dataset.formato)) {
        const f = formatar(t, v);
        if (f !== v && e.inputType !== 'deleteContentBackward') { t.value = f; v = f; }
      }
      por(os, t.dataset.campo, v);
      limparErro(t);
      if (t.dataset.campo === 'cliente.nome') {
        if (os.clienteId) { os.clienteId = null; document.getElementById('cliente-ligado').innerHTML = ''; }
        mostrarClientes(t.value);
      }
      if (t.dataset.campo === 'veiculo.placa') tentarPlaca();
      if (['maoDeObra', 'desconto'].includes(t.dataset.campo)) atualizarTotais();
      agendarSalvar();
      return;
    }
    if (t.dataset.item !== undefined && t.dataset.k !== 'garantiaDias' && t.dataset.k !== 'sistema') {
      const i = Number(t.dataset.item);
      const it = os.itens[i];
      if (t.dataset.k === 'descricao') {
        it.descricao = t.value;
        mostrarSugestoes(t, i);
        limparErro(document.getElementById('erro-itens'));
      } else if (t.dataset.k === 'valor') {
        it.valor = c.lerDinheiro(t.value);
        delete it.unitario;
        atualizarTotais();
      }
      agendarSalvar();
    }
  }

  function aoMudar(e) {
    const t = e.target;
    if (t.dataset.campo && t.type === 'checkbox') { por(os, t.dataset.campo, t.checked); agendarSalvar(); }
    else if (t.dataset.campo && t.tagName === 'SELECT') { por(os, t.dataset.campo, Number(t.value)); agendarSalvar(); }
    else if (t.dataset.k === 'sistema') {
      const it = os.itens[Number(t.dataset.item)];
      it.sistema = t.value;
      it.sistemaFixo = true;
      desenharItens(it);
      document.getElementById(`sis-${os.itens.indexOf(it)}`)?.focus({ preventScroll: true });
      agendarSalvar();
      recado(`${it.descricao || 'Item'}: ${nomeDoSistema(t.value)}`);
    }
    else if (t.dataset.k === 'garantiaDias') {
      os.itens[Number(t.dataset.item)].garantiaDias = t.value === '' ? null : Number(t.value);
      agendarSalvar();
      recado('Garantia do item mudada');
    }
  }

  function aoSair(e) {
    const t = e.target;
    if ((t.dataset.formato === 'dinheiro' || t.dataset.k === 'valor') && !t.readOnly) t.value = c.valorNoCampo(c.lerDinheiro(t.value));
    if (t.dataset.k === 'descricao') setTimeout(() => esconderSugestoes(Number(t.dataset.item)), 150);
    // a peca so muda de grupo quando o foco sai da lista: redesenhar no meio fecharia o teclado do iPhone
    if (t.id === 'cliente') setTimeout(esconderClientes, 150);
    if (t.id === 'cpf' && t.value && !cpfValido(t.value)) marcarErro('cpf', 'erro-cpf', 'Esse CPF não confere. Veja se faltou ou trocou algum número.');
  }

  function aoTeclar(e) {
    const t = e.target;
    if (t.id === 'cliente') { tecladoDoCombo(e, 'sug-cliente', (li) => escolherCliente(li.dataset.cli)); return; }
    if (t.dataset.k !== 'descricao') return;
    const lista = document.getElementById(`sug-${t.dataset.item}`);
    if (lista.hidden) {
      if (e.key === 'Enter') { e.preventDefault(); document.getElementById(`valor-${t.dataset.item}`)?.focus(); }
      return;
    }
    const itens = [...lista.children];
    let i = itens.findIndex((li) => li.getAttribute('aria-selected') === 'true');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      i = e.key === 'ArrowDown' ? (i + 1) % itens.length : (i - 1 + itens.length) % itens.length;
      itens.forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      escolherSugestao(Number(t.dataset.item), itens[Math.max(0, i)].dataset.n);
    } else if (e.key === 'Escape') {
      esconderSugestoes(Number(t.dataset.item));
    }
  }

  async function aoClicar(e) {
    const b = e.target.closest('[data-acao], [data-forma], [data-sug], [data-cli]');
    if (!b || !document.contains(b)) return;
    if (b.dataset.cli) { escolherCliente(b.dataset.cli); return; }
    if (b.dataset.sug !== undefined) { escolherSugestao(Number(b.dataset.i), b.dataset.n); return; }
    if (b.dataset.forma) {
      if (b.disabled) return;
      const f = b.dataset.forma;
      const fs = new Set(os.pagamento.formas);
      fs.has(f) ? fs.delete(f) : fs.add(f);
      os.pagamento.formas = Object.keys(c.FORMAS_DE_PAGAMENTO).filter((k) => fs.has(k));
      b.setAttribute('aria-pressed', String(fs.has(f)));
      const ent = document.getElementById('campo-entrada');
      ent.hidden = !fs.has('entrada');
      if (f === 'entrada' && fs.has('entrada')) document.getElementById('entrada').focus();
      agendarSalvar();
      return;
    }
    const i = Number(b.dataset.i);
    switch (b.dataset.acao) {
      case 'falar': await falarNoOrcamento(); break;
      case 'novo-item': {
        const novo = { descricao: '', qtd: 1, valor: 0, comprada: false, garantiaDias: null, ...(b.dataset.sistema ? { sistema: b.dataset.sistema, sistemaFixo: true } : {}) };
        os.itens.push(novo);
        desenharItens(novo);
        abrirItem(novo, `#desc-${os.itens.indexOf(novo)}`);
        break;
      }
      case 'abrir-item': abrirItem(os.itens[i]); break;
      case 'fechar-item': fecharItem(); break;
      case 'editar-carro': {
        if (document.getElementById('carro-campos')?.hidden) abrirCarro(); else fecharCarro();
        break;
      }
      case 'mais':
      case 'menos': {
        const it = os.itens[i];
        it.qtd = Math.max(1, Math.min(99, it.qtd + (b.dataset.acao === 'mais' ? 1 : -1)));
        const out = document.getElementById(`qtd-${i}`);
        out.textContent = it.qtd;
        pulso(out);
        b.parentElement.querySelector('[data-acao="menos"]').disabled = it.qtd <= 1;
        if (it.unitario) {
          it.valor = Math.round(it.unitario * it.qtd * 100) / 100;
          document.getElementById(`valor-${i}`).value = c.valorNoCampo(it.valor);
          atualizarTotais();
        }
        agendarSalvar();
        break;
      }
      case 'comprada': {
        const it = os.itens[i];
        it.comprada = !it.comprada;
        b.setAttribute(b.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', String(it.comprada));
        pulso(b);
        recado(it.comprada ? `${it.descricao || 'Peça'}: comprada` : `${it.descricao || 'Peça'}: falta comprar`);
        agendarSalvar();
        break;
      }
      case 'do-cliente': {
        // peca do cliente: sem garantia e nada a comprar; voltar para a oficina devolve a garantia da OS
        const it = os.itens[i];
        const quer = b.dataset.quem === 'cliente';
        if (!!it.doCliente === quer) break;
        if (quer) { it.doCliente = true; it.garantiaDias = 0; it.comprada = false; }
        else { delete it.doCliente; it.garantiaDias = null; }
        desenharFolhaItem(`[data-acao="do-cliente"][data-quem="${b.dataset.quem}"]`);
        atualizarTotais();
        agendarSalvar();
        recado(it.doCliente ? `${it.descricao || 'Peça'}: o cliente traz, sem garantia` : `${it.descricao || 'Peça'}: a oficina fornece, com a garantia da OS`);
        break;
      }
      case 'tirar': {
        const nome = os.itens[i]?.descricao;
        itemAberto = null;
        os.itens.splice(i, 1);
        const d = document.getElementById('folha-item');
        if (d?.open) d.close();
        desenharItens();
        atualizarTotais();
        agendarSalvar();
        recado(nome ? `${nome} saiu da lista` : 'Item tirado');
        break;
      }
      case 'apagar': {
        if (b.dataset.confirmar !== '1') {
          b.dataset.confirmar = '1';
          b.textContent = 'Toque de novo para apagar';
          setTimeout(() => { if (b.isConnected) { b.dataset.confirmar = ''; b.textContent = 'Apagar este orçamento'; } }, 4000);
          return;
        }
        await banco.apagar(os.id);
        atual = null;
        location.hash = '#/';
        recado('Orçamento apagado');
        break;
      }
      case 'enviar': await enviar(); break;
      case 'escolher-carro': await abrirEscolhaDoCarro(); break;
      case 'carro-manual': {
        document.getElementById('campo-carro').innerHTML = campoDoCarro(os.veiculo, false, true);
        document.getElementById('modelo').focus();
        break;
      }
      case 'buscar-placa': await buscarPlaca(); break;
      case 'carro-do-cliente': {
        const cli = atual.clientes.find((x) => x.id === os.clienteId);
        const k = cli?.carros[i];
        if (!k) break;
        usarCarro(k);
        recado(`${k.modeloBase || k.modelo}${k.placa ? ` · ${k.placa}` : ''}`);
        break;
      }
      case 'assinar-aqui': {
        if (!prontoParaMandar(os)) { voltarParaCorrigir(os); return; }
        await salvarAgora();
        await aprenderPrecos();
        await lembrarCliente();
        location.href = `assinar.html?t=${encodeURIComponent(os.token)}&aqui=1`;
        break;
      }
      case 'nova-versao': {
        if (b.dataset.confirmar !== '1') {
          b.dataset.confirmar = '1';
          b.lastChild.textContent = ' Toque de novo para abrir';
          setTimeout(() => { if (b.isConnected) { b.dataset.confirmar = ''; b.lastChild.textContent = ' Abrir nova versão'; } }, 4000);
          return;
        }
        await banco.novaVersao(os.id);
        recado('Nova versão aberta. A assinada fica guardada.', 3500);
        html.dataset.direcao = 'nada';
        telaOS(os.id);
        break;
      }
    }
  }
}

async function abrirEscolhaDoCarro() {
  const { os, oficina } = atual;
  const r = await escolherCarro(os.veiculo, { marcasDaOficina: String(oficina.marcas || '').split(/,| e /).map((x) => x.trim()).filter(Boolean) });
  if (!r || !atual || atual.os !== os) return;
  if (r.manual) {
    document.getElementById('campo-carro').innerHTML = campoDoCarro(os.veiculo, false, true);
    document.getElementById('modelo').focus();
    return;
  }
  usarCarro(r);
  recado(`${r.marca} ${r.modeloBase} ${r.ano}`);
}

// poe um carro (escolhido na lista ou do cadastro) na OS, sem apagar a placa e o KM digitados
function usarCarro(k) {
  const { os } = atual;
  for (const campo of ['marca', 'modeloBase', 'versao', 'ano']) os.veiculo[campo] = k[campo] ?? '';
  os.veiculo.modelo = k.marca ? nomeDoCarro(k) : (k.modelo || '');
  if (k.placa) { os.veiculo.placa = k.placa; document.getElementById('placa').value = k.placa; }
  document.getElementById('campo-carro').innerHTML = campoDoCarro(os.veiculo, false);
  document.getElementById('campo-carro').classList.add('revela');
  const ligado = document.getElementById('cliente-ligado');
  if (ligado && os.clienteId) ligado.innerHTML = clienteLigadoHtml(os);
  agendarSalvar();
}

function tentarPlaca() {
  const { os, clientes } = atual;
  if (os.cliente.nome.trim()) return;
  const achado = clientePorPlaca(clientes, os.veiculo.placa);
  if (!achado) return;
  preencherCliente(achado.cliente);
  usarCarro(achado.carro);
  if (achado.carro.km) document.getElementById('km').placeholder = `última: ${achado.carro.km}`;
  recado(`${achado.carro.modeloBase || achado.carro.modelo} de ${achado.cliente.nome}`, 3200);
}


const VALIDADE_PLACA = 60 * 24 * 60 * 60 * 1000; // 60 dias

// Guarda a consulta no próprio celular: placa repetida não gasta internet.
function lerCachePlaca(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return null;
    const { quando, dados } = JSON.parse(bruto);
    if (!quando || !dados || Date.now() - quando > VALIDADE_PLACA) { localStorage.removeItem(chave); return null; }
    return dados;
  } catch { return null; }
}

function gravarCachePlaca(chave, dados) {
  try { localStorage.setItem(chave, JSON.stringify({ quando: Date.now(), dados })); } catch { /* sem espaço */ }
}

// Consulta a placa em segundo plano (scraper placafipe.com via servidor local)
// e preenche os dados do veículo automaticamente.
async function buscarPlaca() {
  const { os, clientes } = atual || {};
  if (!os || os.assinatura) return;
  const placa = String(os.veiculo.placa || '').trim();
  const limpa = placa.replace(/[^A-Za-z0-9]/g, '');
  if (limpa.length < 7) { recado('Digite a placa completa primeiro.'); document.getElementById('placa')?.focus(); return; }

  const botao = document.getElementById('buscar-placa');
  const dica = document.getElementById('dica-placa');
  if (botao) { botao.disabled = true; botao.classList.add('girando'); botao.setAttribute('aria-busy', 'true'); }
  const chave = `stilocar:placa:${limpa.toUpperCase()}`;
  try {
    // Placa já consultada neste celular: usa o que está salvo e nem vai na rede.
    let d = lerCachePlaca(chave);
    if (!d) {
      if (dica) dica.textContent = 'Buscando dados da placa…';
      recado('Buscando placa…', 2000);
      if (navigator.onLine === false) throw new Error('Sem internet agora. Preencha o carro manualmente.');
      const ctrl = new AbortController();
      const limite = setTimeout(() => ctrl.abort(), 45000);
      try {
        const r = await fetch(`api/placa/${encodeURIComponent(limpa)}`, { cache: 'no-store', signal: ctrl.signal });
        if (r.status === 404) throw new Error('A busca de placa precisa do servidor local. No celular, abra o endereço mostrado no PC (ex.: http://192.168.x.x:8640).');
        const corpo = await r.json().catch(() => ({}));
        if (!r.ok || !corpo?.ok) throw new Error(corpo?.erro || 'Não foi possível consultar a placa.');
        d = corpo.dados;
      } finally {
        clearTimeout(limite);
      }
      if (!d || (!d.marca && !d.modeloBase)) throw new Error('Placa não encontrada.');
      gravarCachePlaca(chave, d);
    }

    const v = os.veiculo;
    const temCarro = !!(v.modelo && v.modelo.trim());
    if (temCarro && v.marca) {
      if (!v.cor && d.cor) v.cor = d.cor;
      if (!v.combustivel && d.combustivel) v.combustivel = d.combustivel;
      if (!v.versao && d.versao) v.versao = d.versao;
    } else {
      v.marca = d.marca || v.marca || '';
      v.modeloBase = d.modeloBase || v.modeloBase || '';
      v.ano = d.ano || v.ano || null;
      v.versao = d.versao || v.versao || '';
      v.modelo = [v.marca, v.modeloBase, v.ano].filter(Boolean).join(' ');
      v.cor = d.cor || v.cor || '';
      v.combustivel = d.combustivel || v.combustivel || '';
      v.municipio = d.municipio || '';
      v.uf = d.uf || '';
    }

    document.getElementById('campo-carro').innerHTML = campoDoCarro(v, false);
    document.getElementById('campo-carro').classList.add('revela');
    agendarSalvar();

    const achado = clientePorPlaca(clientes, v.placa);
    if (achado && !os.cliente.nome.trim()) { preencherCliente(achado.cliente); }

    const resumo = [d.marca, d.modeloBase, d.ano].filter(Boolean).join(' ');
    recado(resumo ? `Encontrado: ${resumo}` : 'Dados da placa preenchidos.', 3200);
    if (dica) dica.textContent = [d.cor, d.combustivel, d.municipio && d.uf ? `${d.municipio}/${d.uf}` : ''].filter(Boolean).join(' · ') || 'Dados puxados pela placa.';
  } catch (e) {
    console.error('buscarPlaca', e);
    if (e?.name === 'AbortError') e = new Error('A consulta demorou. Tente de novo.');
    if (dica) dica.textContent = 'Não deu para puxar a placa. Confira o número ou preencha o carro manualmente.';
    recado(e.message || 'Não deu para consultar a placa.', 4200);
  } finally {
    const b = document.getElementById('buscar-placa');
    if (b) { b.disabled = false; b.classList.remove('girando'); b.removeAttribute('aria-busy'); }
  }
}

function preencherCliente(cli) {
  const { os } = atual;
  os.clienteId = cli.id;
  os.cliente = { nome: cli.nome, telefone: cli.telefone || '', cpf: cli.cpf || '' };
  for (const [id, v] of [['cliente', cli.nome], ['telefone', cli.telefone], ['cpf', cli.cpf]]) {
    const el = document.getElementById(id);
    el.value = v || '';
    limparErro(el);
  }
  document.getElementById('cliente-ligado').innerHTML = clienteLigadoHtml(os);
  agendarSalvar();
}

function escolherCliente(id) {
  const { os, clientes } = atual;
  const cli = clientes.find((x) => x.id === id);
  if (!cli) return;
  esconderClientes();
  preencherCliente(cli);
  const semCarro = !os.veiculo.placa && !os.veiculo.modelo;
  if (semCarro && cli.carros.length === 1) usarCarro(cli.carros[0]);
  recado(cli.carros.length > 1 && semCarro ? `${cli.nome}: escolha qual carro` : cli.nome);
}

function mostrarClientes(texto) {
  const lista = document.getElementById('sug-cliente');
  const achados = buscarClientes(atual.clientes, texto);
  const input = document.getElementById('cliente');
  if (!achados.length) { esconderClientes(); return; }
  lista.innerHTML = achados.map((cl) => `<li role="option" data-cli="${cl.id}" aria-selected="false">
    <span><b>${esc(cl.nome)}</b><small>${esc([cl.telefone, cl.carros.map((k) => k.placa || k.modeloBase || k.modelo).filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</small></span></li>`).join('');
  lista.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function esconderClientes() {
  const lista = document.getElementById('sug-cliente');
  if (!lista || lista.hidden) return;
  lista.hidden = true;
  document.getElementById('cliente')?.setAttribute('aria-expanded', 'false');
}

function tecladoDoCombo(e, idLista, escolher) {
  const lista = document.getElementById(idLista);
  if (!lista || lista.hidden) return;
  const itens = [...lista.children];
  let i = itens.findIndex((li) => li.getAttribute('aria-selected') === 'true');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    i = e.key === 'ArrowDown' ? (i + 1) % itens.length : (i - 1 + itens.length) % itens.length;
    itens.forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
  } else if (e.key === 'Enter') {
    e.preventDefault();
    escolher(itens[Math.max(0, i)]);
  } else if (e.key === 'Escape') {
    lista.hidden = true;
  }
}

async function lembrarCliente() {
  if (!atual) return;
  const cli = await banco.lembrarCliente(atual.os.id);
  if (cli) atual.os.clienteId = cli.id;
}

function mostrarSugestoes(input, i) {
  const lista = document.getElementById(`sug-${i}`);
  const sug = c.sugerirPrecos(atual.precos, input.value);
  if (!sug.length || input.readOnly) { esconderSugestoes(i); return; }
  const novo = lista.hidden;
  lista.innerHTML = sug.map((s, j) => `<li role="option" data-sug data-i="${i}" data-n="${j}" aria-selected="false">
    <span>${esc(s.nome)}</span><small class="num">${c.dinheiro(s.unitario)} cada</small></li>`).join('');
  lista._sug = sug;
  if (novo) { lista.hidden = false; input.setAttribute('aria-expanded', 'true'); }
}

function esconderSugestoes(i) {
  const lista = document.getElementById(`sug-${i}`);
  if (!lista || lista.hidden) return;
  lista.hidden = true;
  document.getElementById(`desc-${i}`)?.setAttribute('aria-expanded', 'false');
}

// Depois de escrever o nome: se a peca mudou de parte do carro, redesenha e devolve o foco ao mesmo campo
function regrupar() {
  if (!atual || atual.os.assinatura || !document.getElementById('itens')) return;
  const tela = [...document.querySelectorAll('#itens .item')].map((el) => el.closest('.grupo')?.dataset.sistema || null);
  const agora = atual.os.itens.map(sistemaDoItem);
  const ordem = atual.os.itens.map(ordemDoItem);
  const emOrdem = ordem.every((o, i) => i === 0 || ordem[i - 1] <= o);
  if (emOrdem && tela.length === agora.length && tela.every((s, i) => s === agora[i])) return;
  const ativo = document.activeElement;
  const k = ativo?.dataset?.k;
  const item = ativo?.dataset?.item !== undefined ? atual.os.itens[Number(ativo.dataset.item)] : null;
  const ids = { descricao: 'desc', valor: 'valor', sistema: 'sis', garantiaDias: 'gar' };
  desenharItens();
  if (item && ids[k]) document.getElementById(`${ids[k]}-${atual.os.itens.indexOf(item)}`)?.focus({ preventScroll: true });
}

// A folha de falar: o que foi lido entra na lista (ja na parte do carro certa) e os valores entram nos campos
async function falarNoOrcamento() {
  const r = await falarPecas({ precos: atual.precos });
  if (!r || !atual) return;
  const { os } = atual;
  const novos = r.itens.map((it) => ({
    descricao: it.descricao, qtd: it.qtd, valor: it.valor, ...(it.unitario ? { unitario: it.unitario } : {}),
    comprada: false, garantiaDias: it.doCliente ? 0 : null, ...(it.doCliente ? { doCliente: true } : {}),
  }));
  os.itens.push(...novos);
  if (r.maoDeObra != null) { os.maoDeObra = r.maoDeObra; const m = document.getElementById('mao'); if (m) m.value = c.valorNoCampo(r.maoDeObra); }
  if (r.desconto != null) { os.desconto = r.desconto; const d = document.getElementById('desconto'); if (d) d.value = c.valorNoCampo(r.desconto); }
  desenharItens();
  for (const it of novos) document.getElementById(`linha-${os.itens.indexOf(it)}`)?.classList.add('chegou');
  limparErro(document.getElementById('erro-itens'));
  atualizarTotais();
  agendarSalvar();
  const semPreco = r.itens.filter((it) => it.semPreco).length;
  const partes = [novos.length ? `${novos.length} ${novos.length === 1 ? 'item entrou' : 'itens entraram'}` : '', r.maoDeObra != null ? 'mão de obra' : '', r.desconto != null ? 'desconto' : ''].filter(Boolean).join(', ');
  recado(semPreco ? `${partes}. Falta o preço de ${semPreco}.` : `${partes || 'Nada entrou'}.`, 3500);
  const primeiro = novos.find((it) => !(it.valor > 0) && !it.doCliente) || novos[0];
  if (primeiro) document.getElementById(`linha-${os.itens.indexOf(primeiro)}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function escolherSugestao(i, n) {
  const lista = document.getElementById(`sug-${i}`);
  const s = lista?._sug?.[Number(n)];
  if (!s) return;
  const it = atual.os.itens[i];
  it.descricao = s.nome;
  it.unitario = s.unitario;
  it.valor = Math.round(s.unitario * it.qtd * 100) / 100;
  document.getElementById(`desc-${i}`).value = s.nome;
  const v = document.getElementById(`valor-${i}`);
  v.value = c.valorNoCampo(it.valor);
  pulso(v.parentElement);
  esconderSugestoes(i);
  atualizarTotais();
  agendarSalvar();
  recado(`${s.nome}: ${c.dinheiro(s.unitario)} cada`);
}

function limparErro(el) {
  if (!el) return;
  if (el.classList?.contains('erro-campo')) { el.textContent = ''; return; }
  el.removeAttribute('aria-invalid');
  const id = el.getAttribute('aria-describedby');
  if (id) document.getElementById(id).textContent = '';
}

function marcarErro(campoId, erroId, texto) {
  const campo = document.getElementById(campoId);
  if (campo) campo.setAttribute('aria-invalid', 'true');
  document.getElementById(erroId).textContent = texto;
  return campo;
}

function validar({ precisaTelefone = false } = {}) {
  const { os } = atual;
  const erros = [];
  if (!os.cliente.nome.trim()) erros.push(marcarErro('cliente', 'erro-cliente', 'Escreva o nome do cliente.'));
  if (os.cliente.cpf && !cpfValido(os.cliente.cpf)) erros.push(marcarErro('cpf', 'erro-cpf', 'Esse CPF não confere. Corrija ou apague.'));
  if (precisaTelefone && os.cliente.telefone && !c.telefoneWhatsApp(os.cliente.telefone)) {
    erros.push(marcarErro('telefone', 'erro-telefone', 'Escreva o número com DDD, como (12) 99999-9999.'));
  }
  if (erros.length) abrirCarro();
  const vazios = os.itens.filter((it) => !it.descricao.trim() && !(it.valor > 0));
  if (vazios.length) { os.itens = os.itens.filter((it) => it.descricao.trim() || it.valor > 0); desenharItens(); }
  const semValor = os.itens.findIndex((it) => it.descricao.trim() && !(it.valor > 0) && !it.doCliente);
  if (!os.itens.length && !(os.maoDeObra > 0)) {
    document.getElementById('erro-itens').textContent = 'Coloque pelo menos uma peça, um serviço ou a mão de obra.';
    erros.push(document.querySelector('[data-acao="novo-item"]'));
  } else if (semValor >= 0) {
    document.getElementById('erro-itens').textContent = `Falta o valor do item ${semValor + 1}.`;
    if (!erros.length) { abrirItem(os.itens[semValor]); erros.push(document.getElementById(`valor-${semValor}`)); }
    else erros.push(document.getElementById(`linha-${semValor}`));
  }
  if (erros.length) {
    erros[0]?.focus({ preventScroll: true });
    erros[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    recado(erros.length === 1 ? 'Falta 1 coisa para mandar' : `Faltam ${erros.length} coisas para mandar`);
    return false;
  }
  return true;
}

// A etapa 2 confere sem tela: o que falta esta na etapa 1, que abre mostrando
function prontoParaMandar(os, { precisaTelefone = false } = {}) {
  if (!os.cliente.nome.trim()) return false;
  if (os.cliente.cpf && !cpfValido(os.cliente.cpf)) return false;
  if (precisaTelefone && os.cliente.telefone && !c.telefoneWhatsApp(os.cliente.telefone)) return false;
  const cheios = os.itens.filter((it) => it.descricao.trim() || it.valor > 0);
  if (!cheios.length && !(os.maoDeObra > 0)) return false;
  return !cheios.some((it) => it.descricao.trim() && !(it.valor > 0) && !it.doCliente);
}

function voltarParaCorrigir(os, opcoes = {}) {
  validarAoAbrir = opcoes;
  location.hash = `#/os/${os.id}`;
}

async function enviar() {
  const { os, oficina } = atual;
  if (!prontoParaMandar(os, { precisaTelefone: true })) { voltarParaCorrigir(os, { precisaTelefone: true }); return; }
  if (c.orcamentoVencido(os)) { recado('Este orçamento venceu. Mude a data para hoje.', 4000); document.getElementById('data').focus(); return; }
  os.enviadoEm = new Date().toISOString();
  await salvarAgora();
  await aprenderPrecos();
  await lembrarCliente();
  await banco.registrar(os.id, 'enviado', `WhatsApp ${os.cliente.telefone || 'sem número'}`);
  const link = new URL(`assinar.html?t=${encodeURIComponent(os.token)}`, location.href).href;
  const msg = c.mensagemParaAssinar(os, oficina, link);
  const numero = c.telefoneWhatsApp(os.cliente.telefone);
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  html.dataset.direcao = 'nada';
  telaOS(os.id, 'fechar');
}

// ================= FOLHA =================
async function telaFolha(id) {
  const [os, oficina] = await Promise.all([banco.ler(id), banco.oficina()]);
  if (!os) { location.hash = '#/'; return; }
  document.title = `${tituloDa(os)} · ${oficina.nome}`;
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/os/${os.id}" aria-label="Voltar para o orçamento">${ICONE.voltar}</a>
      <span class="topo__titulo">Folha · ${tituloDa(os)}</span>
    </header>
    <main class="pagina">${await folhaHtml(os, oficina)}</main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro"><button type="button" class="btn btn--primary" id="imprimir">${ICONE.folha} Imprimir ou salvar PDF</button></div>
  </nav>`;
  document.getElementById('imprimir').onclick = () => window.print();
}

// ================= CLIENTES =================
let buscaClientes = '';

async function telaClientes() {
  const [clientes, ordens] = await Promise.all([banco.clientes(), banco.listar()]);
  document.title = 'Clientes';
  const total = (o) => c.totais(o).total;
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/" aria-label="Voltar para o início">${ICONE.voltar}</a>
      <span class="topo__titulo">Clientes</span>
      <span class="rotulo num" style="padding-right:12px">${clientes.length}</span>
    </header>
    <main class="pagina">
      <label class="sr" for="busca-cli">Buscar cliente por nome, telefone, CPF ou placa</label>
      <input class="entrada" id="busca-cli" type="search" placeholder="Nome, telefone, CPF ou placa" value="${esc(buscaClientes)}" autocomplete="off">
      <div class="lista" id="lista-cli" style="margin-top:12px"></div>
    </main>
  </div>
  <nav class="barra" aria-label="Ações"><div class="barra__dentro">
    <button type="button" class="btn btn--primary" id="novo-cli">${ICONE.mais} Cadastrar cliente</button>
  </div></nav>`;
  const desenhar = () => {
    const vis = buscaClientes.trim() ? buscarClientes(clientes, buscaClientes, 50) : [...clientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const el = document.getElementById('lista-cli');
    if (!clientes.length) {
      el.innerHTML = '<div class="vazio"><h2>Nenhum cliente ainda</h2><p>Todo cliente de orçamento entra aqui sozinho. Da próxima vez, é só digitar a placa ou o começo do nome.</p></div>';
      return;
    }
    el.innerHTML = vis.map((cl, i) => {
      const h = historicoDoCliente(cl, ordens, total);
      return `<a class="card card--cliente" href="#/cliente/${cl.id}" style="--i:${Math.min(i, 8)}">
        <div class="card__linha"><span class="card__nome">${esc(cl.nome)}</span>${h.visitas ? `<span class="selo selo--os">${h.visitas} ${h.visitas === 1 ? 'visita' : 'visitas'}</span>` : ''}</div>
        <div class="card__carro">${cl.carros.slice(0, 3).map((k) => k.placa ? `<span class="placa"><span>${esc(k.placa)}</span></span>` : `<span>${esc(k.modeloBase || k.modelo)}</span>`).join('')}
          <span>${esc(cl.telefone || '')}</span></div>
      </a>`;
    }).join('') || `<div class="vazio"><p>Ninguém com “${esc(buscaClientes)}”.</p></div>`;
  };
  desenhar();
  document.getElementById('busca-cli').oninput = (e) => { buscaClientes = e.target.value; desenhar(); };
  document.getElementById('novo-cli').onclick = async () => {
    const cl = await banco.salvarCliente({ ...novoCliente(), nome: '' });
    location.hash = `#/cliente/${cl.id}?editar`;
  };
}

async function telaCliente(idComParam) {
  const [id, param] = idComParam.split('?');
  const [cl, ordens] = await Promise.all([banco.cliente(id), banco.listar()]);
  if (!cl) { location.hash = '#/clientes'; return; }
  const h = historicoDoCliente(cl, ordens, (o) => c.totais(o).total);
  const editar = param === 'editar' || !cl.nome;
  document.title = cl.nome || 'Cliente';
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/clientes" aria-label="Voltar para os clientes">${ICONE.voltar}</a>
      <span class="topo__titulo">${esc(cl.nome || 'Cliente novo')}</span>
    </header>
    <main class="pagina">
      ${editar ? `<form class="bloco" id="form-cli" novalidate aria-labelledby="h-dados">
        <div class="bloco__cabeca"><h2 id="h-dados">Dados</h2></div>
        <div class="campo"><label for="c-nome">Nome</label>
          <input class="entrada" id="c-nome" name="nome" value="${esc(cl.nome)}" autocapitalize="words" aria-describedby="e-nome">
          <p class="erro-campo" id="e-nome"></p></div>
        <div class="campo"><label for="c-tel">WhatsApp</label>
          <input class="entrada num" id="c-tel" name="telefone" type="tel" inputmode="tel" value="${esc(cl.telefone || '')}" placeholder="(12) 99999-9999"></div>
        <div class="campo"><label for="c-cpf">CPF</label>
          <input class="entrada num" id="c-cpf" name="cpf" inputmode="numeric" value="${esc(cl.cpf || '')}" placeholder="000.000.000-00" aria-describedby="e-cpf">
          <p class="erro-campo" id="e-cpf"></p></div>
        <button class="btn btn--primary btn--largo" type="submit">Salvar dados</button>
      </form>` : `<section class="bloco" aria-labelledby="h-dados">
        <div class="bloco__cabeca"><h2 id="h-dados">Dados</h2><button class="btn btn--texto" type="button" id="editar-cli">Editar</button></div>
        <dl class="ficha">
          <div><dt>WhatsApp</dt><dd class="num">${esc(cl.telefone || '–')}</dd></div>
          <div><dt>CPF</dt><dd class="num">${esc(cl.cpf || '–')}</dd></div>
          <div><dt>Cliente desde</dt><dd>${c.dataCurta(String(cl.criadoEm || '').slice(0, 10)) || '–'}</dd></div>
        </dl>
      </section>`}
      <section class="bloco" aria-labelledby="h-numeros">
        <h2 id="h-numeros" class="sr">Na oficina</h2>
        <div class="numeros">
          <div><b class="num">${h.visitas}</b><span>${h.visitas === 1 ? 'serviço feito' : 'serviços feitos'}</span></div>
          <div><b class="num">${c.dinheiro(h.gasto)}</b><span>em serviços</span></div>
          <div><b class="num">${h.ultima ? c.dataCurta(h.ultima) : '–'}</b><span>última vez</span></div>
        </div>
      </section>
      <section class="bloco" aria-labelledby="h-carros">
        <div class="bloco__cabeca"><h2 id="h-carros">Carros</h2></div>
        ${cl.carros.length ? cl.carros.map((k, i) => `<div class="carro-linha">
          <span><b>${esc(k.modeloBase ? `${k.marca} ${k.modeloBase}` : k.modelo || 'Carro')}${k.ano ? ` <span class="num apagado">${k.ano}</span>` : ''}</b>
          <small>${[k.placa, k.km && `${k.km} km`].filter(Boolean).map(esc).join(' · ')}</small></span>
          <button type="button" class="btn btn--secondary" data-novo-carro="${i}">Orçamento</button></div>`).join('')
          : '<p class="apagado">Os carros entram aqui quando ele fizer um orçamento.</p>'}
      </section>
      <section class="bloco" aria-labelledby="h-hist">
        <div class="bloco__cabeca"><h2 id="h-hist">Histórico</h2></div>
        <div class="lista">${h.ordens.length ? h.ordens.map((o) => `<a class="card" href="#/os/${o.id}" data-situacao="${situacaoDoCartao(o)}">
          <div class="card__linha"><span class="card__nome">${esc(o.veiculo.modeloBase || o.veiculo.modelo || 'Carro')}</span>${selo(o)}</div>
          <div class="card__pe"><span class="card__total num">${c.dinheiro(c.totais(o).total)}</span><span class="card__num">Nº ${o.numero} · ${c.dataCurta(o.data)}</span></div></a>`).join('')
          : '<p class="apagado">Nenhum orçamento ainda.</p>'}</div>
      </section>
    </main>
  </div>
  <nav class="barra" aria-label="Ações"><div class="barra__dentro">
    <button type="button" class="btn btn--primary" id="orc-cli">${ICONE.mais} Novo orçamento para ${esc((cl.nome || 'ele').split(' ')[0])}</button>
  </div></nav>`;

  const novoOrc = async (carro) => {
    const os = await banco.criar({ cliente: cl, carro });
    location.hash = `#/os/${os.id}`;
  };
  document.getElementById('orc-cli').onclick = () => novoOrc(cl.carros.length === 1 ? cl.carros[0] : null);
  app.querySelectorAll('[data-novo-carro]').forEach((b) => (b.onclick = () => novoOrc(cl.carros[Number(b.dataset.novoCarro)])));
  document.getElementById('editar-cli')?.addEventListener('click', () => { location.hash = `#/cliente/${cl.id}?editar`; });
  const cpf = document.getElementById('c-cpf');
  if (!cpf) return;
  cpf.oninput = () => { cpf.value = formatarCpf(cpf.value); cpf.removeAttribute('aria-invalid'); document.getElementById('e-cpf').textContent = ''; };
  const tel = document.getElementById('c-tel');
  tel.oninput = () => { tel.value = c.formatarTelefone(tel.value); };
  document.getElementById('form-cli').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nome = String(f.get('nome')).trim();
    const cpfV = String(f.get('cpf')).trim();
    let erro = null;
    if (!nome) erro = marcarErro('c-nome', 'e-nome', 'Escreva o nome.');
    if (cpfV && !cpfValido(cpfV)) erro ??= marcarErro('c-cpf', 'e-cpf', 'Esse CPF não confere. Veja se faltou ou trocou algum número.');
    if (erro) { erro.focus(); return; }
    await banco.salvarCliente({ ...cl, nome, telefone: String(f.get('telefone')).trim(), cpf: cpfV });
    recado('Cliente salvo');
    location.hash = `#/cliente/${cl.id}`;
  };
}

// ================= AJUSTES =================
async function telaAjustes() {
  const [of, prox] = await Promise.all([banco.oficina(), banco.proximoNumero()]);
  const campo = (id, rotulo, valor, extra = '') => `
    <div class="campo"><label for="${id}">${rotulo}</label>
    <input class="entrada" id="${id}" name="${id}" value="${esc(valor)}" ${extra}></div>`;
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/" aria-label="Voltar para a lista">${ICONE.voltar}</a>
      <span class="topo__titulo">Ajustes da oficina</span>
    </header>
    <main class="pagina">
      <form id="form-ajustes" novalidate>
        <section class="bloco" aria-labelledby="h-of">
          <h2 id="h-of" style="margin-bottom:18px">O que sai no cabeçalho da OS</h2>
          ${campo('nome', 'Nome da oficina', of.nome, 'autocapitalize="words"')}
          ${campo('subtitulo', 'Embaixo do nome', of.subtitulo)}
          ${campo('documento', 'CNPJ ou CPF', of.documento, 'inputmode="numeric"')}
          ${campo('endereco', 'Endereço', of.endereco)}
          <div class="dupla">
            ${campo('whatsapp', 'WhatsApp', of.whatsapp, 'type="tel" inputmode="tel"')}
            ${campo('telefone', 'Telefone fixo', of.telefone, 'type="tel" inputmode="tel"')}
          </div>
          ${campo('marcas', 'Marcas que atende', of.marcas)}
          ${campo('pix', 'Chave Pix (aparece no link do cliente)', of.pix, 'autocomplete="off"')}
        </section>
        <section class="bloco" aria-labelledby="h-num">
          <h2 id="h-num" style="margin-bottom:18px">Numeração e garantia</h2>
          <div class="campo">
            <label for="proximo">Próximo número de pedido</label>
            <input class="entrada num" id="proximo" name="proximo" inputmode="numeric" value="${prox}" aria-describedby="erro-proximo">
            <p class="erro-campo" id="erro-proximo"></p>
          </div>
          <div class="campo">
            <label for="garantiaDias">Garantia de uma OS nova</label>
            <select class="entrada" id="garantiaDias" name="garantiaDias">
              ${GARANTIAS.slice(1).map(([v, t]) => `<option value="${v}" ${of.garantiaDias === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
        </section>
        <p class="apagado" style="font-size:14px;padding:0 4px">Banco de dados: ${banco.modo === 'local' ? 'só neste aparelho, por enquanto. O banco online entra no próximo passo.' : 'online.'}</p>
      </form>
    </main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro"><button type="submit" form="form-ajustes" class="btn btn--primary">Salvar ajustes</button></div>
  </nav>`;
  document.getElementById('form-ajustes').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const dados = Object.fromEntries([...f.entries()].filter(([k]) => k !== 'proximo'));
    dados.garantiaDias = Number(dados.garantiaDias);
    dados.whatsapp = c.formatarTelefone(dados.whatsapp);
    dados.telefone = c.formatarTelefone(dados.telefone);
    const n = Number(f.get('proximo'));
    if (n !== prox) {
      try { await banco.definirProximoNumero(n); } catch (err) {
        marcarErro('proximo', 'erro-proximo', err.message).focus();
        return;
      }
    }
    await banco.salvarOficina(dados);
    recado('Ajustes salvos');
    location.hash = '#/';
  };
}

// ================= ROTAS =================
const FUNDO = { '': 0, ajustes: 1, clientes: 1, cliente: 2, os: 1, folha: 2 };
let fundoAntes = 0;

let clientesAntigos = banco.cadastrarClientesAntigos().catch(() => 0);

async function rota() {
  await clientesAntigos;
  if (atual) {
    clearTimeout(tempoSalvar);
    const { os } = atual;
    // rascunho que ficou vazio nao vira lixo na lista
    const vazio = !os.assinatura && !os.cliente.nome.trim() && !os.veiculo.modelo.trim() && !os.veiculo.placa.trim() && !os.itens.length && !(os.maoDeObra > 0);
    if (vazio) await banco.apagar(os.id); else { await salvarAgora(); await aprenderPrecos(); await lembrarCliente(); }
    atual = null;
  }
  ouvintes?.abort();
  ouvintes = null;
  const [, tela = '', id, sub] = (location.hash || '#/').split('/');
  const fundo = FUNDO[tela] ?? 0;
  html.dataset.direcao = fundo < fundoAntes ? 'volta' : 'vai';
  fundoAntes = fundo;
  window.scrollTo(0, 0);
  if (tela === 'os' && id) return telaOS(id, sub === 'fechar' ? 'fechar' : 'pecas');
  if (tela === 'folha' && id) return telaFolha(id);
  if (tela === 'ajustes') return telaAjustes();
  if (tela === 'clientes') return telaClientes();
  if (tela === 'cliente' && id) return telaCliente(id);
  return telaInicio();
}

window.addEventListener('hashchange', rota);
rota();

// o celular pega a versao nova sozinho (sem precisar fechar o app): salva antes e espera nao ter nada aberto
ligarAtualizacao({
  podeRecarregar: () => !document.querySelector('dialog[open]') && !document.activeElement?.matches?.('input, textarea, select'),
  antesDeRecarregar: salvarAgora,
  avisar: (texto) => recado(texto, 3000),
});
