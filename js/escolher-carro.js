// Folha de escolher o carro: marca -> modelo -> ano -> versao (tabela FIPE), com busca direta.
// escolherCarro(atual, { marcasDaOficina }) devolve { marca, modeloBase, ano, versao } ou { manual: true } ou null.
import { montarIndice, buscar, acharMarca, acharModelo, anosDaMarca, restoDaVersao, MARCAS_COMUNS } from './carros.js';
import { normalizar } from './conta.js';
import { esc } from './ui.js';

let indicePromessa = null;
export function carregarCarros() {
  indicePromessa ??= fetch('data/carros.json').then((r) => {
    if (!r.ok) throw new Error('Não deu para abrir a lista de carros.');
    return r.json();
  }).then(montarIndice).catch((e) => { indicePromessa = null; throw e; });
  return indicePromessa;
}

const VOLTAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const FECHAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

const PASSOS = [['marca', 'Marca'], ['modelo', 'Modelo'], ['ano', 'Ano'], ['versao', 'Versão']];

export async function escolherCarro(atual = {}, { marcasDaOficina = [] } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'folha-carro';
  dlg.setAttribute('aria-labelledby', 'fc-titulo');
  dlg.innerHTML = `<div class="fc-carregando">Abrindo a lista de carros…</div>`;
  document.body.append(dlg);
  dlg.showModal();

  let indice;
  try { indice = await carregarCarros(); } catch (e) {
    dlg.innerHTML = `<div class="fc-carregando"><p>${esc(e.message)}</p><button class="btn btn--secondary" data-fc="fechar">Fechar</button></div>`;
  }

  const escolha = { marca: null, modelo: null, ano: null, versao: null };
  if (indice && atual.marca) {
    escolha.marca = acharMarca(indice, atual.marca);
    escolha.modelo = acharModelo(escolha.marca, atual.modeloBase);
    escolha.ano = atual.ano || null;
  }
  let passo = 'marca';
  let busca = '';
  let direcao = 'vai';

  return new Promise((resolver) => {
    const terminar = (valor) => {
      dlg.classList.add('saindo');
      setTimeout(() => { dlg.close(); dlg.remove(); resolver(valor); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
    };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (passo !== 'marca') voltar(); else terminar(null); });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fc]');
      if (!b) { if (e.target === dlg) terminar(null); return; }
      const v = b.dataset.v;
      switch (b.dataset.fc) {
        case 'fechar': terminar(null); break;
        case 'voltar': voltar(); break;
        case 'ir': irPara(v); break;
        case 'manual': terminar({ manual: true }); break;
        case 'marca': escolha.marca = indice.marcas.find((m) => m.nome === v); escolha.modelo = null; escolha.versao = null; avancar('modelo'); break;
        case 'modelo-de': {
          const [marca, modelo] = JSON.parse(v);
          escolha.marca = indice.marcas.find((m) => m.nome === marca);
          escolha.modelo = escolha.marca.modelos.find((m) => m.nome === modelo);
          escolha.versao = null;
          avancar('ano');
          break;
        }
        case 'modelo': escolha.modelo = escolha.marca.modelos.find((m) => m.nome === v); escolha.versao = null; avancar('ano'); break;
        case 'ano': escolha.ano = Number(v); avancar('versao'); break;
        case 'versao': escolha.versao = v || null; pronto(); break;
      }
    });
    dlg.addEventListener('input', (e) => {
      if (e.target.id !== 'fc-busca') return;
      busca = e.target.value;
      desenharLista();
    });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'fc-busca') {
        e.preventDefault();
        dlg.querySelector('.fc-lista [data-fc]')?.click();
      }
    });

    function pronto() {
      terminar({ marca: escolha.marca.nome, modeloBase: escolha.modelo.nome, ano: escolha.ano, versao: escolha.versao });
    }
    function avancar(p) { direcao = 'vai'; passo = p; busca = ''; desenhar(); }
    function irPara(p) { direcao = 'volta'; passo = p; busca = ''; desenhar(); }
    function voltar() {
      const i = PASSOS.findIndex(([p]) => p === passo);
      if (i > 0) irPara(PASSOS[i - 1][0]);
    }

    function cabecalho() {
      const i = PASSOS.findIndex(([p]) => p === passo);
      const feitos = { marca: escolha.marca?.nome, modelo: escolha.modelo?.nome, ano: escolha.ano, versao: escolha.versao && restoDaVersao(escolha.versao, escolha.modelo.nome) };
      const titulo = { marca: 'Qual é a marca?', modelo: `Qual ${escolha.marca?.nome}?`, ano: `${escolha.marca?.nome} ${escolha.modelo?.nome}: de que ano?`, versao: 'Qual versão?' }[passo];
      return `
      <div class="fc-topo">
        ${i > 0 ? `<button class="btn btn--icone" data-fc="voltar" aria-label="Voltar um passo">${VOLTAR}</button>` : '<span class="fc-vago"></span>'}
        <h2 id="fc-titulo">${esc(titulo)}</h2>
        <button class="btn btn--icone" data-fc="fechar" aria-label="Fechar">${FECHAR}</button>
      </div>
      <ol class="fc-trilha" aria-label="Passos">
        ${PASSOS.map(([p, nome], j) => `<li><button data-fc="ir" data-v="${p}" ${j >= i ? 'disabled' : ''} ${j === i ? 'aria-current="step"' : ''}>
          <span>${nome}</span><b>${j < i && feitos[p] ? esc(String(feitos[p])) : j === i ? '…' : ''}</b></button></li>`).join('')}
      </ol>`;
    }

    function desenhar() {
      if (!indice) return;
      const temBusca = passo !== 'ano';
      const dica = { marca: 'Marca ou modelo, ex.: Onix, 2008', modelo: `Buscar modelo da ${escolha.marca?.nome}`, versao: 'Buscar versão, ex.: 1.6, automático' }[passo];
      dlg.innerHTML = `${cabecalho()}
      <div class="fc-corpo" data-direcao="${direcao}">
        ${temBusca ? `<label class="sr" for="fc-busca">${esc(dica)}</label>
          <input class="entrada fc-busca" id="fc-busca" type="search" placeholder="${esc(dica)}" autocomplete="off" value="${esc(busca)}">` : ''}
        <div class="fc-lista" id="fc-lista"></div>
      </div>`;
      desenharLista();
      // no celular o teclado so abre quando a pessoa toca na busca; no computador ja foca
      if (temBusca && matchMedia('(pointer: fine)').matches) dlg.querySelector('#fc-busca').focus();
    }

    function linha(fc, v, titulo, sub = '') {
      return `<button class="fc-linha" data-fc="${fc}" data-v="${esc(v)}"><span><b>${esc(titulo)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${SETA}</button>`;
    }

    function desenharLista() {
      const el = dlg.querySelector('#fc-lista');
      if (!el) return;
      const q = normalizar(busca);
      let html = '';
      if (passo === 'marca') {
        if (q) {
          const achados = buscar(indice, busca, 20);
          html = achados.length ? achados.map((r) => r.tipo === 'marca'
            ? linha('marca', r.marca.nome, r.marca.nome, 'Marca')
            : `<button class="fc-linha" data-fc="modelo-de" data-v="${esc(JSON.stringify([r.marca.nome, r.modelo.nome]))}"><span><b>${esc(r.marca.nome)} ${esc(r.modelo.nome)}</b><small>Modelo</small></span>${SETA}</button>`).join('')
            : `<p class="fc-nada">Nada com “${esc(busca)}”. Confira a escrita ou escreva o carro à mão.</p>`;
        } else {
          const daOficina = marcasDaOficina.map((n) => acharMarca(indice, n)).filter(Boolean);
          const comuns = [...new Set([...daOficina, ...MARCAS_COMUNS.map((n) => acharMarca(indice, n)).filter(Boolean)])];
          html = `<p class="fc-secao">Mais comuns</p>
            <div class="fc-grade">${comuns.map((m) => `<button class="fc-tile${daOficina.includes(m) ? ' fc-tile--casa' : ''}" data-fc="marca" data-v="${esc(m.nome)}">${esc(m.nome)}</button>`).join('')}</div>
            <p class="fc-secao">Todas as marcas</p>
            ${indice.marcas.map((m) => linha('marca', m.nome, m.nome, `${m.modelos.length} ${m.modelos.length === 1 ? 'modelo' : 'modelos'}`)).join('')}`;
        }
        html += `<button class="btn btn--texto fc-manual" data-fc="manual">Não achei: escrever o carro à mão</button>`;
      } else if (passo === 'modelo') {
        const lista = escolha.marca.modelos.filter((m) => !q || normalizar(m.nome).includes(q));
        html = lista.map((m) => linha('modelo', m.nome, m.nome, `${m.versoes.length} ${m.versoes.length === 1 ? 'versão' : 'versões'}`)).join('')
          || `<p class="fc-nada">Nenhum modelo com “${esc(busca)}”.</p>`;
      } else if (passo === 'ano') {
        html = `<div class="fc-grade fc-grade--anos">${anosDaMarca(escolha.marca).map((a) =>
          `<button class="fc-tile num${a === escolha.ano ? ' fc-tile--sim' : ''}" data-fc="ano" data-v="${a}">${a}</button>`).join('')}</div>`;
      } else {
        const lista = escolha.modelo.versoes.filter((v) => !q || q.split(' ').every((p) => normalizar(v).includes(p)));
        html = `<button class="fc-linha fc-linha--pular" data-fc="versao" data-v=""><span><b>Não sei a versão</b><small>Fica só ${esc(escolha.marca.nome)} ${esc(escolha.modelo.nome)} ${escolha.ano}</small></span>${SETA}</button>`
          + lista.map((v) => linha('versao', v, restoDaVersao(v, escolha.modelo.nome))).join('');
      }
      el.innerHTML = html;
    }

    if (indice) desenhar();
  });
}
