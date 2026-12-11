// Folha de falar as pecas: o mecanico fala (ou dita pelo teclado) e ve as pecas ja separadas por parte do carro.
// falarPecas({ precos }) devolve { itens, maoDeObra?, desconto? } para por no orcamento, ou null.
import { lerFala, juntarPedacos } from './fala.js';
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
    ${it.doCliente ? '<em class="fv-sem">cliente traz</em>' : it.semPreco ? '<em class="fv-sem">sem preço</em>' : `<b class="num">${dinheiro(it.valor)}</b>`}</li>`;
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

  // Microfone do navegador. Estados: parado -> ligando -> ouvindo -> parando -> parado.
  // So diz "pode falar" quando o microfone ligou de verdade (antes disso as palavras se perdem).
  // O celular para sozinho no silencio: liga de novo enquanto a pessoa nao tocar em Parar.
  let rec = null;
  let fase = 'parado';
  let base = '';          // o texto de antes desta escuta
  let pedacos = [];       // frases fechadas desta escuta (de todas as voltas)
  let daVolta = [];       // frases fechadas da volta atual do reconhecimento
  let provisorio = '';    // a frase que ainda esta sendo ouvida
  let aviso = '';
  let voltasCurtas = 0;
  let silencios = 0;
  let inicioDaVolta = 0;
  let relogioParar = null;
  const juntar = (...p) => p.map((x) => String(x || '').trim()).filter(Boolean).join(' ');
  const textoDaEscuta = () => juntarPedacos([...pedacos, ...daVolta, provisorio]);
  const mostrarMic = () => {
    if (!mic) { if (aviso) estado.textContent = aviso; return; }
    const ligado = fase === 'ouvindo' || fase === 'ligando';
    mic.setAttribute('aria-pressed', String(ligado));
    mic.dataset.fase = fase;
    mic.innerHTML = fase === 'ligando' ? `${MICROFONE}<span>Ligando…</span>`
      : fase === 'ouvindo' ? `${PARAR}<span>Parar</span>`
      : fase === 'parando' ? `${MICROFONE}<span>Fechando…</span>`
      : `${MICROFONE}<span>${texto.value.trim() ? 'Falar mais' : 'Toque e fale'}</span>`;
    estado.textContent = aviso || (fase === 'ligando' ? 'Ligando o microfone… espere um instante.'
      : fase === 'ouvindo' ? 'Pode falar: a peça e o preço, uma atrás da outra.'
      : fase === 'parando' ? 'Terminando de ouvir…'
      : texto.value.trim() ? 'Confira abaixo. Dá para corrigir no texto.' : 'Toque no microfone e fale a peça e o preço.');
  };
  const escrever = () => { texto.value = juntar(base, textoDaEscuta()); atualizar(); };
  const fecharEscuta = () => {
    clearTimeout(relogioParar);
    pedacos.push(...daVolta);
    if (provisorio) pedacos.push(provisorio); // a ultima frase que ainda nao tinha fechado nao se perde
    daVolta = []; provisorio = '';
    escrever();
    base = texto.value; pedacos = [];
    fase = 'parado'; rec = null;
    mostrarMic();
  };
  const novaVolta = () => {
    const r = new Reconhecer();
    r.lang = 'pt-BR';
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onstart = () => { if (rec === r && fase === 'ligando') { fase = 'ouvindo'; mostrarMic(); } };
    r.onaudiostart = r.onstart;
    r.onresult = (e) => {
      if (rec !== r) return;
      const fechadas = [];
      const provisorios = [];
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0]?.transcript || '';
        if (e.results[i].isFinal) fechadas.push(t); else provisorios.push(t);
      }
      daVolta = fechadas;
      provisorio = juntarPedacos(provisorios); // o iPhone manda os provisorios acumulados: tira a repeticao
      silencios = 0;
      if (fase === 'ligando') { fase = 'ouvindo'; mostrarMic(); }
      escrever();
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      if (e.error === 'no-speech') { silencios++; return; } // silencio: o onend liga de novo (ate 2 vezes)
      if (e.error === 'aborted') return; // parada nossa: o onend resolve
      if ((e.error === 'not-allowed' || e.error === 'service-not-allowed') && fase === 'ligando' && !pedacos.length && !base.trim()) {
        // nunca ligou: o navegador nao deixa usar o microfone
        mic?.remove(); mic = null;
        aviso = 'O navegador não deixou usar o microfone. Toque no campo e use o microfone do teclado.';
        fase = 'parado';
        mostrarMic();
        texto.focus();
        return;
      }
      aviso = e.error === 'network' ? 'Sem internet para ouvir agora. Use o microfone do teclado no campo.'
        : 'O microfone parou. Toque nele de novo para continuar.';
      fase = 'parando';
    };
    r.onend = () => {
      if (rec !== r) return;
      pedacos.push(...daVolta);
      if (provisorio) pedacos.push(provisorio);
      daVolta = []; provisorio = '';
      escrever();
      if (fase === 'ouvindo' || fase === 'ligando') {
        // parou sozinho (silencio): liga de novo, a nao ser que fique parando logo em seguida
        voltasCurtas = Date.now() - inicioDaVolta < 1500 ? voltasCurtas + 1 : 0;
        if (silencios >= 2) aviso = 'Parei porque ficou em silêncio. Toque no microfone para falar de novo.';
        else if (voltasCurtas < 3) {
          setTimeout(() => {
            if (rec !== r || (fase !== 'ouvindo' && fase !== 'ligando')) return;
            try { rec = novaVolta(); inicioDaVolta = Date.now(); rec.start(); } catch { fecharEscuta(); }
          }, 200);
          return;
        }
        else aviso = 'O microfone parou. Toque nele de novo para continuar.';
      }
      fecharEscuta();
    };
    return r;
  };
  const ouvir = () => {
    if (!Reconhecer || fase !== 'parado') return;
    aviso = '';
    base = texto.value;
    pedacos = []; daVolta = []; provisorio = '';
    voltasCurtas = 0;
    silencios = 0;
    fase = 'ligando';
    mostrarMic();
    try { rec = novaVolta(); inicioDaVolta = Date.now(); rec.start(); }
    catch { aviso = 'Não deu para ligar o microfone. Toque de novo.'; fase = 'parado'; rec = null; mostrarMic(); }
  };
  const parar = () => {
    if (fase === 'parado' || fase === 'parando') return;
    fase = 'parando';
    mostrarMic();
    try { rec?.stop(); } catch {}
    // se o navegador nao avisar que parou, fecha assim mesmo com o que ja ouviu
    relogioParar = setTimeout(() => { try { rec?.abort(); } catch {} fecharEscuta(); }, 1800);
  };
  mostrarMic();

  return new Promise((resolver) => {
    const terminar = (valor) => {
      if (rec) { const r = rec; rec = null; fase = 'parado'; try { r.abort(); } catch {} }
      clearTimeout(relogioParar);
      dlg.classList.add('saindo');
      setTimeout(() => { dlg.close(); dlg.remove(); resolver(valor); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
    };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); terminar(null); });
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fv]');
      if (!b) { if (e.target === dlg) terminar(null); return; }
      if (b.dataset.fv === 'fechar') terminar(null);
      else if (b.dataset.fv === 'mic') { if (fase === 'parado') ouvir(); else parar(); }
      else if (b.dataset.fv === 'por') { if (fase !== 'parado') { pedacos.push(...daVolta); if (provisorio) pedacos.push(provisorio); daVolta = []; provisorio = ''; escrever(); } terminar(lido); }
    });
    // nao liga sozinho: o primeiro toque no microfone e para falar (antes ele ja abria ouvindo e o toque desligava)
    if (!mic) texto.focus();
  });
}
