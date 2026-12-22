// O que acontece ao digitar, mudar, sair e tocar na tela da OS.
// Botao novo: ponha data-acao="nome" no HTML e uma linha em ACOES.
import { banco } from '../dados.js';
import * as c from '../conta.js';
import { cpfValido, formatarCpf } from '../clientes.js';
import { nomeDoSistema } from '../sistemas.js';
import { recado } from '../ui.js';
import { app, limparErro, marcarErro, pulso, tecladoDoCombo } from '../telas/comum.js';
import { abrirCarro, abrirEscolhaDoCarro, escreverCarroAMao, fecharCarro, usarCarro } from './carro.js';
import { esconderClientes, escolherCliente, mostrarClientes, tentarPlaca } from './cliente.js';
import { agendarSalvar, atual, largarOS } from './estado.js';
import { falarNoOrcamento } from './falar.js';
import { abrirItem, desenharFolhaItem, desenharItens, fecharItem, novaPeca, precoMudou, tirarItem } from './itens.js';
import { assinarAqui, enviar } from './mandar.js';
import { buscarPlaca } from './placa.js';
import { esconderSugestoes, escolherSugestao, mostrarSugestoes } from './sugestoes.js';
import { atualizarTotais } from './totais.js';

let ouvintes = null;      // saem todos juntos ao trocar de tela
let reabrir = () => {};   // desenha a OS de novo; vem da tela

export function ligarEventos(opcoes) {
  desligarEventos();
  reabrir = opcoes.reabrir;
  ouvintes = new AbortController();
  const { signal } = ouvintes;
  app.addEventListener('input', aoDigitar, { signal });
  app.addEventListener('change', aoMudar, { signal });
  app.addEventListener('focusout', aoSair, { signal });
  app.addEventListener('focusin', aoEntrar, { signal });
  app.addEventListener('keydown', aoTeclar, { signal });
  document.addEventListener('click', aoClicar, { signal });
}

export function desligarEventos() {
  ouvintes?.abort();
  ouvintes = null;
}

// ---------- digitar ----------
const FORMATOS = { placa: c.formatarPlaca, telefone: c.formatarTelefone, km: c.formatarKm, cpf: formatarCpf };

// guardarEm(os, 'veiculo.placa', 'ABC1D23')
function guardarEm(obj, caminho, valor) {
  const chaves = caminho.split('.');
  const ultima = chaves.pop();
  chaves.reduce((o, k) => (o[k] ??= {}), obj)[ultima] = valor;
}

function aoDigitar(e) {
  const t = e.target;
  if (t.dataset.campo) digitouNaOS(t, e.inputType === 'deleteContentBackward');
  else if (t.dataset.item !== undefined) digitouNaPeca(t);
}

function digitouNaOS(t, apagando) {
  if (t.type === 'checkbox' || t.tagName === 'SELECT') return; // esses entram pelo aoMudar
  const { os } = atual;
  const { campo, formato } = t.dataset;
  let valor = t.value;
  if (formato === 'dinheiro') valor = c.lerDinheiro(valor);
  else if (FORMATOS[formato] && !apagando) {
    valor = FORMATOS[formato](valor);
    if (valor !== t.value) t.value = valor; // so quando muda: escrever de novo tira o cursor do lugar
  }
  guardarEm(os, campo, valor);
  limparErro(t);
  if (campo === 'cliente.nome') {
    if (os.clienteId) { os.clienteId = null; document.getElementById('cliente-ligado').innerHTML = ''; }
    mostrarClientes(t.value);
  }
  if (campo === 'veiculo.placa') tentarPlaca();
  if (campo === 'maoDeObra' || campo === 'desconto') atualizarTotais();
  agendarSalvar();
}

function digitouNaPeca(t) {
  const i = Number(t.dataset.item);
  const it = atual.os.itens[i];
  if (t.dataset.k === 'descricao') {
    it.descricao = t.value;
    mostrarSugestoes(t, i);
    limparErro(document.getElementById('erro-itens'));
  } else if (t.dataset.k === 'valor') {
    c.porPrecoDeCada(it, c.lerDinheiro(t.value));
    precoMudou(i, t.closest('[data-peca]'), { digitando: true });
    return;
  } else return;
  agendarSalvar();
}

