// O que o mecanico fala vira itens do orcamento. Puro: recebe o texto (do microfone ou do ditado do teclado).
//   "correia dentada 320, jogo de velas 4 por 45, amortecedor dianteiro 380 traseiro 350, mao de obra 900"
// Etapas: separar em palavras -> numeros por extenso -> consertar o que foi ouvido errado -> juntar numeros -> correcoes ->
// percorrer as palavras montando uma peca de cada vez (LeitorDaFala).
import { normalizar } from '../conta.js';
import { sistemaDaPeca } from '../sistemas.js';
import { casarEm, montarIndice, palavras, radical } from '../catalogo-pecas.js';
import { juntarNumeros, lerNumero, porExtenso } from './numeros.js';
import { consertarOuvido } from './ouvido.js';
import * as v from './vocabulario.js';

const centavos = (n) => Math.round(n * 100) / 100;
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const emRadical = (n) => radical(n.replace(/[^a-z0-9$|]+/g, ''));

// Cada palavra guarda como foi dita (o) e sem acento (n): a conta usa n, o nome da peca usa o. "|" separa pecas.
const SEPARA = new Set(['proximo', 'proxima', 'seguinte']);
function separarPalavras(texto) {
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

// "180, nao, 190" -> "190"
function aplicarCorrecoes(toks) {
  const saida = [];
  for (let i = 0; i < toks.length; i++) {
    if (!v.CORRIGE.has(toks[i].n)) { saida.push(toks[i]); continue; }
    let j = i + 1;
    while (toks[j] && (toks[j].n === '|' || toks[j].n === 'e' || v.CORRIGE.has(toks[j].n))) j++;
    let k = saida.length - 1;
    while (k >= 0 && (saida[k].n === '|' || v.DINHEIRO.has(saida[k].n))) k--;
    if (lerNumero(toks[j]?.n) == null || lerNumero(saida[k]?.n) == null) { saida.push(toks[i]); continue; }
    saida.length = k; // tira o numero errado; o certo entra na proxima volta
    i = j - 1;
  }
  return saida;
}

function limparNome(nome) {
  const p = [...nome];
  const sobra = (x) => v.VERBOS_DO_COMECO.has(x.n) || v.ENCHIMENTO.has(x.n);
  // "troca de oleo" e o nome do servico; "troca a correia" e so o verbo
  while (p.length && sobra(p[0]) && !(p[0].n === 'troca' && p[1]?.n === 'de')) p.shift();
  while (p.length && v.ENCHIMENTO.has(p[p.length - 1].n)) p.pop();
  return p;
}
const escrever = (nome) => nome.map((x) => (v.SIGLAS.has(x.n) || /^(\d+w\d+|[hr]\d+)$/.test(x.n) ? x.o.toUpperCase() : x.o)).join(' ');
const temLado = (nome) => nome.some((x) => v.LADO.has(x.n));

// As pecas que a oficina ja usou tambem separam a fala, mesmo fora do catalogo. Montado uma vez por tabela de precos.
const indices = new WeakMap();
function indiceDaOficina(precos) {
  if (!precos) return null;
  if (!indices.has(precos)) {
    const usadas = Object.values(precos).filter((p) => p?.nome?.length >= 4 && !palavras(p.nome).every((x) => v.LADO.has(x)));
    indices.set(precos, montarIndice(usadas.map((p) => ({ nome: p.nome, preco: p }))));
  }
  return indices.get(precos);
}

const pecaVazia = () => ({ nome: [], qtd: null, unit: null, total: null, porCada: false, doCliente: false, precoAntes: false });

class LeitorDaFala {
  constructor(texto, precos) {
    this.precos = precos;
    this.daOficina = indiceDaOficina(precos);
    this.toks = [separarPalavras, porExtenso, consertarOuvido, juntarNumeros, aplicarCorrecoes].reduce((dado, etapa) => etapa(dado), texto);
    this.t = this.toks.map((x) => x.n);
    this.rads = this.t.map(emRadical);
    this.itens = [];
    this.nomes = [];    // o nome de cada item, em palavras: "traseiro 350" herda o nome do anterior
    this.valores = {};  // maoDeObra e desconto
    this.campo = null;  // qual dos dois esta sendo falado
    this.peca = pecaVazia();
  }

  ler() {
    // cada passo le uma ou mais palavras e devolve a posicao da proxima
    for (let i = 0; i < this.t.length;) {
      const n = lerNumero(this.t[i]);
      i = n == null ? this.lerPalavra(i) : this.lerValor(i, n);
    }
    this.fechar();
    return { itens: this.itens, ...this.valores };
  }

  get temPreco() { return this.peca.total != null || this.peca.unit != null; }
  get temNome() { return limparNome(this.peca.nome).length > 0; }

  pecaEm(i) {
    const catalogo = casarEm(this.rads, i);
    const usada = this.daOficina && casarEm(this.rads, i, this.daOficina);
    return usada && usada.tamanho > (catalogo?.tamanho || 0) ? usada : catalogo;
  }
  comecaPeca(i) { return v.abrePeca(this.t[i]) || !!this.pecaEm(i); }

  // ---------- palavras ----------
  lerPalavra(i) {
    const { t, peca } = this;
    const tok = t[i];
    if (tok === '|') { this.fechar(); return i + 1; }
    if (tok === 'mao' && t[i + 1] === 'de' && t[i + 2] === 'obra') return this.abrirCampo('maoDeObra', i + 3);
    if (tok === 'desconto') return this.abrirCampo('desconto', i + 1);
    if (v.APAGA.has(tok)) { const fim = this.apagar(i); if (fim) return fim; }
    if (tok === 'tira' && v.A_ULTIMA.has(t[i + 2])) return this.apagar(i);
    if (v.DINHEIRO.has(tok) || tok === 'cada' || tok === 'x') return i + 1;
    if (this.temPreco && v.DEPOIS_DO_PRECO.has(tok)) return i + 1;
    if (tok === 'cliente' && !this.campo) return this.lerCliente(i);
    // "disco de freio par 300"
    if (tok === 'par' && this.temNome && !this.temPreco && !v.LIGACAO.has(t[i + 1]) && !this.comecaPeca(i + 1)) { peca.qtd = 2; return i + 1; }
    if (v.LADO.has(tok) && this.temPreco && this.temNome && !temLado(peca.nome) && lerNumero(t[i + 1]) == null) return this.porNoNome(i, 1); // "pastilha 180 dianteira"

    const achada = this.campo ? null : this.pecaEm(i);
    const abreOutra = !this.campo && (achada || v.abrePeca(tok)) && !v.NAO_ABRE_DEPOIS.has(t[i - 1]);
    // a peca (ou a mao de obra) anterior ja tem preco, ou esta palavra abre outra: a anterior acabou
    const acabou = this.temPreco && (this.campo || this.temNome) && !peca.precoAntes;
    if (acabou || (abreOutra && this.temNome)) this.fechar();
    return this.porNoNome(i, achada?.tamanho || 1);
  }

  porNoNome(i, quantas) {
    this.peca.nome.push(...this.toks.slice(i, i + quantas));
    return i + quantas;
  }

  abrirCampo(campo, fim) {
    this.fechar();
    this.campo = campo;
    return fim;
  }

  lerCliente(i) {
    if (this.temPreco) this.fechar();
    const { nome } = this.peca;
    this.peca.doCliente = true;
    while (nome.length && v.ANTES_DE_CLIENTE.has(nome[nome.length - 1].n)) nome.pop();
    do i++; while (v.DEPOIS_DE_CLIENTE.has(this.t[i]));
    return i;
  }

  // "apaga a ultima" ou "apaga a pastilha". Devolve onde continuar, ou null se nao era isso.
  apagar(i) {
    let j = i + 1;
    while (['a', 'o', 'as', 'os'].includes(this.t[j])) j++;
    const achada = this.pecaEm(j);
    const ultima = this.t[j] == null || this.t[j] === '|' || v.A_ULTIMA.has(this.t[j]);
    if (!ultima && !achada) return null;
    this.fechar();
    let k = this.itens.length - 1;
    if (achada) {
      const alvo = this.rads.slice(j, j + achada.tamanho).join(' ');
      while (k >= 0 && !this.nomes[k].map((x) => emRadical(x.n)).join(' ').startsWith(alvo)) k--;
    }
    if (k >= 0) { this.itens.splice(k, 1); this.nomes.splice(k, 1); }
    return achada ? j + achada.tamanho : j + (this.t[j] && this.t[j] !== '|' ? 1 : 0);
  }

  // ---------- numeros ----------
  lerValor(i, n) {
    const { t, peca } = this;
    const ant = t[i - 1];
    const prox = t[i + 1];
    const inteiro = Number.isInteger(n);
    if (this.campo) return this.lerPreco(i, n);

    // o numero e do nome: "aro 14", "60 amperes"
    if (v.ANTES_DO_NUMERO_DO_NOME.has(ant)) return this.porNoNome(i, 1);
    if (v.MEDIDA.has(prox) && this.temNome) return this.porNoNome(i, 2);

    // "um jogo de vela", "2 amortecedores", "e dois traseiros": quantidade da peca que vem agora
    if (inteiro && n >= 1 && n <= 20 && prox && !v.QUANTIDADE.has(prox)) {
      const outroLado = v.LADO.has(prox) && temLado(peca.nome);
      if (this.comecaPeca(i + 1) || outroLado) {
        if (this.temNome || this.temPreco) this.fechar();
        this.peca.nome = [];
        this.peca.qtd = n;
        return i + 1;
      }
      const vemNome = prox !== '|' && lerNumero(prox) == null && !v.DINHEIRO.has(prox);
      if (vemNome && !peca.nome.length && peca.qtd == null) { peca.qtd = n; return i + 1; }
    }

    // "2 unidades", "2x", "x 2", "4 por 45"
    if (v.QUANTIDADE.has(prox)) { peca.qtd = n; return i + 2; }
    if (ant === 'x' && peca.qtd == null && peca.unit == null) { peca.qtd = n; return i + 1; }
    if (prox === 'por' && peca.qtd == null && inteiro && n <= 99 && lerNumero(t[this.pularDinheiro(i + 2)]) != null) {
      peca.qtd = n;
      peca.porCada = true;
      return i + 2;
    }

    // "320 da correia dentada": o preco veio antes
    const depois = this.pularDinheiro(i + 1);
    if ((!peca.nome.length || this.temPreco) && n > 20 && /^(d[aeo]s?|n[ao]s?)$/.test(t[depois] || '')) {
      if (this.temPreco) this.fechar();
      this.peca.nome = [];
      this.peca.total = n;
      this.peca.precoAntes = true;
      return depois + 1;
    }

    // numero bem pequeno sem "reais" e quantidade: "lampada h7 duas", "velas 4 45"
    if (inteiro && n <= 4 && this.temNome && !this.temPreco && peca.qtd == null && !v.DINHEIRO.has(prox) && !v.DINHEIRO.has(ant) && prox !== 'cada') {
      peca.qtd = n;
      return i + 1;
    }
    if (this.temPreco) {
      // dois numeros seguidos: "velas 8 45" -> o primeiro era a quantidade
      if (peca.qtd == null && Number.isInteger(peca.total) && peca.total <= 20) { peca.qtd = peca.total; peca.total = null; }
      else this.fechar();
    }
    return this.lerPreco(i, n);
  }

  pularDinheiro(k) {
    while (v.DINHEIRO.has(this.t[k])) k++;
    return k;
  }

  lerPreco(i, n) {
    const k = this.pularDinheiro(i + 1);
    const cada = this.t[k] === 'cada';
    if (cada || this.peca.porCada) this.peca.unit = n; else this.peca.total = n;
    return cada ? k + 1 : k;
  }

  // ---------- terminar uma peca ----------
  fechar() {
    const { peca, campo } = this;
    this.peca = pecaVazia();
    this.campo = null;
    if (campo) {
      const valor = peca.total ?? peca.unit;
      if (valor != null) this.valores[campo] = valor;
      return;
    }
    let nome = limparNome(peca.nome);
    if (escrever(nome).length < 2) return;
    const anterior = this.nomes[this.nomes.length - 1];
    if (anterior && nome.every((x) => v.LADO.has(x.n) || v.ENCHIMENTO.has(x.n))) {
      const base = anterior.filter((x) => !v.LADO.has(x.n));
      // "amortecedor, dianteiro": so completa o nome. "traseiro 350": outra peca igual, do outro lado
      if (!temLado(anterior) && peca.total == null && peca.unit == null && peca.qtd == null) { this.nomes.pop(); this.renomear([...anterior, ...nome]); return; }
      nome = [...base, ...nome];
    }
    this.nomes.push(nome);
    this.itens.push(this.montarItem(nome, peca));
  }

  renomear(nome) {
    const it = this.itens[this.itens.length - 1];
    this.nomes.push(nome);
    it.descricao = maiuscula(escrever(nome));
    it.sistema = sistemaDaPeca(it.descricao, this.precos) || 'outros';
  }

  // a peca com este nome que a oficina ja cobrou ("pastilhas de freio" acha "Pastilha de freio")
  jaCobrada(nome) {
    const rads = palavras(escrever(nome)).map(radical);
    const achada = this.daOficina && casarEm(rads, 0, this.daOficina);
    return achada && achada.tamanho === rads.length ? achada.preco : null;
  }

  montarItem(nome, { qtd, unit, total, doCliente }) {
    const conhecida = this.jaCobrada(nome);
    qtd = Math.max(1, Math.min(99, Math.round(qtd || 1)));
    const falouPreco = unit != null || total != null;
    const unitario = unit ?? (total != null ? total / qtd : !doCliente && conhecida?.unitario) ?? 0;
    const valor = total ?? unitario * qtd;
    const descricao = conhecida?.nome || maiuscula(escrever(nome));
    return {
      descricao,
      qtd,
      valor: centavos(valor || 0),
      ...(unitario ? { unitario: centavos(unitario) } : {}),
      sistema: sistemaDaPeca(descricao, this.precos) || 'outros',
      semPreco: !doCliente && !falouPreco && !conhecida?.unitario,
      ...(doCliente ? { doCliente: true } : {}),
    };
  }
}

/**
 * Le a fala inteira. precos = os precos que a oficina ja usou (nome bonito, preco e parte do carro aprendidos).
 * Devolve { itens: [{ descricao, qtd, valor, unitario?, sistema, semPreco, doCliente? }], maoDeObra?, desconto? }
 * A peca que o cliente traz entra com valor 0 (ele ja comprou).
 */
export const lerFala = (texto, precos = null) => new LeitorDaFala(texto, precos).ler();
