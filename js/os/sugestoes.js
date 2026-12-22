// Ao escrever o nome de uma peca: as que a oficina ja usou, com o preco.
import * as c from '../conta.js';
import { esc, recado } from '../ui.js';
import { pulso } from '../telas/comum.js';
import { atual } from './estado.js';
import { precoMudou } from './itens.js';

export function mostrarSugestoes(input, i) {
  const lista = document.getElementById(`sug-${i}`);
  const sug = c.sugerirPrecos(atual.precos, input.value);
  if (!sug.length || input.readOnly) { esconderSugestoes(i); return; }
  const novo = lista.hidden;
  lista.innerHTML = sug.map((s, j) => `<li role="option" data-sug data-i="${i}" data-n="${j}" aria-selected="false">
    <span>${esc(s.nome)}</span><small class="num">${c.dinheiro(s.unitario)} cada</small></li>`).join('');
  lista._sug = sug;
  if (novo) { lista.hidden = false; input.setAttribute('aria-expanded', 'true'); }
}

export function esconderSugestoes(i) {
  const lista = document.getElementById(`sug-${i}`);
  if (!lista || lista.hidden) return;
  lista.hidden = true;
  document.getElementById(`desc-${i}`)?.setAttribute('aria-expanded', 'false');
}

export function escolherSugestao(i, n) {
  const lista = document.getElementById(`sug-${i}`);
  const s = lista?._sug?.[Number(n)];
  if (!s) return;
  const it = atual.os.itens[i];
  it.descricao = s.nome;
  c.porPrecoDeCada(it, s.unitario);
  document.getElementById(`desc-${i}`).value = s.nome;
  const caixa = document.querySelector('#folha-item [data-peca]');
  precoMudou(i, caixa);
  pulso(caixa.querySelector('.prefixo'));
  esconderSugestoes(i);
  recado(`${s.nome}: ${c.dinheiro(s.unitario)} cada`);
}
