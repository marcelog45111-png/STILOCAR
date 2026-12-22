// O que mais de uma tela usa: etiquetas da OS, garantias, erro de campo e o teclado das listas de sugestao.
import * as c from '../conta.js';
import { esc } from '../ui.js';

export const app = document.getElementById('app');
export const html = document.documentElement;

export function selo(os) {
  if (os.situacao === 'os') return '<span class="selo selo--os">Ordem de serviço</span>';
  if (c.orcamentoVencido(os)) return '<span class="selo selo--vencido">Vencido</span>';
  return `<span class="selo selo--orcamento">${os.enviadoEm ? 'Esperando assinatura' : 'Orçamento'}</span>`;
}

export const situacaoDoCartao = (os) => (os.situacao === 'os' ? 'os' : c.orcamentoVencido(os) ? 'vencido' : 'orcamento');
export const placa = (p) => (p ? `<span class="placa" aria-label="Placa ${esc(p)}"><span>${esc(p)}</span></span>` : '');
export const tituloDa = (os) => `${os.situacao === 'os' ? 'OS' : 'Orçamento'} nº ${os.numero}${os.versao > 1 ? ` · v${os.versao}` : ''}`;
export const GARANTIAS = [[null, 'Igual à da OS'], [0, 'Sem garantia'], [30, '1 mês'], [90, '3 meses'], [180, '6 meses'], [365, '1 ano']];

export function limparErro(el) {
  if (!el) return;
  if (el.classList?.contains('erro-campo')) { el.textContent = ''; return; }
  el.removeAttribute('aria-invalid');
  const id = el.getAttribute('aria-describedby');
  if (id) document.getElementById(id).textContent = '';
}

export function marcarErro(campoId, erroId, texto) {
  const campo = document.getElementById(campoId);
  if (campo) campo.setAttribute('aria-invalid', 'true');
  document.getElementById(erroId).textContent = texto;
  return campo;
}

// Destaca por um instante o que acabou de mudar
export function pulso(el) { if (!el) return; el.classList.remove('mudou'); void el.offsetWidth; el.classList.add('mudou'); }

// Setas, Enter e Esc numa lista de sugestoes aberta
export function tecladoDoCombo(e, idLista, escolher) {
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
