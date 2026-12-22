// Junta o que o reconhecimento de voz do celular manda em pedacos. Puro.
import { normalizar } from '../conta.js';
import { casarEm, palavras, radical } from '../catalogo-pecas.js';
import { LADO } from './vocabulario.js';

const igual = (s) => normalizar(s).replace(/[^a-z0-9$]+/g, ' ').trim();

// Depois da pausa veio a continuacao da mesma peca ("correia dentada" ... "320"), e nao outra peca?
const CONTINUA = new Set(['de', 'do', 'da', 'dos', 'das', 'no', 'na', 'e', 'x', 'por', 'cada', 'reais', 'com', 'que', 'cliente', 'nao', 'par']);
function mesmaPeca(antes, depois) {
  const a = palavras(antes);
  const d = palavras(depois);
  const ultima = a[a.length - 1];
  if (!a.length || !d.length || /^\d/.test(ultima) || CONTINUA.has(ultima)) return true;
  if (/^\d/.test(d[0]) || CONTINUA.has(d[0]) || LADO.has(d[0])) return true;
  // o nome de uma peca atravessa a pausa: "sensor" ... "map"
  const rads = [...a, ...d].map(radical);
  for (let i = Math.max(0, a.length - 4); i < a.length; i++) if (casarEm(rads, i)?.tamanho > a.length - i) return true;
  return false;
}

/**
 * O texto de uma escuta, na ordem. A pausa entre duas pecas vira virgula: e ela que separa peca que nao esta no catalogo.
 * Alguns aparelhos (Chrome do Android, Safari do iPhone) mandam a frase inteira de novo a cada pedaco
 * ("correia", "correia dentada", "correia dentada 320"): o pedaco que repete o anterior toma o lugar dele.
 */
export function juntarPedacos(pedacos) {
  const saida = [];
  for (const bruto of pedacos) {
    const p = String(bruto || '').trim();
    if (!p) continue;
    if (saida.length) {
      const a = igual(saida[saida.length - 1]);
      const b = igual(p);
      if (b === a || a.startsWith(b + ' ')) continue;                       // repetiu
      if (b.startsWith(a)) { saida[saida.length - 1] = p; continue; }       // a frase cresceu
      if (b.startsWith(igual(saida.join(' ')))) { saida.length = 0; }       // mandou tudo desde o comeco
    }
    saida.push(p);
  }
  return saida.reduce((texto, p) => (texto ? texto + (mesmaPeca(texto, p) ? ' ' : ', ') + p : p), '');
}

/** O celular da mais de um palpite por frase: fica o que tem mais palavras de peca (no empate, o primeiro). */
export function melhorPalpite(palpites) {
  const pontos = (texto) => {
    const rads = palavras(texto).map(radical);
    let soma = 0;
    for (let i = 0; i < rads.length;) {
      const tamanho = casarEm(rads, i)?.tamanho || 0;
      soma += tamanho;
      i += tamanho || 1;
    }
    return soma;
  };
  let melhor = palpites[0] || '';
  for (const p of palpites.slice(1)) if (pontos(p) > pontos(melhor)) melhor = p;
  return melhor;
}
