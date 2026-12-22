// Conserta o que o celular ouve errado: "violeta" -> bieleta, "homo cinetica" -> homocinetica, "embriagem" -> embreagem. Puro.
// Apareceu um erro novo de escuta? Acrescente em TROCAS (sem acento -> como deve ficar escrito).
import { normalizar } from '../conta.js';
import { VOCABULARIO, radical } from '../catalogo-pecas.js';
import * as v from './vocabulario.js';

const TROCAS = {
  violeta: 'bieleta', violetas: 'bieletas', 'bi eleta': 'bieleta', 'vi eleta': 'bieleta', 'bia leta': 'bieleta',
  pivot: 'pivô', pivots: 'pivôs', 'pi vo': 'pivô',
  cochim: 'coxim', cochins: 'coxins', cochin: 'coxim', coxin: 'coxim', 'com chim': 'coxim',
  'homo cinetica': 'homocinética', 'omo cinetica': 'homocinética', 'homem cinetica': 'homocinética', 'semi eixo': 'semieixo',
  'pastilha de frio': 'pastilha de freio', 'pastilhas de frio': 'pastilhas de freio', 'disco de frio': 'disco de freio',
  'discos de frio': 'discos de freio', 'lona de frio': 'lona de freio', 'fluido de frio': 'fluido de freio',
  'oleo de frio': 'óleo de freio', 'freio a disco': 'disco de freio',
  'barra atual': 'barra axial', 'barra social': 'barra axial', 'terminal atual': 'terminal axial', 'terminal social': 'terminal axial',
  'sonda lambida': 'sonda lambda', 'sonda lampada': 'sonda lambda', 'sonda lamba': 'sonda lambda',
  'corpo de ingestao': 'corpo de injeção', 'bico em jetor': 'bico injetor', 'bico injetora': 'bico injetor',
  'filtro de olho': 'filtro de óleo', 'oleo de motorola': 'óleo de motor', 'troca de olho': 'troca de óleo', 'bomba de olho': 'bomba de óleo',
  'te be i': 'TBI', 't b i': 'TBI', 'tbe': 'TBI', 'p v': 'PV', 'a b s': 'ABS',
  'valvula termo estatica': 'válvula termostática', 'termo estatica': 'termostática',
  'cremalheiro': 'cremalheira', 'cama lheira': 'cremalheira', 'tri zeta': 'trizeta', 'tresseta': 'trizeta',
  'hidro vacuo': 'hidrovácuo', 'retem tor': 'retentor', 'reten tor': 'retentor',
};
const MAIOR_TROCA = Math.max(...Object.keys(TROCAS).map((k) => k.split(' ').length));

// como se escreve a palavra do catalogo (la fica sem acento)
const COM_ACENTO = { pivo: 'pivô', oleo: 'óleo', lampada: 'lâmpada', valvula: 'válvula', homocinetica: 'homocinética',
  termostatica: 'termostática', reservatorio: 'reservatório', direcao: 'direção', suspensao: 'suspensão', injecao: 'injeção',
  ignicao: 'ignição', higienizacao: 'higienização', revisao: 'revisão', diagnostico: 'diagnóstico', cambio: 'câmbio',
  combustivel: 'combustível', cabecote: 'cabeçote', hidraulica: 'hidráulica', hidraulico: 'hidráulico', eletrica: 'elétrica',
  descarbonizacao: 'descarbonização', automatico: 'automático', sintetico: 'sintético', macaneta: 'maçaneta', plato: 'platô' };

const CONHECIDAS = [v.QUANTIDADE, v.DINHEIRO, v.MEDIDA, v.LADO, v.ENCHIMENTO, v.VERBOS_DO_COMECO, v.DEPOIS_DO_PRECO,
  v.CORRIGE, v.APAGA, v.A_ULTIMA, v.DEPOIS_DE_CLIENTE, new Set(['cliente', 'desconto', 'centavos', 'centavo'])];

// uma palavra vira a outra trocando, pondo ou tirando uma letra?
function umaLetraDeDiferenca(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return ra.slice(1) === rb.slice(1) || ra.slice(1) === rb || ra === rb.slice(1);
}

// Palavra desconhecida e comprida, a uma letra de uma palavra de peca. Verbo ("revisar") fica como esta.
function parecida(n) {
  if (n.length < 6 || !/^[a-z]+$/.test(n) || /[aei]r$/.test(n)) return null;
  const r = radical(n);
  if (VOCABULARIO.has(r) || CONHECIDAS.some((grupo) => grupo.has(n))) return null;
  const achadas = [...VOCABULARIO].filter((p) => p.length >= 5 && p[0] === r[0] && umaLetraDeDiferenca(p, r));
  return achadas.length === 1 ? achadas[0] : null; // na duvida entre duas, nao mexe
}

const emPalavras = (texto) => texto.split(' ').map((o) => ({ o, n: normalizar(o) }));

export function consertarOuvido(toks) {
  const saida = [];
  for (let i = 0; i < toks.length; i++) {
    let usou = 0;
    for (let k = Math.min(MAIOR_TROCA, toks.length - i); k > 0 && !usou; k--) {
      const certo = TROCAS[toks.slice(i, i + k).map((x) => x.n).join(' ')];
      if (certo) { saida.push(...emPalavras(certo)); usou = k; }
    }
    if (usou) { i += usou - 1; continue; }
    const certa = parecida(toks[i].n);
    saida.push(...(certa ? emPalavras(COM_ACENTO[certa] || certa) : [toks[i]]));
  }
  return saida;
}
