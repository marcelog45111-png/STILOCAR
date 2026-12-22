// Os numeros da fala: por extenso, com centavos, medida de pneu e de oleo. Puro.
// Cada palavra e { o: como foi dita, n: sem acento }.
import { DINHEIRO } from './vocabulario.js';

const VALOR = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
const palavra = (texto) => ({ n: String(texto), o: String(texto) });

// "1.200,50" -> 1200.5; "45,90" -> 45.9; "320" -> 320; "2.0" nao e preco (motor 2.0)
export function lerNumero(t) {
  if (t == null || /^\d+\.\d$/.test(t)) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+\.\d{2}$/.test(t)) return null;
  const milhar = t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t);
  return Number(milhar ? t.replace(/\./g, '').replace(',', '.') : t);
}

// So soma o que cabe no numero de antes: "trezentos e vinte" = 320, mas "quatro quarenta e cinco" = 4 e 45
const cabe = (antes, novo) => (antes >= 100 ? novo < 100 : antes >= 20 ? novo < 10 : false) && novo > 0;

export function porExtenso(toks) {
  const saida = [];
  for (let i = 0; i < toks.length;) {
    if (!(toks[i].n in VALOR) && toks[i].n !== 'mil') { saida.push(toks[i++]); continue; }
    let milhares = 0;
    let resto = 0;
    let ultimo = null; // a ultima parcela: diz o que ainda cabe
    const doOleo = toks[i - 1]?.n === 'w'; // "cinco w trinta quatro litros": 5w30, 4 litros
    while (i < toks.length) {
      const j = ultimo != null && toks[i].n === 'e' ? i + 1 : i;
      const p = toks[j]?.n;
      if (p === 'mil' && !milhares) { milhares = (resto || 1) * 1000; resto = 0; ultimo = 1000; }
      else if (p in VALOR && (ultimo == null || ultimo === 1000 || cabe(ultimo, VALOR[p]))) { resto += VALOR[p]; ultimo = VALOR[p]; }
      else break;
      i = j + 1;
      if (doOleo) break;
    }
    saida.push(palavra(milhares + resto));
  }
  return saida;
}

// "320 reais e 50 centavos" e "45 e 90" -> 320,50 e 45,90
function juntarCentavos(toks) {
  const saida = [];
  for (let i = 0; i < toks.length; i++) {
    const reais = toks[i].n;
    const e = DINHEIRO.has(toks[i + 1]?.n) ? i + 2 : i + 1;
    const cent = toks[e + 1]?.n;
    const depois = toks[e + 2]?.n;
    const dito = depois === 'centavos' || depois === 'centavo';
    // sem dizer "centavos", numero pequeno antes de uma palavra e a quantidade da proxima peca ("45 e 10 parafusos")
    const fecha = !depois || depois === '|' || depois === 'cada' || DINHEIRO.has(depois) || Number(cent) > 20;
    if (/^\d+$/.test(reais) && toks[e]?.n === 'e' && /^\d{1,2}$/.test(cent) && (dito || (/^[1-9]\d$/.test(cent) && fecha))) {
      saida.push(palavra(`${reais},${cent.padStart(2, '0')}`));
      i = dito ? e + 2 : e + 1;
    } else saida.push(toks[i]);
  }
  return saida;
}

// "5 w 30" -> 5w30; "175 70 14", "175 barra 70 aro 14" -> 175/70 R14
function juntarMedidas(toks) {
  const texto = toks.map((x) => x.n);
  const saida = [];
  for (let i = 0; i < toks.length; i++) {
    const oleo = texto.slice(i, i + 3).join(' ').match(/^(\d{1,2}) ?(?:w|dablio) ?(\d{2})(?= |$)/);
    if (oleo) {
      saida.push(palavra(`${oleo[1]}w${oleo[2]}`));
      i += oleo[0].split(' ').length - 1;
      continue;
    }
    const pneu = texto.slice(i, i + 5).join(' ').match(/^([1-3]\d5)(?: barra | \/ |\/| )([3-8][05]) (?:aro |r )?r?(1[2-9]|2[0-4])(?= |$)/);
    if (pneu) {
      saida.push(palavra(`${pneu[1]}/${pneu[2]}`), palavra(`r${pneu[3]}`));
      i += pneu[0].split(' ').length - 1;
      continue;
    }
    saida.push(toks[i]);
  }
  return saida;
}

export const juntarNumeros = (toks) => juntarCentavos(juntarMedidas(toks));
