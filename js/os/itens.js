// A lista de pecas da OS, separada por parte do carro, e a folha de editar uma peca.
import { faltaPreco, grupoHtml, mostrarPreco, somaDaParte } from '../grupo-pecas.js';
import { POR_ID, nomeDoSistema, sistemaDaPeca } from '../sistemas.js';
import { ICONE, movimentoReduzido } from '../ui.js';
import { app } from '../telas/comum.js';
import { agendarSalvar, atual } from './estado.js';
import { editorHtml, linhaHtml } from './html-item.js';
import { atualizarTotais } from './totais.js';

let itemAberto = null; // a peca que esta na folha de editar

// Peca em branco, pronta para a lista
export const novaPeca = (campos = {}) => ({ descricao: '', qtd: 1, valor: 0, comprada: false, garantiaDias: null, ...campos });

// A parte do carro de um item: a escolhida (no grupo ou nas opcoes) ou a que o nome diz. Item em branco nao tem.
function sistemaDoItem(it) {
  if (it.sistema && POR_ID[it.sistema]) return it.sistema;
  return it.descricao.trim() ? sistemaDaPeca(it.descricao, atual?.precos) : null;
}

const ordemDoItem = (it) => { const s = sistemaDoItem(it); return s ? POR_ID[s].ordem : 999; };

// Pecas seguidas da mesma parte do carro: [{ id, indices }]
function emGrupos(itens) {
  const grupos = [];
  itens.forEach((it, i) => {
    const id = sistemaDoItem(it);
    if (grupos.at(-1)?.id !== id) grupos.push({ id, indices: [] });
    grupos.at(-1).indices.push(i);
  });
  return grupos;
}

const botaoAcrescentar = (id) => `<button type="button" class="btn btn--icone grupo__mais" data-acao="novo-item" data-sistema="${id}" aria-label="Adicionar peça em ${nomeDoSistema(id)}">${ICONE.mais}</button>`;

// nova = a peca que acabou de entrar
export function desenharItens(nova = null) {
  const { os } = atual;
  const travado = !!os.assinatura;
  // a lista fica na ordem das partes do carro (o impresso sai igual a tela); depois de assinado nao mexe mais
  if (!travado) os.itens = [...os.itens].sort((a, b) => ordemDoItem(a) - ordemDoItem(b));
  const el = document.getElementById('itens');
  if (el) {
    el.innerHTML = emGrupos(os.itens).map(({ id, indices }) => grupoHtml({
      id,
      itens: indices.map((i) => os.itens[i]),
      corpo: indices.map((i) => linhaHtml(os.itens[i], i, { travado, nova: os.itens[i] === nova })).join(''),
      extra: travado ? '' : botaoAcrescentar(id),
    })).join('') || '<p class="itens__vazio">Nenhuma peça ainda. Fale a lista ou toque em Peça para escrever uma.</p>';
    contarItens();
  }
  if (itemAberto) desenharFolhaItem();
}

function contarItens() {
  const { itens } = atual.os;
  const semPreco = itens.filter(faltaPreco).length;
  document.getElementById('n-itens').innerHTML = !itens.length ? ''
    : `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}${semPreco ? ` · <b class="falta-preco">falta preço em ${semPreco}</b>` : ''}`;
}

// O preco ou a quantidade mudou: atualiza a linha, a soma da parte e os totais, sem redesenhar.
// digitando = o proprio campo de preco: nao mexe no que a pessoa esta escrevendo.
export function precoMudou(i, caixa, { digitando = false } = {}) {
  const it = atual.os.itens[i];
  mostrarPreco(caixa, it, { campo: !digitando });
  const linha = document.getElementById(`linha-${i}`);
  if (linha) {
    if (linha !== caixa) mostrarPreco(linha, it);
    const grupo = linha.closest('.grupo');
    const soma = [...grupo.querySelectorAll('.linha')].reduce((t, l) => t + (atual.os.itens[l.dataset.peca].valor || 0), 0);
    const visor = grupo.querySelector('.grupo__soma');
    if (visor) visor.textContent = somaDaParte(soma);
    contarItens();
  }
  atualizarTotais();
  agendarSalvar();
}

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

export function desenharFolhaItem(foco = null) {
  const i = atual.os.itens.indexOf(itemAberto);
  const d = folhaDoItem();
  if (i < 0) { itemAberto = null; if (d.open) d.close(); return; }
  d.innerHTML = editorHtml(itemAberto, i, {
    travado: !!atual.os.assinatura, sistema: sistemaDoItem(itemAberto), garantiaDaOS: atual.os.garantiaDias,
  });
  if (!d.open) d.showModal();
  if (foco) d.querySelector(foco)?.focus({ preventScroll: true });
}

export function abrirItem(it, foco = null) {
  itemAberto = it;
  desenharFolhaItem(foco);
}

export function fecharItem() {
  const d = document.getElementById('folha-item');
  const it = itemAberto;
  itemAberto = null;
  if (!atual) return;
  const { os } = atual;
  // peca nova que ficou em branco nao fica na lista
  if (it && !it.descricao.trim() && !(it.valor > 0) && !it.doCliente) os.itens.splice(os.itens.indexOf(it), 1);
  if (d?.open) {
    d.classList.add('saindo');
    setTimeout(() => { d.close(); d.classList.remove('saindo'); }, movimentoReduzido() ? 0 : 190);
  }
  desenharItens();
  atualizarTotais();
  agendarSalvar();
  const n = os.itens.indexOf(it);
  if (n >= 0) document.querySelector(`#linha-${n} .linha__nome`)?.focus({ preventScroll: true });
}

// Ao abrir outra OS: nenhuma peca comeca aberta
export function esquecerItemAberto() {
  itemAberto = null;
}

export function tirarItem(i) {
  itemAberto = null;
  const [tirado] = atual.os.itens.splice(i, 1);
  const d = document.getElementById('folha-item');
  if (d?.open) d.close();
  desenharItens();
  atualizarTotais();
  agendarSalvar();
  return tirado;
}
