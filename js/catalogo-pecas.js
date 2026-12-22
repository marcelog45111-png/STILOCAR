// Catalogo de pecas e servicos de oficina, por parte do carro. Puro.
// Serve para duas coisas: separar a fala corrida do mecanico em pecas ("filtro de ar um jogo de vela limpeza no
// corpo de injecao...") e dizer em que grupo cada peca fica. Vale o nome MAIS LONGO que casar: "oleo do cambio"
// e cambio, nao oleo; "amortecedor da tampa" e lataria, nao suspensao; "rolamento pv" e motor, nao suspensao.
// Para comparar: sem acento, singular e "de/do/da/no/na/d'" contam como a mesma ligacao. Acrescente a vontade.
import { normalizar } from './conta.js';

const P = (s) => s.split('|').map((x) => x.trim()).filter(Boolean);

export const CATALOGO = {
  motor: P(`
    correia dentada|kit correia dentada|kit da correia dentada|kit distribuicao|kit de distribuicao|correia de distribuicao|
    corrente de comando|corrente do comando|kit corrente de comando|kit da corrente|tensor da corrente|guia da corrente|
    correia poly v|correia poli v|correia pv|correia do alternador|correia auxiliar|correia de acessorios|correia do motor|
    correia da direcao|correia da direcao hidraulica|correia da bomba|kit correia auxiliar|
    tensor|tensor da correia|tensor da correia dentada|tensor automatico|esticador|esticador da correia|polia tensora|
    polia do tensor|polia lisa|polia|polia do virabrequim|polia do alternador|polia do comando|engrenagem do comando|
    rolamento pv|rolamento do tensor|rolamento tensor|rolamento da correia|rolamento do esticador|
    vela|vela de ignicao|jogo de vela|jogo de velas de ignicao|velas de ignicao|cabo de vela|jogo de cabo de vela|
    jogo de cabos|bobina|bobina de ignicao|modulo de ignicao|distribuidor|tampa do distribuidor|rotor do distribuidor|
    vela aquecedora|velas aquecedoras|
    bico injetor|jogo de bico|jogo de bicos injetores|limpeza de bico|limpeza dos bicos|limpeza de bico injetor|
    limpeza e teste de bico|teste de bico|limpeza no corpo de injecao|limpeza do corpo de injecao|limpeza do tbi|limpeza de tbi|
    limpeza da borboleta|limpeza do corpo de borboleta|limpeza da valvula iac|corpo de borboleta|corpo de injecao|tbi|borboleta|
    atuador de marcha lenta|motor de passo|valvula iac|marcha lenta|
    sensor de rotacao|sensor de fase|sensor map|sensor de pressao do coletor|sensor de posicao da borboleta|sensor tps|
    sensor de detonacao|sensor de temperatura do ar|sensor de massa de ar|sensor maf|sensor do pedal|pedal do acelerador|
    cabo do acelerador|bomba de combustivel|refil da bomba|refil da bomba de combustivel|bomba de gasolina|boia do tanque|
    regulador de pressao|flauta|galeria de combustivel|tanque de combustivel|mangueira de combustivel|bomba injetora|
    bico diesel|injecao eletronica|modulo de injecao|central de injecao|ecu|chicote da injecao|reprogramacao|remap|
    junta do cabecote|junta da tampa de valvula|junta da tampa do cabecote|tampa de valvula|tampa do cabecote|
    junta do carter|junta do coletor|junta do coletor de admissao|jogo de junta|jogo de juntas|juntas do motor|junta|
    retentor|retentor do virabrequim|retentor do comando|retentor de valvula|kit retentor|retentores|
    cabecote|retifica do cabecote|plaina do cabecote|retifica do motor|retifica|motor parcial|motor completo|troca de motor|
    valvula de admissao|valvula de escape|valvula do motor|tucho|tucho hidraulico|balancim|eixo comando|comando de valvula|
    pistao|anel|jogo de anel|anel de segmento|biela|bronzina|bronzina de mancal|bronzina de biela|virabrequim|bloco do motor|
    carter|bomba de oleo|pescador|pescador da bomba de oleo|bujao do carter motor|
    coxim do motor|coxim superior do motor|coxim inferior do motor|calco do motor|suporte do motor|coxim|
    coletor de admissao|mangueira de ar|mangueira do respiro|respiro|respiro do motor|valvula pcv|valvula egr|egr|
    canister|valvula do canister|turbina|turbo|turbo compressor|wastegate|mangueira do turbo|mangueira do intercooler|
    intercooler|vareta de oleo|tampa de oleo|tampa do oleo|vazamento de oleo`),

  arrefecimento: P(`
    bomba d agua|bomba dagua|bomba de agua|kit bomba d agua|radiador|radiador de agua|colmeia do radiador|
    reservatorio de agua|reservatorio de expansao|reservatorio do radiador|reservatorio|tampa do reservatorio|
    tampa do radiador|valvula termostatica|termostato|carcaca da valvula termostatica|carcaca da termostatica|
    mangueira do radiador|mangueira superior|mangueira inferior|mangueira do reservatorio|mangueira de agua|
    mangueira do arrefecimento|mangueira da bomba d agua|mangueira|ventoinha|eletroventilador|motor da ventoinha|
    helice da ventoinha|defletor|rele da ventoinha|sensor de temperatura|sensor de temperatura da agua|interruptor termico|
    cebolao|aditivo|aditivo de radiador|aditivo do radiador|fluido de arrefecimento|liquido de arrefecimento|agua desmineralizada|
    limpeza do radiador|limpeza do arrefecimento|limpeza do sistema de arrefecimento|flush do radiador|radiador de oleo|
    trocador de calor|cano d agua|flange d agua|tubo d agua|flange|superaquecimento`),

  oleo: P(`
    oleo|oleo de motor|oleo sintetico|oleo semissintetico|oleo mineral|oleo 0w20|oleo 5w20|oleo 5w30|oleo 5w40|oleo 10w30|
    oleo 10w40|oleo 15w40|oleo 20w50|troca de oleo|troca de oleo e filtro|
    filtro de oleo|filtro de ar|filtro de ar do motor|filtro de combustivel|filtro de gasolina|filtro de etanol|
    filtro de diesel|filtro separador de agua|filtro separador|kit de filtro|jogo de filtro|filtro|
    arruela do carter|arruela do bujao|bujao do carter|bujao|graxa|lubrificacao|engraxar|aditivo de combustivel|limpa bico`),

  ar: P(`
    ar condicionado|filtro de cabine|filtro do ar condicionado|filtro antipolen|filtro de ar condicionado|compressor|
    compressor do ar|compressor do ar condicionado|embreagem do compressor|polia do compressor|condensador|evaporador|
    valvula de expansao|filtro secador|pressostato|carga de gas|recarga de gas|gas do ar|carga do ar|carga de gas do ar|
    higienizacao do ar|higienizacao do ar condicionado|higienizacao|limpeza do ar condicionado|
    mangueira do ar condicionado|correia do ar|correia do compressor|ventilador interno|motor do ventilador|
    resistencia do ventilador|caixa evaporadora|vazamento do ar|teste de vazamento`),

  transmissao: P(`
    embreagem|kit embreagem|kit de embreagem|kit da embreagem|disco de embreagem|plato|plato de embreagem|
    rolamento de embreagem|rolamento da embreagem|rolamento de encosto|atuador de embreagem|atuador da embreagem|
    cilindro de embreagem|cilindro mestre de embreagem|cilindro auxiliar|cilindro auxiliar de embreagem|cabo de embreagem|
    garfo de embreagem|regulagem da embreagem|volante do motor|volante bimassa|retifica do volante|
    oleo do cambio|oleo de cambio|oleo da caixa|oleo atf|fluido atf|oleo do cambio automatico|cambio|caixa de cambio|
    caixa de marcha|revisao do cambio|cambio automatico|reparo do cambio|trambulador|cabo do cambio|cabo de selecao|
    cabo de engate|alavanca de cambio|alavanca do cambio|coxim do cambio|retentor do cambio|retentor da caixa|
    homocinetica|junta homocinetica|homocinetica fixa|homocinetica deslizante|trizeta|coifa|coifa da homocinetica|
    kit coifa|kit da homocinetica|semieixo|semi eixo|eixo cardan|cardan|cruzeta|cruzeta do cardan|diferencial|
    oleo do diferencial|sincronizado|rolamento do cambio|engrenagem do cambio|sensor de re|interruptor de re`),

  suspensao: P(`
    amortecedor|amortecedor dianteiro|amortecedor traseiro|kit amortecedor|kit do amortecedor|kit de amortecedor|
    coxim do amortecedor|batente|batente do amortecedor|coifa do amortecedor|guarda po do amortecedor|
    rolamento do amortecedor|mola|mola dianteira|mola traseira|mola helicoidal|bandeja|bandeja dianteira|balanca|
    braco oscilante|braco da suspensao|braco tensor|bucha da bandeja|bucha|pivo|pivo da bandeja|pivo de suspensao|
    bieleta|bieleta dianteira|bieleta traseira|barra estabilizadora|bucha da barra estabilizadora|bucha da barra|
    borrachinha da barra|rolamento de roda|rolamento da roda|rolamento do cubo|cubo de roda|cubo da roda|cubo|
    eixo traseiro|bucha do eixo traseiro|bucha do eixo|agregado|quadro do agregado|bucha do agregado|manga de eixo|
    ponta de eixo|feixe de mola|suspensao|suspensao dianteira|suspensao traseira|revisao da suspensao|kit suspensao`),

  direcao: P(`
    terminal de direcao|terminal da direcao|terminal axial|terminal|barra axial|axial|caixa de direcao|caixa da direcao|setor de direcao|
    cremalheira|bomba de direcao|bomba da direcao|bomba de direcao hidraulica|bomba da direcao hidraulica|
    oleo da direcao|oleo da direcao hidraulica|fluido de direcao|fluido da direcao|reservatorio da direcao|
    mangueira da direcao|mangueira de pressao da direcao|coluna de direcao|direcao eletrica|motor da direcao eletrica|
    coifa da caixa de direcao|coifa da direcao|cruzeta da direcao|junta da direcao|reparo da caixa de direcao|direcao hidraulica`),

  freios: P(`
    freio|pastilha|pastilha de freio|pastilha dianteira|pastilha traseira|jogo de pastilha|jogo de pastilha de freio|
    disco de freio|disco dianteiro|disco traseiro|disco de freio dianteiro|disco de freio traseiro|par de disco|
    retifica de disco|retifica do disco|lona|lona de freio|sapata|sapata de freio|tambor|tambor de freio|retifica de tambor|
    retifica do tambor|cilindro de roda|cilindro mestre|cilindro mestre de freio|burrinho|burrinho de freio|hidrovacuo|
    servo freio|fluido de freio|oleo de freio|troca de fluido de freio|sangria|sangria do freio|flexivel de freio|
    flexivel do freio|mangueira de freio|tubo de freio|cabo do freio de mao|freio de mao|regulagem do freio de mao|
    regulagem do freio|pinca|pinca de freio|reparo da pinca|kit reparo da pinca|sensor abs|sensor de abs|modulo abs|abs|
    sensor de desgaste|sensor de desgaste da pastilha|valvula equalizadora|kit de freio|kit freio|revisao do freio|
    revisao dos freios|mola de freio|kit de mola de freio`),

  rodas: P(`
    pneu|pneu dianteiro|pneu traseiro|pneu novo|pneu remold|estepe|calota|valvula de pneu|bico de pneu|alinhamento|
    balanceamento|geometria|cambagem|camber|rodizio|rodizio de pneu|conserto de pneu|remendo|reparo de pneu|
    montagem de pneu|desmontagem de pneu|parafuso de roda|porca de roda|sensor de pressao do pneu|desempeno de roda|
    roda de liga|jogo de roda|calibragem`),

  eletrica: P(`
    bateria|alternador|regulador de voltagem|retifica do alternador|reparo do alternador|motor de arranque|
    motor de partida|reparo do motor de arranque|arranque|automatico de partida|automatico do arranque|bendix|
    escova do alternador|lampada|lampada do farol|lampada de freio|lampada de re|lampada da lanterna|farol|farol de milha|
    regulagem de farol|polimento de farol|lanterna|lanterna traseira|lanterna dianteira|pisca|pisca alerta|luz de placa|
    fusivel|rele|caixa de fusivel|chicote|chicote eletrico|reparo de chicote|interruptor|chave de seta|chave de luz|
    chave de ignicao|comutador de ignicao|miolo de ignicao|cilindro de ignicao|buzina|vidro eletrico|maquina de vidro|
    motor do vidro|maquina do vidro|trava eletrica|motor da trava|atuador da trava|modulo de conforto|modulo|painel|
    velocimetro|sensor de velocidade|sensor de estacionamento|camera de re|limpador|limpador de para brisa|
    motor do limpador|palheta|jogo de palheta|esguicho|bomba do esguicho|radio|central multimidia|alto falante|antena|
    sensor de nivel|sensor de combustivel|sensor de pressao de oleo|interruptor de oleo|bulbo de oleo|
    interruptor de freio|interruptor do pedal de freio|luz de freio|cabo de bateria|terminal de bateria|terminal da bateria|
    aterramento|scanner|diagnostico|diagnostico eletronico|passar scanner|revisao eletrica|instalacao|instalacao eletrica|
    alarme|tomada 12v|carga da bateria|teste de bateria`),

  escapamento: P(`
    escapamento|escape|silencioso|silencioso traseiro|silencioso intermediario|silencioso dianteiro|abafador|catalisador|
    sonda lambda|sonda|sensor de oxigenio|coletor de escape|coletor de escapamento|junta do coletor de escape|
    junta do escapamento|junta do escape|tubo do escapamento|cano de escape|cano do escapamento|ponteira|
    abracadeira do escapamento|coxim do escapamento|borracha do escapamento|suporte do escapamento|flexivel do escapamento|
    flexivel do escape|solda no escapamento|dpf|arla`),

  carroceria: P(`
    para choque|parachoque|para choque dianteiro|para choque traseiro|paralama|capo|porta|tampa traseira|porta malas|
    tampa do porta malas|amortecedor da tampa|amortecedor da tampa traseira|amortecedor do capo|amortecedor do porta malas|
    retrovisor|espelho do retrovisor|capa do retrovisor|para brisa|vidro|vidro traseiro|vidro da porta|macaneta|
    fechadura|fechadura da porta|cilindro da fechadura|grade|grade dianteira|friso|emblema|banco|forro|forro de porta|
    forro do teto|tapete|jogo de tapete|borracha da porta|guarnicao|spoiler|soleira|pintura|funilaria|polimento|
    martelinho de ouro|chapeacao|lataria|cinto de seguranca|parabarro|para barro|protetor de carter|saia|moldura`),

  servicos: P(`
    revisao|revisao completa|revisao geral|revisao preventiva|servico|lavagem|lavagem do motor|lavagem completa|
    higienizacao interna|guincho|reboque|frete|teste|teste de rodagem|check up|checkup|verificacao|inspecao|vistoria|
    regulagem|descarbonizacao|limpeza|servico de torno|torno|solda|desmontagem|montagem|mao de obra`),
};

