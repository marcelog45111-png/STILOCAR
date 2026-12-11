// O banco da oficina. Hoje grava no proprio navegador (modo local, para testar);
// o Supabase entra no lugar com as mesmas funcoes, sem mudar as telas.
import { aprenderPrecos, hojeIso, textoParaAssinar, GARANTIA_PADRAO_DIAS } from './conta.js';
import { acharClienteDaOS, juntarNoCliente, novoCliente } from './clientes.js';

const CHAVE = 'stilocar:v1';

export const OFICINA_PADRAO = {
  nome: 'Stilo Car',
  subtitulo: 'Oficina mecânica',
  documento: '37.845.470/0001-66',
  endereco: 'R. Cel. Donato Mascarenhas, 958 · Jardim Paulista · São José dos Campos',
  whatsapp: '(12) 99195-7528',
  telefone: '(12) 3921-4044',
  pix: '',
  garantiaDias: GARANTIA_PADRAO_DIAS,
  pecasOriginais: false, // as pecas que a Stilo Car fornece sao de reposicao
  marcas: 'Renault e Peugeot',
};

function vazio() {
  return { oficina: { ...OFICINA_PADRAO }, os: [], precos: {}, clientes: [], proximoNumero: 1 };
}

function ler() {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE));
    if (!d || !Array.isArray(d.os)) return vazio();
    d.clientes ??= [];
    return d;
  } catch {
    return vazio();
  }
}

function gravar(d) {
  localStorage.setItem(CHAVE, JSON.stringify(d));
}

function idNovo() {
  return crypto.randomUUID();
}

// Token do link do cliente: 24 caracteres sorteados, impossivel de adivinhar
function tokenNovo() {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_');
}

export function novaOS(numero, oficina, agora = new Date()) {
  return {
    id: idNovo(),
    numero,
    versao: 1,
    situacao: 'orcamento',
    data: hojeIso(agora),
    clienteId: null,
    cliente: { nome: '', telefone: '', cpf: '' },
    veiculo: { modelo: '', placa: '', km: '', marca: '', modeloBase: '', versao: '', ano: null },
    itens: [],
    maoDeObra: 0,
    desconto: 0,
    pagamento: { formas: [], entrada: 0 },
    inicio: '',
    prazo: '',
    garantiaDias: oficina.garantiaDias ?? GARANTIA_PADRAO_DIAS,
    pecasOriginais: oficina.pecasOriginais ?? OFICINA_PADRAO.pecasOriginais,
    observacoes: '',
    token: tokenNovo(),
    enviadoEm: null,
    assinatura: null,
    versoesAnteriores: [],
    // trilha de auditoria: o que aconteceu com o documento, em ordem
    historico: [{ evento: 'criado', quando: agora.toISOString() }],
    criadaEm: agora.toISOString(),
    alteradaEm: agora.toISOString(),
  };
}

