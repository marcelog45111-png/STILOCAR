// A OS aberta e o salvamento automatico. Todos os arquivos desta pasta leem "atual" daqui;
// so abrirOS e fecharOS trocam qual OS esta aberta.
import { banco } from '../dados.js';
import { recado } from '../ui.js';

export let atual = null; // { os, oficina, precos, clientes }
let tempoSalvar;

export async function abrirOS(id) {
  const [os, oficina, precos, clientes] = await Promise.all([banco.ler(id), banco.oficina(), banco.precos(), banco.clientes()]);
  if (!os) return null;
  os.cliente.cpf ??= '';
  atual = { os, oficina, precos, clientes };
  return atual;
}

// Solta a OS sem salvar (ela foi apagada)
export function largarOS() {
  clearTimeout(tempoSalvar);
  atual = null;
}

const vazia = (os) => !os.assinatura && !os.cliente.nome.trim() && !os.veiculo.modelo.trim() && !os.veiculo.placa.trim()
  && !os.itens.length && !(os.maoDeObra > 0);

// Ao sair da tela: salva e aprende. Rascunho que ficou vazio nao vira lixo na lista.
export async function fecharOS() {
  if (!atual) return;
  if (vazia(atual.os)) await banco.apagar(atual.os.id); else await salvarTudo();
  largarOS();
}

// Salva a OS e guarda o que ela ensina: os precos das pecas e o cadastro do cliente
export async function salvarTudo() {
  await salvarAgora();
  await aprenderPrecos();
  await lembrarCliente();
}

function estadoSalvo(texto, estado) {
  const s = document.getElementById('salvo');
  if (!s) return;
  s.textContent = texto;
  s.dataset.estado = estado;
}

export function agendarSalvar() {
  estadoSalvo('Salvando', 'salvando');
  clearTimeout(tempoSalvar);
  tempoSalvar = setTimeout(salvarAgora, 450);
}

export async function salvarAgora() {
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

async function lembrarCliente() {
  if (!atual) return;
  const cli = await banco.lembrarCliente(atual.os.id);
  if (cli) atual.os.clienteId = cli.id;
}
