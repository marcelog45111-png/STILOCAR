// O que o mecanico fala vira itens do orcamento. Puro: recebe o texto (do microfone ou do ditado do teclado).
// "correia dentada 320, jogo de velas 4 por 45, amortecedor dianteiro 2 unidades 380 cada, mao de obra 900"
// -> correia (1 x R$ 320), jogo de velas (4 x R$ 45), amortecedor (2 x R$ 380), mao de obra R$ 900.
// Sem virgula tambem serve: depois do preco comeca a proxima peca.
import { normalizar } from './conta.js';
import { sistemaDaPeca } from './sistemas.js';

const UNIDADES = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
  quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700,
  oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 };
const QUANTIDADE = new Set(['unidade', 'unidades', 'un', 'und', 'peca', 'pecas', 'pc', 'pcs', 'x', 'vezes', 'jogos', 'pares', 'litro', 'litros', 'lt']);
const DINHEIRO = new Set(['reais', 'real', 'r$', 'conto', 'contos', 'pila', 'pilas']);
const ANTES_DO_NUMERO_DO_NOME = new Set(['aro', 'numero', 'n', 'no', 'medida', 'ano', 'modelo', 'serie']);
const ENCHIMENTO = new Set(['e', 'mais', 'tambem', 'de', 'do', 'da', 'um', 'uma', 'o', 'a', 'com', 'por', 'sai', 'fica', 'ficou',
  'custa', 'custando', 'vai', 'valor', 'preco', 'no', 'na', 'que', 'ai', 'entao', 'tipo', 'reais', 'real', 'cada']);
const VERBOS_DO_COMECO = new Set(['trocar', 'troca', 'colocar', 'coloca', 'por', 'botar', 'bota', 'poe', 'precisa', 'precisa de', 'vai', 'tem', 'mais', 'e', 'tambem', 'item']);

// "trezentos e vinte" -> "320"; "mil e duzentos" -> "1200"; "dois mil" -> "2000"
function numerosPorExtenso(toks) {
  const palavras = toks.map((x) => x.n);
  const saida = [];
  let i = 0;
  while (i < palavras.length) {
    const p = palavras[i];
    if (!(p in UNIDADES) && p !== 'mil') { saida.push(toks[i]); i++; continue; }
    let total = 0;
    let parcial = 0;
    let j = i;
    let usou = false;
    while (j < palavras.length) {
      const w = palavras[j];
      if (w in UNIDADES) { parcial += UNIDADES[w]; usou = true; j++; }
      else if (w === 'mil') { total += (parcial || 1) * 1000; parcial = 0; usou = true; j++; }
      else if (w === 'e' && usou && (palavras[j + 1] in UNIDADES || palavras[j + 1] === 'mil')) { j++; }
      else break;
    }
    // "uma correia" e "um jogo": numero sozinho antes de nome fica numero (vira quantidade)
    saida.push({ n: String(total + parcial), o: String(total + parcial) });
    i = j;
  }
  return saida;
}

// "1.200,50" -> 1200.5; "45,90" -> 45.9; "320" -> 320; "2.0" fica nome (motor 2.0)
function lerNumero(t) {
  if (/^\d+\.\d$/.test(t)) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+\.\d{2}$/.test(t)) return null;
  const s = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Cada palavra guarda como foi dita (o) e sem acento (n): a conta usa n, o nome da peca usa o
const SEPARA = new Set(['proximo', 'proxima', 'seguinte']);
function pedacos(texto) {
  return String(texto || '').toLowerCase()
    .replace(/r\$\s*/g, ' r$ ')
    .replace(/(\d)\s*x\b/g, '$1 x ').replace(/\bx\s*(\d)/g, 'x $1')
    .replace(/(\d)(reais|real)\b/g, '$1 $2')
    .replace(/[;\n]+|,(?!\d)|\.(?!\d)|\s-\s/g, ' | ')
    .split(/\s+/).filter(Boolean)
    .map((o) => {
      const n = normalizar(o);
      return SEPARA.has(n) ? { n: '|', o: '|' } : { n, o };
    });
}

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function limparNome(palavras) {
  const p = [...palavras];
  while (p.length && (VERBOS_DO_COMECO.has(p[0].n) || ENCHIMENTO.has(p[0].n))) p.shift();
  while (p.length && ENCHIMENTO.has(p[p.length - 1].n)) p.pop();
  return p.map((x) => x.o).join(' ');
}

