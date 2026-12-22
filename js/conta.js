// Contas e textos puros da ordem de servico: nada aqui toca a tela nem o banco.

export const VALIDADE_ORCAMENTO_DIAS = 10; // CDC art. 40, par. 1
export const GARANTIA_PADRAO_DIAS = 90; // CDC art. 26, II

const arred = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function dinheiro(n) {
  return arred(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// "1.299,90", "R$ 899", "899.90", "1.299" -> numero
export function lerDinheiro(t) {
  if (typeof t === 'number') return arred(t);
  let s = String(t ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? arred(n) : 0;
}

// Numero para o campo de valor: 1299.9 -> "1.299,90"; 0 -> ""
export function valorNoCampo(n) {
  const v = arred(n);
  if (!v) return '';
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function normalizar(t) {
  return String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// valor = o total da peca (quantidade x preco de cada)
export const precoDeCada = (it) => it.unitario ?? arred((Number(it.valor) || 0) / (it.qtd || 1));

export function porPrecoDeCada(it, preco) {
  it.unitario = arred(preco);
  it.valor = arred(it.unitario * it.qtd);
}

export function mudarQuantidade(it, qtd) {
  const preco = precoDeCada(it);
  it.qtd = Math.max(1, Math.min(99, qtd));
  if (preco > 0) porPrecoDeCada(it, preco);
}

export function totalPecas(itens) {
  return arred((itens || []).reduce((s, i) => s + (Number(i.valor) || 0), 0));
}

export function totais(os) {
  const pecas = totalPecas(os.itens);
  const mao = arred(os.maoDeObra);
  const desconto = arred(os.desconto);
  return { pecas, mao, desconto, total: arred(Math.max(0, pecas + mao - desconto)) };
}

// Placa antiga ABC-1234; Mercosul ABC1D23 (sem traco)
export function formatarPlaca(t) {
  const s = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (s.length <= 3) return s;
  if (s.length >= 5 && /[A-Z]/.test(s[4])) return s;
  return s.slice(0, 3) + '-' + s.slice(3);
}

export function formatarTelefone(t) {
  const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11);
  if (d.length <= 2) return d;
  const ddd = d.slice(0, 2), r = d.slice(2);
  if (r.length <= 4) return `(${ddd}) ${r}`;
  const corte = r.length === 9 ? 5 : 4;
  return `(${ddd}) ${r.slice(0, corte)}-${r.slice(corte)}`;
}

// Numero para o wa.me: so digitos, com 55 na frente
export function telefoneWhatsApp(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) return '55' + d;
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d;
  return '';
}

export function formatarKm(t) {
  const d = String(t || '').replace(/\D/g, '').slice(0, 7);
  return d ? Number(d).toLocaleString('pt-BR') : '';
}

// Datas no formato AAAA-MM-DD, sempre na hora local
export function hojeIso(agora = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}

export function somarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(a, m - 1, d + dias);
  return hojeIso(dt);
}

export function dataCurta(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function validadeDoOrcamento(os) {
  return somarDias(os.data, VALIDADE_ORCAMENTO_DIAS);
}

export function orcamentoVencido(os, hoje = hojeIso()) {
  return os.situacao === 'orcamento' && hoje > validadeDoOrcamento(os);
}

// ---------- precos aprendidos ----------

// precos = { chave: { nome, unitario, usos, quando } }
export function aprenderPrecos(precos, itens, quando = hojeIso()) {
  const novo = { ...precos };
  for (const i of itens || []) {
    const nome = String(i.descricao || '').trim();
    const qtd = Number(i.qtd) || 1;
    const valor = Number(i.valor) || 0;
    if (nome.length < 3 || valor <= 0) continue;
    const chave = normalizar(nome);
    const antes = novo[chave];
    // o sistema que a oficina escolheu a mao para essa peca (motor, freios...) vale da proxima vez
    const sistema = i.sistemaFixo && i.sistema ? i.sistema : antes?.sistema;
    novo[chave] = { nome, unitario: arred(valor / qtd), usos: (antes?.usos || 0) + 1, quando, ...(sistema ? { sistema } : {}) };
  }
  return novo;
}

export function sugerirPrecos(precos, texto, max = 5) {
  const palavras = normalizar(texto).split(' ').filter((p) => p.length >= 2);
  if (!palavras.length) return [];
  return Object.entries(precos || {})
    .filter(([chave]) => palavras.every((p) => chave.includes(p)))
    .filter(([chave]) => chave !== normalizar(texto))
    .sort((a, b) => b[1].usos - a[1].usos || (b[1].quando > a[1].quando ? 1 : -1))
    .slice(0, max)
    .map(([, v]) => v);
}

// ---------- o que o cliente assina ----------

const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', entrada: 'Entrada + restante na entrega' };
export const FORMAS_DE_PAGAMENTO = FORMAS;

export function textoDoPagamento(p = {}) {
  const formas = (p.formas || []).filter((f) => FORMAS[f]).map((f) => {
    if (f === 'entrada' && p.entrada) return `Entrada de ${dinheiro(p.entrada)} + restante na entrega`;
    return FORMAS[f];
  });
  return formas.join(', ');
}

function ordenar(v) {
  if (Array.isArray(v)) return v.map(ordenar);
  if (v && typeof v === 'object') {
    return Object.keys(v).sort().reduce((o, k) => ((o[k] = ordenar(v[k])), o), {});
  }
  return v;
}

// O conteudo exato que vale como contrato. Marcar peca comprada nao muda isto.
export function conteudoAssinado(os, oficina) {
  const t = totais(os);
  return ordenar({
    oficina: { nome: oficina.nome || '', documento: oficina.documento || '' },
    numero: os.numero,
    versao: os.versao || 1,
    data: os.data,
    validade: validadeDoOrcamento(os),
    // campos novos so entram quando preenchidos: o codigo de quem ja assinou continua o mesmo
    cliente: { nome: os.cliente?.nome || '', telefone: os.cliente?.telefone || '', ...(os.cliente?.cpf ? { cpf: os.cliente.cpf } : {}) },
    veiculo: { modelo: os.veiculo?.modelo || '', placa: os.veiculo?.placa || '', km: os.veiculo?.km || '', ...(os.veiculo?.ano ? { ano: Number(os.veiculo.ano) } : {}) },
    ...(os.inicio ? { inicio: os.inicio } : {}),
    itens: (os.itens || []).map((i) => ({
      descricao: i.descricao || '',
      qtd: Number(i.qtd) || 1,
      valor: arred(i.valor),
      garantiaDias: i.garantiaDias ?? null,
      // so entra quando marcado: o codigo de quem ja assinou continua o mesmo
      ...(i.doCliente ? { doCliente: true } : {}),
    })),
    maoDeObra: t.mao,
    desconto: t.desconto,
    total: t.total,
    garantiaDias: os.garantiaDias ?? GARANTIA_PADRAO_DIAS,
    pagamento: textoDoPagamento(os.pagamento),
    prazo: os.prazo || '',
    pecasOriginais: os.pecasOriginais !== false,
    observacoes: os.observacoes || '',
  });
}

export function textoParaAssinar(os, oficina) {
  return JSON.stringify(conteudoAssinado(os, oficina));
}

export function textoDaGarantia(dias) {
  if (!dias) return 'sem garantia';
  if (dias % 30 === 0 && dias < 360) return `${dias / 30} ${dias === 30 ? 'mês' : 'meses'}`;
  if (dias === 365) return '1 ano';
  return `${dias} dias`;
}

// A peca que o cliente traz nao tem garantia da oficina; as outras seguem a da linha ou a da OS
export function garantiaDoItem(item, os) {
  if (item?.doCliente) return 0;
  return item?.garantiaDias ?? os?.garantiaDias ?? GARANTIA_PADRAO_DIAS;
}

export function termoDeAutorizacao(os, oficina) {
  const garantia = textoDaGarantia(os.garantiaDias ?? GARANTIA_PADRAO_DIAS);
  const doCliente = (os.itens || []).filter((i) => i.doCliente && String(i.descricao || '').trim());
  const linhas = [
    `Autorizo a ${oficina.nome || 'oficina'} a fazer os serviços e trocar as peças deste orçamento nº ${os.numero}, pelo valor total de ${dinheiro(totais(os).total)}.`,
    os.pecasOriginais === false
      ? 'As peças fornecidas pela oficina são de reposição e não são originais de fábrica, como combinado.'
      : 'As peças usadas são novas e originais, salvo outra combinação escrita neste orçamento.',
    'Nenhum serviço ou peça fora desta lista será cobrado sem a minha aprovação de um novo orçamento.',
    `Garantia de ${garantia} a partir da entrega, nos serviços e nas peças fornecidas pela oficina, menos onde a linha disser outra.`,
  ];
  if (doCliente.length) {
    const nomes = doCliente.map((i) => String(i.descricao).trim()).join(', ');
    linhas.push(doCliente.length === 1
      ? `${nomes}: peça trazida pelo cliente, sem garantia da oficina.`
      : `${nomes}: peças trazidas pelo cliente, sem garantia da oficina.`);
  }
  if (os.inicio && os.prazo) linhas.push(`Início do serviço em ${dataCurta(os.inicio)} e entrega prevista para ${dataCurta(os.prazo)}.`);
  else if (os.inicio) linhas.push(`Início do serviço em ${dataCurta(os.inicio)}.`);
  else if (os.prazo) linhas.push(`Entrega prevista para ${dataCurta(os.prazo)}.`);
  const pag = textoDoPagamento(os.pagamento);
  if (pag) linhas.push(`Pagamento: ${pag}.`);
  return linhas;
}

// O aceite que o cliente marca: autoriza o servico (CDC art. 39, VI e 40) e aceita a assinatura
// eletronica como valida (MP 2.200-2/2001, art. 10, par. 2). Guardado igual na prova.
export function textoDoAceite(os, oficina) {
  return `Li este orçamento e autorizo a ${oficina.nome || 'oficina'} a fazer o serviço por ${dinheiro(totais(os).total)}. `
    + 'Concordo em assinar eletronicamente e reconheço esta assinatura como válida, nos termos do art. 10, § 2º, da MP 2.200-2/2001.';
}

export const BASE_LEGAL = 'Assinatura eletrônica simples (Lei 14.063/2020, art. 4º, I), admitida pelas partes como válida (MP 2.200-2/2001, art. 10, § 2º). '
  + 'Qualquer mudança no conteúdo muda o código de conferência.';

// ---------- mensagem do WhatsApp ----------

export function mensagemParaAssinar(os, oficina, link) {
  const nome = (os.cliente?.nome || '').split(' ')[0];
  const carro = [os.veiculo?.modelo, os.veiculo?.placa].filter(Boolean).join(', ');
  return [
    `Olá${nome ? ' ' + nome : ''}! Aqui é da ${oficina.nome || 'oficina'}.`,
    `Seu orçamento nº ${os.numero}${carro ? ` (${carro})` : ''} ficou em ${dinheiro(totais(os).total)}.`,
    `Para ver os itens e aprovar, é só abrir: ${link}`,
  ].join('\n');
}