// ---------- escolher numa lista ou ligar uma chave ----------
function aoMudar(e) {
  const t = e.target;
  const { os } = atual;
  if (t.dataset.campo && t.type === 'checkbox') { guardarEm(os, t.dataset.campo, t.checked); agendarSalvar(); return; }
  if (t.dataset.campo && t.tagName === 'SELECT') { guardarEm(os, t.dataset.campo, Number(t.value)); agendarSalvar(); return; }
  const it = os.itens[Number(t.dataset.item)];
  if (t.dataset.k === 'sistema') {
    it.sistema = t.value;
    it.sistemaFixo = true;
    desenharItens(it);
    document.getElementById(`sis-${os.itens.indexOf(it)}`)?.focus({ preventScroll: true });
    agendarSalvar();
    recado(`${it.descricao || 'Item'}: ${nomeDoSistema(t.value)}`);
  } else if (t.dataset.k === 'garantiaDias') {
    it.garantiaDias = t.value === '' ? null : Number(t.value);
    agendarSalvar();
    recado('Garantia do item mudada');
  }
}

// ---------- entrar e sair do campo ----------
const ehDinheiro = (t) => t.dataset.formato === 'dinheiro' || t.dataset.k === 'valor';

// campo de dinheiro: o numero novo entra por cima do antigo, sem precisar apagar
function aoEntrar(e) {
  if (ehDinheiro(e.target) && !e.target.readOnly) e.target.select();
}

function aoSair(e) {
  const t = e.target;
  if (ehDinheiro(t) && !t.readOnly) t.value = c.valorNoCampo(c.lerDinheiro(t.value));
  // espera um pouco: o toque na sugestao tira o foco antes de escolher
  if (t.dataset.k === 'descricao') setTimeout(() => esconderSugestoes(Number(t.dataset.item)), 150);
  if (t.id === 'cliente') setTimeout(esconderClientes, 150);
  if (t.id === 'cpf' && t.value && !cpfValido(t.value)) marcarErro('cpf', 'erro-cpf', 'Esse CPF não confere. Veja se faltou ou trocou algum número.');
}

// ---------- teclado ----------
function aoTeclar(e) {
  const t = e.target;
  if (t.id === 'cliente') { tecladoDoCombo(e, 'sug-cliente', (li) => escolherCliente(li.dataset.cli)); return; }
  if (t.dataset.k === 'valor' && e.key === 'Enter') { e.preventDefault(); irParaProximoPreco(t); return; }
  if (t.dataset.k !== 'descricao') return;
  const i = Number(t.dataset.item);
  if (e.key === 'Enter' && document.getElementById(`sug-${i}`).hidden) {
    e.preventDefault();
    document.querySelector('#folha-item [data-k="valor"]')?.focus();
    return;
  }
  tecladoDoCombo(e, `sug-${i}`, (li) => escolherSugestao(i, li.dataset.n));
}

// Enter no preco vai para o proximo preco da lista; no ultimo, fecha o teclado
function irParaProximoPreco(t) {
  const precos = [...document.querySelectorAll('#itens [data-k="valor"]')];
  const proximo = precos[precos.indexOf(t) + 1];
  if (proximo && precos.includes(t)) proximo.focus(); else t.blur();
}

// ---------- tocar ----------
async function aoClicar(e) {
  const b = e.target.closest('[data-acao], [data-forma], [data-sug], [data-cli]');
  if (!b || !document.contains(b)) return;
  if (b.dataset.cli) escolherCliente(b.dataset.cli);
  else if (b.dataset.sug !== undefined) escolherSugestao(Number(b.dataset.i), b.dataset.n);
  else if (b.dataset.forma) marcarForma(b);
  else await ACOES[b.dataset.acao]?.(b, Number(b.dataset.i));
}

const ACOES = {
  // pecas
  falar: falarNoOrcamento,
  'novo-item': acrescentarPeca,
  'abrir-item': (b, i) => abrirItem(atual.os.itens[i]),
  'fechar-item': fecharItem,
  quantidade: mudarQuantidade,
  comprada: marcarComprada,
  'do-cliente': trocarQuemFornece,
  tirar: (b, i) => { const it = tirarItem(i); recado(it?.descricao ? `${it.descricao} saiu da lista` : 'Item tirado'); },
  // carro e cliente
  'editar-carro': () => (document.getElementById('carro-campos')?.hidden ? abrirCarro() : fecharCarro()),
  'escolher-carro': abrirEscolhaDoCarro,
  'carro-manual': escreverCarroAMao,
  'carro-do-cliente': usarCarroDoCliente,
  'buscar-placa': buscarPlaca,
  // a OS inteira
  enviar: async () => { const { os } = atual; if (await enviar()) reabrir(os.id, 'fechar'); },
  'assinar-aqui': assinarAqui,
  'nova-versao': abrirNovaVersao,
  apagar: apagarOS,
};

