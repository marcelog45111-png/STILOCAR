// Folha de falar as pecas: o mecanico fala (ou dita pelo teclado) e ve as pecas ja separadas por parte do carro.
// falarPecas({ precos }) devolve { itens, maoDeObra?, desconto? } para por no orcamento, ou null.
import { lerFala } from './fala.js';
import { POR_ID, nomeDoSistema } from './sistemas.js';
import { dinheiro } from './conta.js';
import { esc } from './ui.js';

const FECHAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
export const MICROFONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
const PARAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
const EXEMPLO = 'Ex.: correia dentada 320, jogo de velas 4 por 45, pastilha de freio 180, mão de obra 900';

const Reconhecer = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

function previaHtml(r) {
  if (!r.itens.length && r.maoDeObra == null && r.desconto == null) {
    return '<p class="fv-vazio">As peças aparecem aqui, já separadas por parte do carro.</p>';
  }
  const grupos = new Map();
  for (const it of r.itens) {
    if (!grupos.has(it.sistema)) grupos.set(it.sistema, []);
    grupos.get(it.sistema).push(it);
  }
  const ordem = [...grupos.keys()].sort((a, b) => (POR_ID[a]?.ordem ?? 99) - (POR_ID[b]?.ordem ?? 99));
  const linha = (it) => `<li><span>${esc(it.descricao)}${it.qtd > 1 ? ` <small>${it.qtd} ×${it.unitario ? ` ${dinheiro(it.unitario)}` : ''}</small>` : ''}</span>
    ${it.semPreco ? '<em class="fv-sem">sem preço</em>' : `<b class="num">${dinheiro(it.valor)}</b>`}</li>`;
  return ordem.map((id) => `<section class="fv-grupo"><h3>${esc(nomeDoSistema(id))}</h3><ul>${grupos.get(id).map(linha).join('')}</ul></section>`).join('')
    + (r.maoDeObra != null ? `<p class="fv-extra"><span>Mão de obra</span><b class="num">${dinheiro(r.maoDeObra)}</b></p>` : '')
    + (r.desconto != null ? `<p class="fv-extra"><span>Desconto</span><b class="num">− ${dinheiro(r.desconto)}</b></p>` : '');
}

export function falarPecas({ precos = {} } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'folha-carro folha-voz';
  dlg.setAttribute('aria-labelledby', 'fv-titulo');
  dlg.innerHTML = `
    <div class="fc-topo">
      <button type="button" class="btn btn--icone" data-fv="fechar" aria-label="Fechar">${FECHAR}</button>
      <h2 id="fv-titulo">Falar as peças</h2>
      <span class="fc-vago"></span>
    </div>
    <div class="fv-corpo">
      ${Reconhecer ? `<button type="button" class="fv-mic" data-fv="mic" aria-pressed="false">${MICROFONE}<span>Toque e fale</span></button>` : ''}
      <p class="fv-estado" id="fv-estado" role="status">${Reconhecer ? 'Fale a peça e o preço, uma atrás da outra.' : 'Toque no campo e use o microfone do teclado.'}</p>
      <label class="sr" for="fv-texto">O que foi falado</label>
      <textarea class="entrada fv-texto" id="fv-texto" rows="3" placeholder="${esc(EXEMPLO)}" autocapitalize="sentences"></textarea>
      <div class="fv-previa" id="fv-previa" aria-live="polite"></div>
    </div>
    <div class="fv-rodape">
      <button type="button" class="btn btn--primary btn--largo" data-fv="por" disabled>Pôr no orçamento</button>
    </div>`;
  document.body.append(dlg);
  dlg.showModal();

  const texto = dlg.querySelector('#fv-texto');
  const previa = dlg.querySelector('#fv-previa');
  const estado = dlg.querySelector('#fv-estado');
  let mic = dlg.querySelector('[data-fv="mic"]');
  const por = dlg.querySelector('[data-fv="por"]');
  let lido = { itens: [] };

  const atualizar = () => {
    lido = lerFala(texto.value, precos);
    previa.innerHTML = previaHtml(lido);
    const n = lido.itens.length;
    const algo = n || lido.maoDeObra != null || lido.desconto != null;
    por.disabled = !algo;
    por.textContent = n ? `Pôr ${n} ${n === 1 ? 'item' : 'itens'} no orçamento` : 'Pôr no orçamento';
  };
  atualizar();
  texto.addEventListener('input', atualizar);

  // microfone do navegador: continua ouvindo ate a pessoa tocar de novo (o iPhone para sozinho no silencio)
  let rec = null;
  let ouvindo = false;
  let base = '';
  let aviso = '';
  const juntar = (...p) => p.map((s) => s.trim()).filter(Boolean).join(' ');
  const mostrarMic = () => {
    if (!mic) return;
    mic.setAttribute('aria-pressed', String(ouvindo));
    mic.innerHTML = ouvindo ? `${PARAR}<span>Parar</span>` : `${MICROFONE}<span>${texto.value.trim() ? 'Falar mais' : 'Toque e fale'}</span>`;
    estado.textContent = aviso || (ouvindo ? 'Ouvindo… fale a peça e o preço.' : (texto.value.trim() ? 'Confira abaixo. Dá para corrigir no texto.' : 'Fale a peça e o preço, uma atrás da outra.'));
  };
  const parar = () => { ouvindo = false; try { rec?.stop(); } catch {} mostrarMic(); };
  const ouvir = () => {
    if (!Reconhecer) return;
    aviso = '';
    rec = new Reconhecer();
    rec.lang = 'pt-BR';
    rec.continuous = true;
    rec.interimResults = true;
    base = texto.value;
    let finais = '';
    rec.onresult = (e) => {
      let provisorio = '';
      finais = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finais = juntar(finais, r[0].transcript);
        else provisorio = juntar(provisorio, r[0].transcript);
      }
      texto.value = juntar(base, finais, provisorio);
      atualizar();
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        ouvindo = false;
        mic?.remove();
        mic = null;
        estado.textContent = 'O navegador não deixou usar o microfone. Toque no campo e use o microfone do teclado.';
        texto.focus();
      } else if (e.error === 'no-speech') {
        // so silencio: continua
      } else {
        aviso = 'Não deu para ouvir agora. Toque de novo ou use o microfone do teclado.';
        ouvindo = false;
      }
    };
    rec.onend = () => {
      base = juntar(base, finais);
      texto.value = base;
      atualizar();
      if (ouvindo) { try { rec.start(); return; } catch {} ouvindo = false; }
      mostrarMic();
    };
    try { rec.start(); ouvindo = true; } catch { ouvindo = false; }
    mostrarMic();
  };

  return new Promise((resolver) => {
    const terminar = (valor) => {
      parar();
      dlg.classList.add('saindo');
      setTimeout(() => { dlg.close(); dlg.remove(); resolver(valor); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
    };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); terminar(null); });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fv]');
      if (!b) { if (e.target === dlg) terminar(null); return; }
      if (b.dataset.fv === 'fechar') terminar(null);
      else if (b.dataset.fv === 'mic') { if (ouvindo) parar(); else ouvir(); }
      else if (b.dataset.fv === 'por') { atualizar(); terminar(lido); }
    });
    if (mic) ouvir();
    else texto.focus();
  });
}