export const banco = {
  modo: 'local',

  async oficina() {
    return ler().oficina;
  },

  async salvarOficina(campos) {
    const d = ler();
    d.oficina = { ...d.oficina, ...campos };
    gravar(d);
    return d.oficina;
  },

  async proximoNumero() {
    return ler().proximoNumero;
  },

  async definirProximoNumero(n) {
    const d = ler();
    const maior = d.os.reduce((m, o) => Math.max(m, o.numero), 0);
    if (!Number.isInteger(n) || n <= maior) throw new Error(`O próximo número precisa ser maior que ${maior}.`);
    d.proximoNumero = n;
    gravar(d);
  },

  async listar() {
    return ler().os.slice().sort((a, b) => b.numero - a.numero);
  },

  async ler(id) {
    return ler().os.find((o) => o.id === id) || null;
  },

  // cliente (opcional): ja nasce com o cliente e o carro do cadastro
  async criar({ cliente = null, carro = null } = {}) {
    const d = ler();
    const os = novaOS(d.proximoNumero, d.oficina);
    if (cliente) { os.clienteId = cliente.id; os.cliente = { nome: cliente.nome, telefone: cliente.telefone || '', cpf: cliente.cpf || '' }; }
    if (carro) { const { km, ...resto } = carro; os.veiculo = { ...os.veiculo, ...resto }; }
    d.os.push(os);
    d.proximoNumero = os.numero + 1;
    gravar(d);
    return os;
  },

  // Assinada, a OS so aceita mudanca que nao mexe no contrato (peca comprada).
  async salvar(os) {
    const d = ler();
    const i = d.os.findIndex((o) => o.id === os.id);
    if (i < 0) throw new Error('Essa OS não existe mais.');
    const antes = d.os[i];
    if (antes.assinatura && antes.versao === os.versao &&
        textoParaAssinar(antes, d.oficina) !== textoParaAssinar(os, d.oficina)) {
      throw new Error('Esta OS já foi assinada. Para mudar, crie uma nova versão.');
    }
    // a trilha so cresce pelo banco: a copia da tela nunca apaga um evento
    d.os[i] = { ...os, assinatura: antes.versao === os.versao ? antes.assinatura : os.assinatura,
      historico: antes.historico || os.historico || [], alteradaEm: new Date().toISOString() };
    gravar(d);
    return d.os[i];
  },

  async apagar(id) {
    const d = ler();
    const os = d.os.find((o) => o.id === id);
    if (os?.assinatura) throw new Error('OS assinada não pode ser apagada: ela é a prova da autorização.');
    d.os = d.os.filter((o) => o.id !== id);
    gravar(d);
  },

  // Guarda a versao assinada e volta a ser orcamento, com link novo.
  async novaVersao(id) {
    const d = ler();
    const os = d.os.find((o) => o.id === id);
    if (!os?.assinatura) throw new Error('Só OS assinada ganha nova versão.');
    const { versoesAnteriores = [], ...copia } = os;
    os.versoesAnteriores = [...versoesAnteriores, copia];
    os.versao += 1;
    os.situacao = 'orcamento';
    os.assinatura = null;
    os.enviadoEm = null;
    os.data = hojeIso();
    os.token = tokenNovo();
    os.historico = [...(os.historico || []), { evento: 'novaVersao', quando: new Date().toISOString(), detalhe: `versão ${os.versao}` }];
    gravar(d);
    return os;
  },

  async precos() {
    return ler().precos;
  },

  async aprender(itens) {
    const d = ler();
    d.precos = aprenderPrecos(d.precos, itens);
    gravar(d);
  },

  // ---- clientes ----
  async clientes() {
    return ler().clientes;
  },

  async cliente(id) {
    return ler().clientes.find((c) => c.id === id) || null;
  },

  async salvarCliente(cliente) {
    const d = ler();
    const i = d.clientes.findIndex((c) => c.id === cliente.id);
    const novo = { ...cliente, alteradoEm: new Date().toISOString() };
    if (i >= 0) d.clientes[i] = novo; else d.clientes.push(novo);
    gravar(d);
    return novo;
  },

  // Guarda (ou atualiza) o cliente e o carro da OS no cadastro e liga a OS a ele
  async lembrarCliente(osId) {
    const d = ler();
    const os = d.os.find((o) => o.id === osId);
    if (!os || !String(os.cliente?.nome || '').trim()) return null;
    const achado = acharClienteDaOS(d.clientes, os);
    const cliente = juntarNoCliente(achado || novoCliente(), os);
    const i = d.clientes.findIndex((c) => c.id === cliente.id);
    if (i >= 0) d.clientes[i] = cliente; else d.clientes.push(cliente);
    os.clienteId = cliente.id;
    gravar(d);
    return cliente;
  },

  // Uma vez: os orcamentos de antes do cadastro viram clientes (o mais novo vence nos dados)
  async cadastrarClientesAntigos() {
    const d = ler();
    if (d.clientesMontados) return 0;
    let n = 0;
    const ordens = [...d.os].filter((o) => !o.clienteId && String(o.cliente?.nome || '').trim())
      .sort((a, b) => String(a.criadaEm).localeCompare(String(b.criadaEm)));
    for (const os of ordens) {
      const achado = acharClienteDaOS(d.clientes, os);
      const cliente = juntarNoCliente(achado || novoCliente(), os);
      const i = d.clientes.findIndex((c) => c.id === cliente.id);
      if (i >= 0) d.clientes[i] = cliente; else { d.clientes.push(cliente); n++; }
      os.clienteId = cliente.id;
    }
    d.clientesMontados = true;
    gravar(d);
    return n;
  },

  // ---- o que o link do cliente usa ----
  async porToken(token) {
    const d = ler();
    const os = d.os.find((o) => o.token === token);
    return os ? { os, oficina: d.oficina } : null;
  },

  // O cliente abriu o link: entra na trilha (uma vez a cada 10 minutos por aparelho)
  async registrarAbertura(token, aparelho, meio = 'link') {
    const d = ler();
    const os = d.os.find((o) => o.token === token);
    if (!os || os.assinatura) return;
    const agora = Date.now();
    os.historico ??= [];
    const ultima = [...os.historico].reverse().find((e) => e.evento === 'aberto' && e.aparelho === aparelho);
    if (ultima && agora - Date.parse(ultima.quando) < 10 * 60 * 1000) return;
    os.historico.push({ evento: 'aberto', quando: new Date(agora).toISOString(), aparelho, meio, ip: null });
    gravar(d);
  },

  async registrar(id, evento, detalhe = '') {
    const d = ler();
    const os = d.os.find((o) => o.id === id);
    if (!os) return;
    os.historico = [...(os.historico || []), { evento, quando: new Date().toISOString(), detalhe }];
    gravar(d);
    return os;
  },

  async assinar(token, assinatura) {
    const d = ler();
    const os = d.os.find((o) => o.token === token);
    if (!os) throw new Error('Este link não vale mais. Peça um novo à oficina.');
    if (os.assinatura) throw new Error('Este orçamento já foi aprovado.');
    // no modo local a hora e a do aparelho e nao ha IP; no banco online os dois vem do servidor
    os.assinatura = { ...assinatura, ip: null, horaDe: 'aparelho' };
    os.situacao = 'os';
    os.historico = [...(os.historico || []), { evento: 'assinado', quando: assinatura.quando, aparelho: assinatura.aparelho, ip: null }];
    if (assinatura.cpf && !os.cliente.cpf) os.cliente.cpf = assinatura.cpf;
    gravar(d);
    return os;
  },
};
