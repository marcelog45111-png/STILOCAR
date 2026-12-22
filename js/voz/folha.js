// Folha "Falar as pecas": o mecanico fala (ou dita pelo teclado) e ve cada peca numa linha, separada por parte do carro.
// Ali mesmo ele muda o preco e a quantidade ou tira a peca que nao era.
import { dinheiro, lerDinheiro, mudarQuantidade, normalizar, porPrecoDeCada } from '../conta.js';
import { faltaPreco, grupoHtml, mostrarPreco, quantidadeEPrecoHtml } from '../grupo-pecas.js';
import { gruposDosItens } from '../sistemas.js';
import { ICONE, esc, movimentoReduzido } from '../ui.js';
import { lerFala } from './ler-fala.js';
import { TEM_MICROFONE, criarMicrofone } from './microfone.js';

const EXEMPLO = 'Ex.: correia dentada 320, jogo de velas 4 por 45, amortecedor dianteiro 380 traseiro 350, mão de obra 900';
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const BOTAO = {
  parado: (temTexto) => `${ICONE.microfone}<span>${temTexto ? 'Falar mais' : 'Toque e fale'}</span>`,
  ligando: () => `${ICONE.microfone}<span>Ligando…</span>`,
  ouvindo: () => `${ICONE.parar}<span>Parar</span>`,
  parando: () => `${ICONE.microfone}<span>Fechando…</span>`,
};
const ESTADO = {
  parado: (temTexto) => (temTexto ? 'Confira abaixo. Dá para corrigir no texto.' : 'Toque no microfone e fale a peça e o preço.'),
  ligando: () => 'Ligando o microfone… espere um instante.',
  ouvindo: () => 'Pode falar. Errou? Diga “apaga a última”.',
  parando: () => 'Terminando de ouvir…',
};

const folhaHtml = () => `
  <div class="fc-topo">
    <button type="button" class="btn btn--icone" data-fv="fechar" aria-label="Fechar">${ICONE.fechar}</button>
    <h2 id="fv-titulo">Falar as peças</h2>
    <span class="fc-vago"></span>
  </div>
  <div class="fv-corpo">
    ${TEM_MICROFONE ? '<button type="button" class="fv-mic" data-fv="mic"></button>' : ''}
    <p class="fv-estado" id="fv-estado" role="status">${TEM_MICROFONE ? '' : 'Toque no campo e use o microfone do teclado.'}</p>
    <label class="sr" for="fv-texto">O que foi falado</label>
    <textarea class="entrada fv-texto" id="fv-texto" rows="3" placeholder="${esc(EXEMPLO)}" autocapitalize="sentences"></textarea>
    <div class="fv-previa" id="fv-previa"></div>
  </div>
  <div class="fv-rodape">
    <button type="button" class="btn btn--primary btn--largo" data-fv="por" disabled>Pôr no orçamento</button>
  </div>`;

const comandos = (chave) => ({ botao: () => `data-fv="quantidade" data-chave="${esc(chave)}"`, campo: `data-chave="${esc(chave)}"` });

const linhaHtml = (it, nova) => `
  <div class="linha ${nova ? 'fv-nova' : ''} ${faltaPreco(it) ? 'falta' : ''}" data-peca="${esc(it.chave)}">
    <div class="linha__nome"><span>${esc(it.descricao)}</span>
      <button type="button" class="btn btn--icone fv-tirar" data-fv="tirar" data-chave="${esc(it.chave)}" aria-label="Tirar ${esc(it.descricao)}">${ICONE.fechar}</button></div>
    ${quantidadeEPrecoHtml(it, comandos(it.chave))}</div>`;

function previaHtml({ itens, maoDeObra, desconto, tiradas }, vistas) {
  const extra = (nome, valor) => `<p class="fv-extra"><span>${nome}</span><b class="num">${valor}</b></p>`;
  const partes = gruposDosItens(itens).grupos.map(({ id, indices }) => {
    const doGrupo = indices.map((i) => itens[i]);
    return grupoHtml({ id, itens: doGrupo, corpo: doGrupo.map((it) => linhaHtml(it, !vistas.has(it.chave))).join('') });
  });
  if (maoDeObra != null) partes.push(extra('Mão de obra', dinheiro(maoDeObra)));
  if (desconto != null) partes.push(extra('Desconto', `− ${dinheiro(desconto)}`));
  if (tiradas) partes.push(`<button type="button" class="btn btn--texto" data-fv="devolver">Devolver ${plural(tiradas, 'peça tirada', 'peças tiradas')}</button>`);
  return partes.join('') || '<p class="fv-vazio">As peças aparecem aqui, já separadas por parte do carro.</p>';
}