function marcarForma(b) {
  const { pagamento } = atual.os;
  const { forma } = b.dataset;
  const marcadas = new Set(pagamento.formas);
  if (!marcadas.delete(forma)) marcadas.add(forma);
  pagamento.formas = Object.keys(c.FORMAS_DE_PAGAMENTO).filter((k) => marcadas.has(k));
  b.setAttribute('aria-pressed', String(marcadas.has(forma)));
  document.getElementById('campo-entrada').hidden = !marcadas.has('entrada');
  if (forma === 'entrada' && marcadas.has('entrada')) document.getElementById('entrada').focus();
  agendarSalvar();
}

function acrescentarPeca(b) {
  const { sistema } = b.dataset;
  const nova = novaPeca(sistema ? { sistema, sistemaFixo: true } : {});
  atual.os.itens.push(nova);
  desenharItens(nova);
  abrirItem(nova, `#desc-${atual.os.itens.indexOf(nova)}`);
}

function mudarQuantidade(b, i) {
  const it = atual.os.itens[i];
  const caixa = b.closest('[data-peca]');
  c.mudarQuantidade(it, it.qtd + Number(b.dataset.passo));
  precoMudou(i, caixa);
  pulso(caixa.querySelector('.passo output'));
}

function marcarComprada(b, i) {
  const it = atual.os.itens[i];
  it.comprada = !it.comprada;
  b.setAttribute('aria-checked', String(it.comprada));
  pulso(b);
  recado(`${it.descricao || 'Peça'}: ${it.comprada ? 'comprada' : 'falta comprar'}`);
  agendarSalvar();
}

// Peca do cliente: sem garantia e nada a comprar. Voltar para a oficina devolve a garantia da OS.
function trocarQuemFornece(b, i) {
  const it = atual.os.itens[i];
  const { quem } = b.dataset;
  const doCliente = quem === 'cliente';
  if (!!it.doCliente === doCliente) return;
  if (doCliente) Object.assign(it, { doCliente: true, garantiaDias: 0, comprada: false });
  else { delete it.doCliente; it.garantiaDias = null; }
  desenharFolhaItem(`[data-acao="do-cliente"][data-quem="${quem}"]`);
  atualizarTotais();
  agendarSalvar();
  recado(`${it.descricao || 'Peça'}: ${doCliente ? 'o cliente traz, sem garantia' : 'a oficina fornece, com a garantia da OS'}`);
}

function usarCarroDoCliente(b, i) {
  const { os, clientes } = atual;
  const carro = clientes.find((x) => x.id === os.clienteId)?.carros[i];
  if (!carro) return;
  usarCarro(carro);
  recado(`${carro.modeloBase || carro.modelo}${carro.placa ? ` · ${carro.placa}` : ''}`);
}

// O primeiro toque pede confirmacao no proprio botao; o segundo, em ate 4 s, devolve true
function confirmou(b, pergunta) {
  if (b.dataset.confirmar === '1') return true;
  const texto = b.lastChild; // o texto depois do icone, quando ha icone
  const antes = texto.textContent;
  b.dataset.confirmar = '1';
  texto.textContent = pergunta;
  setTimeout(() => { if (b.isConnected) { b.dataset.confirmar = ''; texto.textContent = antes; } }, 4000);
  return false;
}

async function apagarOS(b) {
  if (!confirmou(b, 'Toque de novo para apagar')) return;
  await banco.apagar(atual.os.id);
  largarOS();
  location.hash = '#/';
  recado('Orçamento apagado');
}

async function abrirNovaVersao(b) {
  if (!confirmou(b, ' Toque de novo para abrir')) return;
  const { id } = atual.os;
  await banco.novaVersao(id);
  recado('Nova versão aberta. A assinada fica guardada.', 3500);
  reabrir(id);
}
