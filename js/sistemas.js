// Em que parte do carro fica cada peca: motor, suspensao, freios... Puro.
// A ordem das regras importa: a mais especifica vem antes ("disco de embreagem" e cambio, nao freio;
// "amortecedor da tampa" e lataria, nao suspensao; "bomba de oleo" e motor, nao oleo e filtros).
import { normalizar } from './conta.js';
import { sistemaPeloCatalogo } from './catalogo-pecas.js';

export const SISTEMAS = [
  { id: 'motor', nome: 'Motor', curto: 'do motor' },
  { id: 'arrefecimento', nome: 'Arrefecimento', curto: 'do arrefecimento' },
  { id: 'oleo', nome: 'Óleo e filtros', curto: 'de óleo e filtro' },
  { id: 'transmissao', nome: 'Câmbio e embreagem', curto: 'do câmbio' },
  { id: 'suspensao', nome: 'Suspensão', curto: 'da suspensão' },
  { id: 'direcao', nome: 'Direção', curto: 'da direção' },
  { id: 'freios', nome: 'Freios', curto: 'do freio' },
  { id: 'rodas', nome: 'Pneus e alinhamento', curto: 'de pneu e roda' },
  { id: 'eletrica', nome: 'Elétrica', curto: 'da elétrica' },
  { id: 'ar', nome: 'Ar-condicionado', curto: 'do ar' },
  { id: 'escapamento', nome: 'Escapamento', curto: 'do escapamento' },
  { id: 'carroceria', nome: 'Lataria e acabamento', curto: 'de lataria' },
  { id: 'servicos', nome: 'Serviços', curto: 'de serviço' },
  { id: 'outros', nome: 'Outros', curto: '' },
];

export const POR_ID = Object.fromEntries(SISTEMAS.map((s, i) => [s.id, { ...s, ordem: i }]));
export const nomeDoSistema = (id) => POR_ID[id]?.nome || 'Outros';

const REGRAS = [
  ['ar', /ar[ -]?condicionado|compressor|filtro (de |da |do )?cabine|antipolen|evaporador|condensador|carga de gas|recarga|gas do ar|higieniza/],
  ['carroceria', /amortecedor (da |do )?(tampa|porta ?malas|capo|mala)/],
  ['transmissao', /embreagem|cambio|caixa de (marcha|cambio)|semi ?eixo|homocinetica|junta homo|trizeta|coifa|plato|platô|volante (do )?motor|cruzeta|cardan|diferencial|trambulador|engate|seletor|sincroniza|atf/],
  ['freios', /freio|pastilha|\bdisco|\blona|tambor|cilindro (de roda|mestre)|sapata|\babs\b|servo ?freio|hidrovacuo|pinca|flexivel de freio/],
  ['arrefecimento', /bomba d.?agua|radiador|aditivo|arrefecimento|termostat|reservatorio|ventoinha|eletroventilador|mangueira|sensor de temperatura|tampa do (radiador|reservatorio)|intercooler/],
  ['direcao', /direcao|terminal(?! (de |da )?bateria)|axial|cremalheira|barra de direcao|setor de direcao|caixa de direcao|bomba hidraulica/],
  ['motor', /rolamento (pv|do tensor|tensor|da correia|esticador)|bomba de oleo|retentor|junta do cabecote|correia|kit (de )?(correia|distribuicao)|distribuicao|pescador|carter/],
  ['escapamento', /escapamento|escape|silencioso|catalisador|sonda|lambda|abafador|ponteira|coletor de escape/],
  ['eletrica', /bateria|alternador|velocimetro|motor de (arranque|partida)|arranque|lampada|farol|lanterna|pisca|fusivel|\brele\b|chicote|interruptor|chave de seta|buzina|vidro eletrico|maquina de vidro|trava eletrica|modulo|central|painel|eletric|limpador|palheta|regulador de voltagem|sensor|scanner|diagnostico|instalacao/],
  ['oleo', /\boleo\b|filtro|lubrifica|graxa|fluido|5w|10w|15w|20w/],
  ['suspensao', /amortecedor|\bmola|bandeja|pivo|bieleta|bucha|batente|coxim (do |da )?(amortecedor|suspensao)|kit (do |de )?amortecedor|estabiliza|rolamento|cubo|suspensao|braco|agregado|quadro|balanca/],
  ['rodas', /\bpneu|\broda|\baro\b|calota|alinhamento|balanceamento|camber|cambagem|rodizio|valvula de pneu|bico de pneu/],
  ['motor', /motor|correia|tensor|polia|\bvela|bobina|cabo de vela|junta|cabecote|valvula|pistao|\baneis?\b|biela|bronzina|virabrequim|comando|tucho|bomba de combustivel|\bbico|injetor|injecao|borboleta|\btbi\b|coletor|retifica|coxim|tampa de valvula|ignicao|admissao|turbina|turbo|egr|canister|respiro/],
  ['carroceria', /para ?choque|paralama|\bporta\b|capo|tampa traseira|retrovisor|para ?brisa|vidro|macaneta|fechadura|pintura|funilaria|lataria|polimento|\bgrade|friso|emblema|\bbanco|forro|tapete|parachoque|lanterna traseira|spoiler|soleira/],
  ['servicos', /mao de obra|servico|revisao|limpeza|lavagem|guincho|reboque|teste|verificacao|regulagem|descarbonizacao|check/],
];

/** O sistema de uma peca pelo nome. O que a oficina ja escolheu a mao para esse nome vale antes da regra. */
export function sistemaDaPeca(descricao, precos = null) {
  const n = normalizar(descricao).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  const aprendido = precos?.[normalizar(descricao)]?.sistema;
  if (aprendido && POR_ID[aprendido]) return aprendido;
  // primeiro o catalogo de pecas (o nome mais longo vence), depois as regras por palavra
  const doCatalogo = sistemaPeloCatalogo(descricao);
  if (doCatalogo) return doCatalogo;
  for (const [id, re] of REGRAS) if (re.test(n)) return id;
  return 'outros';
}

/** Os itens em grupos, na ordem dos sistemas. Guarda o indice original: nada muda de lugar na lista. */
export function gruposDosItens(itens, precos = null) {
  const grupos = new Map();
  const soltos = [];
  (itens || []).forEach((it, i) => {
    const id = it.sistema || sistemaDaPeca(it.descricao, precos);
    if (!id) { soltos.push(i); return; }
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push(i);
  });
  const lista = [...grupos.entries()]
    .sort((a, b) => (POR_ID[a[0]]?.ordem ?? 99) - (POR_ID[b[0]]?.ordem ?? 99))
    .map(([id, indices]) => ({ id, nome: nomeDoSistema(id), indices }));
  return { grupos: lista, soltos };
}