// O que foi mudado na linha vale por cima do texto, que e lido de novo a cada palavra.
// A chave e o nome da peca e a vez em que ela aparece: "pastilha de freio#1".
function aplicarAjustes(lido, { precos, quantidades, tiradas }) {
  const vezes = {};
  const todos = lido.itens.map((it) => {
    const nome = normalizar(it.descricao);
    vezes[nome] = (vezes[nome] || 0) + 1;
    const chave = `${nome}#${vezes[nome]}`;
    const ajustada = { ...it, chave };
    if (quantidades.has(chave)) mudarQuantidade(ajustada, quantidades.get(chave));
    if (precos.has(chave)) porPrecoDeCada(ajustada, precos.get(chave));
    return { ...ajustada, semPreco: faltaPreco(ajustada) };
  });
  const itens = todos.filter((it) => !tiradas.has(it.chave));
  return { ...lido, itens, tiradas: todos.length - itens.length };
}

/** Abre a folha. Devolve { itens, maoDeObra?, desconto? } para por no orcamento, ou null se fechou. */
export function falarPecas({ precos = null } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'folha-carro folha-voz';
  dlg.setAttribute('aria-labelledby', 'fv-titulo');
  dlg.innerHTML = folhaHtml();
  document.body.append(dlg);
  dlg.showModal();

  const [texto, previa, estado, botaoMic, botaoPor] = ['#fv-texto', '#fv-previa', '#fv-estado', '[data-fv="mic"]', '[data-fv="por"]'].map((s) => dlg.querySelector(s));
  const ajustes = { precos: new Map(), quantidades: new Map(), tiradas: new Set() };
  const vistas = new Set();
  let lido = { itens: [] };
  let textoAntes = ''; // o que ja estava escrito quando o microfone ligou

  const ler = () => {
    lido = aplicarAjustes(lerFala(texto.value, precos), ajustes);
    const n = lido.itens.length;
    botaoPor.disabled = !n && lido.maoDeObra == null && lido.desconto == null;
    botaoPor.textContent = n ? `Pôr ${plural(n, 'item', 'itens')} no orçamento` : 'Pôr no orçamento';
  };
  const desenhar = () => {
    ler();
    if (previa.contains(document.activeElement) && document.activeElement.matches('input')) return; // digitando um preco: espera sair
    previa.innerHTML = previaHtml(lido, vistas);
    for (const it of lido.itens) vistas.add(it.chave);
    if (mic?.ligado) previa.querySelector('.fv-nova')?.scrollIntoView({ block: 'nearest', behavior: movimentoReduzido() ? 'auto' : 'smooth' });
  };

  const mostrarFase = ({ fase, aviso, bloqueado }) => {
    const temTexto = !!texto.value.trim();
    estado.textContent = aviso || ESTADO[fase](temTexto);
    if (bloqueado) { botaoMic.remove(); texto.focus(); return; }
    botaoMic.dataset.fase = fase;
    botaoMic.setAttribute('aria-pressed', String(fase === 'ouvindo' || fase === 'ligando'));
    botaoMic.innerHTML = BOTAO[fase](temTexto);
  };
  const mic = TEM_MICROFONE ? criarMicrofone({
    aoOuvir: (dito) => {
      const antes = textoAntes.trim();
      texto.value = [antes && dito && !/[,;.]$/.test(antes) ? `${antes},` : antes, dito].filter(Boolean).join(' ');
      desenhar();
    },
    aoMudar: mostrarFase,
  }) : null;

  desenhar();
  if (mic) mostrarFase({ fase: 'parado' }); else texto.focus();

  return new Promise((resolver) => {
    const terminar = (valor) => {
      mic?.soltar();
      dlg.classList.add('saindo');
      setTimeout(() => { dlg.close(); dlg.remove(); resolver(valor); }, movimentoReduzido() ? 0 : 200);
    };
    const ACOES = {
      fechar: () => terminar(null),
      por: () => { ler(); terminar(lido); },
      mic: () => { if (mic.ligado) { mic.parar(); return; } textoAntes = texto.value; mic.ligar(); },
      quantidade: (b) => {
        const { chave, passo } = b.dataset;
        ajustes.quantidades.set(chave, Math.max(1, lido.itens.find((it) => it.chave === chave).qtd + Number(passo)));
        desenhar();
      },
      tirar: (b) => { ajustes.tiradas.add(b.dataset.chave); desenhar(); },
      devolver: () => { ajustes.tiradas.clear(); desenhar(); },
    };
    texto.addEventListener('input', desenhar);
    previa.addEventListener('input', (e) => {
      const { chave } = e.target.dataset;
      ajustes.precos.set(chave, lerDinheiro(e.target.value));
      ler();
      mostrarPreco(e.target.closest('[data-peca]'), lido.itens.find((it) => it.chave === chave), { campo: false });
    });
    previa.addEventListener('focusin', (e) => { if (e.target.matches('input')) e.target.select(); });
    previa.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.matches('input')) return;
      e.preventDefault();
      const campos = [...previa.querySelectorAll('input')];
      const proximo = campos[campos.indexOf(e.target) + 1];
      if (proximo) proximo.focus(); else e.target.blur();
    });
    // espera o toque que tirou o foco terminar: redesenhar antes perderia esse toque
    previa.addEventListener('focusout', () => setTimeout(desenhar, 150));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); terminar(null); });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fv]');
      if (b) ACOES[b.dataset.fv](b);
      else if (e.target === dlg) terminar(null);
    });
  });
}