// sem acento, singular, ligacoes iguais
const LIGA = new Set(['de', 'do', 'da', 'dos', 'das', 'd', 'no', 'na', 'nos', 'nas', 'em', 'p', 'pra', 'para']);
export function radical(tok) {
  let t = tok;
  if (LIGA.has(t)) return 'de';
  if (t.length <= 3) return t;
  if (/oes$|aes$/.test(t)) return t.slice(0, -3) + 'ao';
  if (/ois$/.test(t)) return t.slice(0, -2) + 'l';
  if (/ais$/.test(t)) return t.slice(0, -2) + 'l';
  if (/eis$/.test(t)) return t.slice(0, -3) + 'el';
  if (/ns$/.test(t)) return t.slice(0, -2) + 'm';
  if (/(r|z|s)es$/.test(t)) return t.slice(0, -2);
  if (/[aeiou]s$/.test(t)) return t.slice(0, -1);
  return t;
}
export const palavras = (texto) => normalizar(texto).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

// indice: primeira palavra -> pecas que comecam nela (as de nome mais longo primeiro)
export function montarIndice(pecas) {
  const indice = new Map();
  for (const { nome, ...dados } of pecas) {
    const toks = palavras(nome).map(radical);
    if (!toks.length) continue;
    if (!indice.has(toks[0])) indice.set(toks[0], []);
    indice.get(toks[0]).push({ toks, tamanho: toks.length, ...dados });
  }
  for (const lista of indice.values()) lista.sort((a, b) => b.tamanho - a.tamanho);
  return indice;
}

const INDICE = montarIndice(Object.entries(CATALOGO).flatMap(([sistema, nomes]) => nomes.map((nome) => ({ nome, sistema }))));

/** Todas as palavras que aparecem em nomes de pecas, no radical. */
export const VOCABULARIO = new Set(Object.values(CATALOGO).flat().flatMap((nome) => palavras(nome).map(radical)));

/** A peca (a de nome mais longo) que comeca na palavra i. rads = palavras no radical. { tamanho, sistema } ou null. */
export function casarEm(rads, i, indice = INDICE) {
  return indice.get(rads[i])?.find((peca) => peca.toks.every((tok, k) => rads[i + k] === tok)) || null;
}

/** O grupo de uma peca pelo catalogo: o nome mais longo que aparece na descricao (o mais cedo, no empate). */
export function sistemaPeloCatalogo(descricao) {
  const rads = palavras(descricao).map(radical);
  let melhor = null;
  for (let i = 0; i < rads.length; i++) {
    const m = casarEm(rads, i);
    if (m && (!melhor || m.tamanho > melhor.tamanho)) melhor = m;
  }
  return melhor?.sistema || null;
}

export const TAMANHO_DO_CATALOGO = Object.values(CATALOGO).reduce((n, l) => n + l.length, 0);