/**
 * Le a fala inteira. precos = os precos que a oficina ja usou (nome bonito, preco e sistema aprendidos).
 * Devolve { itens: [{ descricao, qtd, valor, unitario?, sistema, semPreco }], maoDeObra?, desconto? }
 */
export function lerFala(texto, precos = {}) {
  const toks = numerosPorExtenso(pedacos(texto));
  const t = toks.map((x) => x.n);
  const itens = [];
  const resultado = { itens };
  let atual = { nome: [], qtd: null, unit: null, total: null, porCada: false };
  let campo = null; // 'maoDeObra' | 'desconto' quando a frase e desses

  const fechar = () => {
    const nome = limparNome(atual.nome);
    if (campo) {
      const v = atual.total ?? atual.unit;
      if (v != null) resultado[campo] = v;
    } else if (nome.length >= 2) {
      const qtd = Math.max(1, Math.min(99, Math.round(atual.qtd || 1)));
      const chave = normalizar(nome);
      const conhecido = precos?.[chave];
      let valor = atual.total ?? (atual.unit != null ? atual.unit * qtd : null);
      let unitario = atual.unit ?? (atual.total != null ? atual.total / qtd : null);
      const semPreco = valor == null;
      if (semPreco && conhecido?.unitario) { unitario = conhecido.unitario; valor = conhecido.unitario * qtd; }
      const descricao = conhecido?.nome || maiuscula(nome);
      itens.push({
        descricao,
        qtd,
        valor: Math.round((valor || 0) * 100) / 100,
        ...(unitario ? { unitario: Math.round(unitario * 100) / 100 } : {}),
        sistema: sistemaDaPeca(descricao, precos) || 'outros',
        semPreco: semPreco && !conhecido?.unitario,
      });
    }
    atual = { nome: [], qtd: null, unit: null, total: null, porCada: false };
    campo = null;
  };

  for (let i = 0; i < t.length; i++) {
    const tok = t[i];
    const ant = t[i - 1];
    const prox = t[i + 1];
    if (tok === '|') { fechar(); continue; }
    if (tok === 'mao' && prox === 'de' && t[i + 2] === 'obra') {
      if (atual.nome.length || atual.total != null) fechar();
      campo = 'maoDeObra'; i += 2; continue;
    }
    if (tok === 'desconto') {
      if (atual.nome.length || atual.total != null) fechar();
      campo = 'desconto'; continue;
    }
    const n = lerNumero(tok);
    if (n == null) {
      if (DINHEIRO.has(tok) || tok === 'cada' || tok === 'x') continue;
      // a peca anterior (ou a mao de obra) ja tem preco: palavra nova comeca outra peca
      if (atual.total != null || atual.unit != null) fechar();
      atual.nome.push(toks[i]);
      continue;
    }
    if (ANTES_DO_NUMERO_DO_NOME.has(ant)) { atual.nome.push(toks[i]); continue; }
    if (QUANTIDADE.has(prox) && prox !== 'x') {
      atual.qtd = n; i++; continue;
    }
    if (ant === 'x' && atual.qtd == null && atual.unit == null) { atual.qtd = n; continue; }
    if (prox === 'x') { atual.qtd = n; i++; continue; }
    // "2 amortecedores": numero antes do nome e quantidade (ate 20; 320 antes de nome seria preco perdido)
    if (!campo && atual.nome.length === 0 && atual.qtd == null && n <= 20 && Number.isInteger(n) && prox && lerNumero(prox) == null && !DINHEIRO.has(prox) && prox !== '|') {
      atual.qtd = n; continue;
    }
    // "jogo de velas 4 por 45": a quantidade vem e depois "por" o preco de cada
    if (prox === 'por' && atual.qtd == null && Number.isInteger(n) && n <= 99) {
      let k = i + 2;
      while (DINHEIRO.has(t[k])) k++;
      if (lerNumero(t[k]) != null) { atual.qtd = n; atual.porCada = true; i++; continue; }
    }
    if (atual.total != null || atual.unit != null) {
      // segundo numero seguido: "velas 4 45" -> 4 era quantidade
      if (atual.qtd == null && atual.total != null && Number.isInteger(atual.total) && atual.total <= 20) { atual.qtd = atual.total; atual.total = null; }
      else { fechar(); }
    }
    let k = i + 1;
    while (DINHEIRO.has(t[k])) k++;
    if (t[k] === 'cada' || atual.porCada) { atual.unit = n; if (t[k] === 'cada') k++; }
    else atual.total = n;
    i = k - 1;
  }
  fechar();
  return resultado;
}
