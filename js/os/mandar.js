// Conferir o que falta e mandar para o cliente assinar (WhatsApp ou neste aparelho).
import { banco } from '../dados.js';
import * as c from '../conta.js';
import { cpfValido } from '../clientes.js';
import { recado } from '../ui.js';
import { marcarErro } from '../telas/comum.js';
import { abrirCarro } from './carro.js';
import { atual, salvarTudo } from './estado.js';
import { desenharItens } from './itens.js';

let validarAoAbrir = null; // a etapa 2 achou algo faltando: a etapa 1 mostra onde

// A etapa 1 abriu: se veio da etapa 2 com algo faltando, mostra onde
export function mostrarOQueFalta() {
  const opcoes = validarAoAbrir;
  validarAoAbrir = null;
  if (opcoes) validar(opcoes);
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
    document.getElementById('erro-itens').textContent = `Falta o preço de ${os.itens[semValor].descricao.trim()}.`;
    erros.push(document.querySelector(`#linha-${semValor} [data-k="valor"]`));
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

// Abre o WhatsApp com o link de assinar. Devolve true se mandou.
export async function enviar() {
  const { os, oficina } = atual;
  if (!prontoParaMandar(os, { precisaTelefone: true })) { voltarParaCorrigir(os, { precisaTelefone: true }); return false; }
  if (c.orcamentoVencido(os)) { recado('Este orçamento venceu. Mude a data para hoje.', 4000); document.getElementById('data').focus(); return false; }
  os.enviadoEm = new Date().toISOString();
  await salvarTudo();
  await banco.registrar(os.id, 'enviado', `WhatsApp ${os.cliente.telefone || 'sem número'}`);
  const link = new URL(`assinar.html?t=${encodeURIComponent(os.token)}`, location.href).href;
  const msg = c.mensagemParaAssinar(os, oficina, link);
  const numero = c.telefoneWhatsApp(os.cliente.telefone);
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  return true;
}

// O cliente esta na oficina: assina neste aparelho
export async function assinarAqui() {
  const { os } = atual;
  if (!prontoParaMandar(os)) { voltarParaCorrigir(os); return; }
  await salvarTudo();
  location.href = `assinar.html?t=${encodeURIComponent(os.token)}&aqui=1`;
}
