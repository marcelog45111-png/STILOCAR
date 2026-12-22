// O bloco de uma parte do carro (cor, icone, nome e soma) e a linha de quantidade e preco de uma peca.
// Usado na lista do orcamento e na folha de falar. So HTML; as cores estao no app.css, em [data-sistema].
import { dinheiro, precoDeCada, valorNoCampo } from './conta.js';
import { nomeDoSistema } from './sistemas.js';
import { ICONE, esc } from './ui.js';

const desenho = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONE_DA_PARTE = {
  motor: desenho('<path d="M7 9V7h8v2h2l2 3h2v5h-2l-2 2H9l-2-2H5v-3H3m2-3v6M11 7V4M9 4h4"/>'),
  arrefecimento: desenho('<path d="M10 14.5V5a2 2 0 0 1 4 0v9.500a4 4 0 1 1-4 0zM12 9v8M17 6h3M17 10h3"/>'),
  oleo: desenho('<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3zM9 15a3 3 0 0 0 3 3"/>'),
  transmissao: desenho('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>'),
  suspensao: desenho('<path d="M6 3h12M6 21h12M17 6 7 9l10 3-10 3 10 3M12 3v2M12 19v2"/>'),
  direcao: desenho('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.500"/><path d="M3.300 10.500 9.500 12M20.700 10.500 14.500 12M12 14.500V21"/>'),
  freios: desenho('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.500"/><path d="M12 5.500v.01M18 10v.01M16 17v.01M8 17v.01M6 10v.01"/>'),
  rodas: desenho('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 7v10M7.700 9.500l8.600 5M16.300 9.500l-8.600 5"/>'),
  eletrica: desenho('<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>'),
  ar: desenho('<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 3.500l3 3 3-3M9 20.500l3-3 3 3"/>'),
  escapamento: desenho('<path d="M2 9h5l2-2h7v8H9l-2-2H2M16 10h3M16 12h3M21 7v.01M22 11v.01M21 15v.01"/>'),
  carroceria: ICONE.carro,
  servicos: desenho('<path d="M14.500 6.500a4.500 4.500 0 0 1 6-3l-3 3 .5 2.500 2.500.5 3-3a4.500 4.500 0 0 1-6 5.500L9 20.500A2.500 2.500 0 0 1 5.500 17z" transform="translate(-2 0)"/>'),
  outros: desenho('<path d="M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10"/>'),
};

export const somaDaParte = (soma) => (soma ? dinheiro(soma) : '');

/** itens = as pecas da parte; corpo = as linhas; extra = o botao de acrescentar, se houver. */
export function grupoHtml({ id, itens, corpo, extra = '' }) {
  if (!id) return `<div class="grupo grupo--novo">${corpo}</div>`;
  const soma = itens.reduce((t, it) => t + (Number(it.valor) || 0), 0);
  return `<section class="grupo" data-sistema="${id}" aria-label="${nomeDoSistema(id)}">
    <div class="grupo__cabeca">
      <span class="grupo__icone">${ICONE_DA_PARTE[id]}</span>
      <h3>${nomeDoSistema(id)}<small>${itens.length} ${itens.length === 1 ? 'item' : 'itens'}</small></h3>
      <span class="grupo__soma num">${somaDaParte(soma)}</span>${extra}
    </div>${corpo}</section>`;
}

// "2 × R$ 150,00 = R$ 300,00": so quando ha mais de uma
export const contaDaPeca = (it) => (it.qtd > 1 && it.valor > 0 ? `${it.qtd} × ${dinheiro(precoDeCada(it))} = <b>${dinheiro(it.valor)}</b>` : '');

export const faltaPreco = (it) => !it.doCliente && !(it.valor > 0);

/**
 * Quantidade e preco de cada, sempre a vista. botao(passo) e campo dizem os data-* de quem usa.
 * A caixa de fora precisa de data-peca: e nela que mostrarPreco procura o que atualizar.
 */
export function quantidadeEPrecoHtml(it, { botao, campo, travado = false }) {
  const nome = esc(it.descricao || 'a peça');
  if (travado) return `<div class="qp qp--fixo num">${contaDaPeca(it) || (it.valor > 0 ? `<b>${dinheiro(it.valor)}</b>` : '')}</div>`;
  const preco = it.doCliente && !(it.valor > 0) ? '<span class="qp__cliente">O cliente traz</span>' : `
    <label class="qp__preco"><span>${it.qtd > 1 ? 'Preço de cada' : 'Preço'}</span>
      <span class="prefixo"><input class="entrada num" ${campo} inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${valorNoCampo(precoDeCada(it))}" placeholder="0,00" aria-label="Preço de ${nome}"></span></label>`;
  return `<div class="qp">
      <div class="passo" role="group" aria-label="Quantidade de ${nome}">
        <button type="button" ${botao(-1)} data-passo="-1" aria-label="Menos uma" ${it.qtd <= 1 ? 'disabled' : ''}>−</button>
        <output class="num" aria-live="polite">${it.qtd}</output>
        <button type="button" ${botao(1)} data-passo="1" aria-label="Mais uma">+</button>
      </div>${preco}
    </div>
    <p class="qp__conta num">${contaDaPeca(it)}</p>`;
}

/** Atualiza a caixa de uma peca sem redesenhar: o teclado do celular continua aberto. */
export function mostrarPreco(caixa, it, { campo = true } = {}) {
  if (!caixa) return;
  caixa.classList.toggle('falta', faltaPreco(it));
  const visor = caixa.querySelector('.passo output');
  if (visor) visor.textContent = it.qtd;
  const menos = caixa.querySelector('[data-passo="-1"]');
  if (menos) menos.disabled = it.qtd <= 1;
  const conta = caixa.querySelector('.qp__conta');
  if (conta) conta.innerHTML = contaDaPeca(it);
  const rotulo = caixa.querySelector('.qp__preco > span');
  if (rotulo) rotulo.textContent = it.qtd > 1 ? 'Preço de cada' : 'Preço';
  const entrada = caixa.querySelector('.qp__preco input');
  if (entrada && campo) entrada.value = valorNoCampo(precoDeCada(it));
}
