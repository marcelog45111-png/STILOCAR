// O microfone do navegador. Fases: parado -> ligando -> ouvindo -> parando -> parado.
// "ouvindo" so quando ele ligou de verdade: antes disso as palavras se perdem.
// O celular para sozinho no silencio; aqui ele liga de novo ate a pessoa tocar em Parar.
import { juntarPedacos, melhorPalpite } from './escuta.js';

const Reconhecer = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const TEM_MICROFONE = !!Reconhecer;

const PAUSA_PARA_RELIGAR = 200;
const ESPERA_PARA_FECHAR = 1800; // se o navegador nao avisar que parou, fecha com o que ja ouviu
const VOLTA_CURTA = 1500;

const AVISO = {
  bloqueado: 'O navegador não deixou usar o microfone. Toque no campo e use o microfone do teclado.',
  semInternet: 'Sem internet para ouvir agora. Use o microfone do teclado no campo.',
  parou: 'O microfone parou. Toque nele de novo para continuar.',
  silencio: 'Parei porque ficou em silêncio. Toque no microfone para falar de novo.',
  naoLigou: 'Não deu para ligar o microfone. Toque de novo.',
};

/**
 * aoOuvir(texto): tudo o que foi dito desde que ligou, a cada palavra nova.
 * aoMudar({ fase, aviso, bloqueado }): a fase mudou. Em "parado", o ultimo aoOuvir ja trouxe o texto final.
 */
export function criarMicrofone({ aoOuvir, aoMudar }) {
  let fase = 'parado';
  let rec = null;
  let fechadas = [];    // frases prontas das voltas anteriores
  let daVolta = [];     // frases prontas da volta atual do reconhecimento
  let provisoria = '';  // a frase que ainda esta sendo ouvida
  let aviso = '';
  let bloqueado = false;
  let silencios = 0;
  let voltasCurtas = 0;
  let inicioDaVolta = 0;
  let relogio = null;

  const mudar = (nova) => { fase = nova; aoMudar({ fase, aviso, bloqueado }); };
  const contar = () => aoOuvir(juntarPedacos([...fechadas, ...daVolta, provisoria]));

  // a ultima frase, que ainda nao tinha fechado, nao se perde
  const guardarVolta = () => {
    fechadas.push(...daVolta, provisoria);
    daVolta = [];
    provisoria = '';
  };

  const encerrar = () => {
    clearTimeout(relogio);
    guardarVolta();
    contar();
    fechadas = [];
    rec = null;
    mudar('parado');
  };

  const comecarVolta = () => {
    const r = new Reconhecer();
    Object.assign(r, { lang: 'pt-BR', continuous: true, interimResults: true, maxAlternatives: 4 });
    const minha = (fn) => (e) => { if (rec === r) fn(e); }; // evento atrasado de uma volta antiga nao conta
    r.onstart = r.onaudiostart = minha(() => { if (fase === 'ligando') mudar('ouvindo'); });
    r.onresult = minha(aoResultado);
    r.onerror = minha(aoErro);
    r.onend = minha(aoParar);
    rec = r;
    inicioDaVolta = Date.now();
    r.start();
  };

  function aoResultado(e) {
    const frases = [...e.results];
    daVolta = frases.filter((f) => f.isFinal).map((f) => melhorPalpite([...f].map((p) => p.transcript)));
    provisoria = juntarPedacos(frases.filter((f) => !f.isFinal).map((f) => f[0]?.transcript)); // o iPhone acumula
    silencios = 0;
    if (fase === 'ligando') mudar('ouvindo');
    contar();
  }

  function aoErro({ error }) {
    if (error === 'no-speech') { silencios++; return; } // o aoParar liga de novo
    if (error === 'aborted') return;                    // parada nossa
    bloqueado = fase === 'ligando' && (error === 'not-allowed' || error === 'service-not-allowed');
    aviso = bloqueado ? AVISO.bloqueado : error === 'network' ? AVISO.semInternet : AVISO.parou;
    fase = 'parando'; // o aoParar encerra
  }

  function aoParar() {
    guardarVolta();
    if (fase === 'parando') { encerrar(); return; }
    voltasCurtas = Date.now() - inicioDaVolta < VOLTA_CURTA ? voltasCurtas + 1 : 0;
    if (silencios >= 2) aviso = AVISO.silencio;
    else if (voltasCurtas >= 3) aviso = AVISO.parou;
    if (aviso) { encerrar(); return; }
    const r = rec;
    relogio = setTimeout(() => {
      if (rec !== r) return;
      try { comecarVolta(); } catch { encerrar(); }
    }, PAUSA_PARA_RELIGAR);
  }

  return {
    get ligado() { return fase !== 'parado'; },
    ligar() {
      if (fase !== 'parado') return;
      aviso = '';
      silencios = 0;
      voltasCurtas = 0;
      mudar('ligando');
      try { comecarVolta(); } catch { aviso = AVISO.naoLigou; rec = null; mudar('parado'); }
    },
    parar() {
      if (fase === 'parado' || fase === 'parando') return;
      clearTimeout(relogio);
      mudar('parando');
      try { rec.stop(); } catch { /* ja tinha parado */ }
      relogio = setTimeout(() => { try { rec?.abort(); } catch { /* idem */ } encerrar(); }, ESPERA_PARA_FECHAR);
    },
    // fecha sem esperar o navegador e sem avisar mais nada
    soltar() {
      clearTimeout(relogio);
      const r = rec;
      rec = null;
      fase = 'parado';
      try { r?.abort(); } catch { /* idem */ }
    },
  };
}
