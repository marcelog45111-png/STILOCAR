import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sistemaDaPeca, gruposDosItens } from '../js/sistemas.js';
import { lerFala } from '../js/voz/ler-fala.js';
import { aprenderPrecos } from '../js/conta.js';

test('cada peca vai para o sistema certo', () => {
  const casos = {
    'Correia dentada': 'motor', 'Jogo de velas': 'motor', 'Kit correia do alternador': 'motor', 'Bobina de ignição': 'motor',
    'Bico injetor': 'motor', 'Coxim do motor': 'motor', 'Junta do cabeçote': 'motor', 'Bomba de óleo': 'motor',
    'Bomba d\'água': 'arrefecimento', 'Válvula termostática': 'arrefecimento', 'Aditivo radiador': 'arrefecimento',
    'Óleo 5W30': 'oleo', 'Filtro de óleo': 'oleo', 'Filtro de ar': 'oleo', 'Filtro de combustível': 'oleo',
    'Filtro de cabine': 'ar', 'Carga de gás do ar-condicionado': 'ar',
    'Kit embreagem': 'transmissao', 'Disco de embreagem': 'transmissao', 'Óleo do câmbio': 'transmissao', 'Junta homocinética': 'transmissao',
    'Amortecedor dianteiro': 'suspensao', 'Bieleta': 'suspensao', 'Pivô da bandeja': 'suspensao', 'Rolamento de roda': 'suspensao',
    'Terminal de direção': 'direcao', 'Barra axial': 'direcao',
    'Pastilha de freio': 'freios', 'Disco de freio': 'freios', 'Fluido de freio': 'freios', 'Sensor ABS': 'freios',
    'Pneu 175/70 aro 14': 'rodas', 'Alinhamento e balanceamento': 'rodas',
    'Bateria 60Ah': 'eletrica', 'Lâmpada do farol': 'eletrica', 'Motor de arranque': 'eletrica', 'Palheta': 'eletrica',
    'Silencioso traseiro': 'escapamento', 'Sonda lambda': 'escapamento',
    'Amortecedor da tampa traseira': 'carroceria', 'Retrovisor': 'carroceria',
    'Revisão': 'servicos', 'Xyz qualquer': 'outros',
  };
  for (const [peca, sistema] of Object.entries(casos)) assert.equal(sistemaDaPeca(peca), sistema, peca);
  assert.equal(sistemaDaPeca(''), null);
});

test('a escolha a mao da oficina vale da proxima vez', () => {
  const precos = aprenderPrecos({}, [{ descricao: 'Xyz qualquer', qtd: 1, valor: 50, sistema: 'eletrica', sistemaFixo: true }]);
  assert.equal(precos['xyz qualquer'].sistema, 'eletrica');
  assert.equal(sistemaDaPeca('Xyz qualquer', precos), 'eletrica');
  // aprender de novo sem escolha a mao nao apaga o que ela escolheu
  const depois = aprenderPrecos(precos, [{ descricao: 'Xyz qualquer', qtd: 1, valor: 60 }]);
  assert.equal(depois['xyz qualquer'].sistema, 'eletrica');
});

test('grupos na ordem dos sistemas sem mudar a lista', () => {
  const itens = [{ descricao: 'Pastilha de freio' }, { descricao: 'Correia dentada' }, { descricao: '' }, { descricao: 'Disco de freio' }];
  const { grupos, soltos } = gruposDosItens(itens);
  assert.deepEqual(grupos.map((g) => [g.id, g.indices]), [['motor', [1]], ['freios', [0, 3]]]);
  assert.deepEqual(soltos, [2]);
});

const curto = (r) => r.itens.map((i) => [i.descricao, i.qtd, i.valor, i.sistema]);

test('fala com virgulas: peca, quantidade, preco e mao de obra', () => {
  const r = lerFala('correia dentada 320, jogo de velas 4 por 45, amortecedor dianteiro 2 unidades 380 cada, mão de obra 900');
  assert.deepEqual(curto(r), [
    ['Correia dentada', 1, 320, 'motor'],
    ['Jogo de velas', 4, 180, 'motor'],
    ['Amortecedor dianteiro', 2, 760, 'suspensao'],
  ]);
  assert.equal(r.maoDeObra, 900);
  assert.equal(r.itens[1].unitario, 45);
});

test('fala corrida, sem virgula (como o microfone entrega)', () => {
  const r = lerFala('troca a correia dentada 320 reais jogo de velas 4 por R$ 45 pastilha de freio 180 e disco de freio 250 mão de obra 600 desconto 50');
  assert.deepEqual(curto(r), [
    ['Correia dentada', 1, 320, 'motor'],
    ['Jogo de velas', 4, 180, 'motor'],
    ['Pastilha de freio', 1, 180, 'freios'],
    ['Disco de freio', 1, 250, 'freios'],
  ]);
  assert.equal(r.maoDeObra, 600);
  assert.equal(r.desconto, 50);
});

test('numero falado por extenso, quantidade na frente e centavos', () => {
  const r = lerFala('duas pastilhas de freio trezentos e vinte, 4 litros de óleo 5w30 42,90 cada, um pneu aro 14 R$ 1.200,00');
  assert.deepEqual(curto(r), [
    ['Pastilhas de freio', 2, 320, 'freios'],
    ['Óleo 5W30', 4, 171.6, 'oleo'],
    ['Pneu aro 14', 1, 1200, 'rodas'],
  ]);
});

test('sem preco falado usa o preco que a oficina ja cobrou', () => {
  const precos = aprenderPrecos({}, [{ descricao: 'Correia dentada', qtd: 1, valor: 310 }]);
  const r = lerFala('correia dentada, filtro de óleo', precos);
  assert.deepEqual(curto(r), [['Correia dentada', 1, 310, 'motor'], ['Filtro de óleo', 1, 0, 'oleo']]);
  assert.equal(r.itens[0].semPreco, false);
  assert.equal(r.itens[1].semPreco, true);
});

test('outros jeitos de falar', () => {
  assert.deepEqual(curto(lerFala('2x amortecedor traseiro 380 cada')), [['Amortecedor traseiro', 2, 760, 'suspensao']]);
  assert.deepEqual(curto(lerFala('filtro de ar 35 filtro de óleo 28 próximo óleo do câmbio 2 litros 60 cada')), [
    ['Filtro de ar', 1, 35, 'oleo'], ['Filtro de óleo', 1, 28, 'oleo'], ['Óleo do câmbio', 2, 120, 'transmissao'],
  ]);
  const r = lerFala('mão de obra 900 e alinhamento 80');
  assert.equal(r.maoDeObra, 900);
  assert.deepEqual(curto(r), [['Alinhamento', 1, 80, 'rodas']]);
  assert.deepEqual(curto(lerFala('kit embreagem')), [['Kit embreagem', 1, 0, 'transmissao']]);
  assert.deepEqual(lerFala('').itens, []);
});

test('pedacos da escuta: comum, repetidos e acumulados', async () => {
  const { juntarPedacos } = await import('../js/voz/escuta.js');
  // Chrome do computador: cada frase vem uma vez
  assert.equal(juntarPedacos(['correia dentada 320', ' jogo de velas 4 por 45']), 'correia dentada 320 jogo de velas 4 por 45');
  // Android/iPhone: cada pedaco traz o anterior
  assert.equal(juntarPedacos(['correia', 'correia dentada', 'correia dentada 320', 'correia dentada 320 jogo de velas']), 'correia dentada 320 jogo de velas');
  // acumulado depois de duas frases separadas
  assert.equal(juntarPedacos(['correia dentada 320', 'jogo de velas', 'correia dentada 320 jogo de velas 4 por 45']), 'correia dentada 320 jogo de velas 4 por 45');
  // repetido igual e vazio
  assert.equal(juntarPedacos(['Pastilha de freio 180', 'pastilha de freio 180', '', 'mão de obra 600']), 'Pastilha de freio 180 mão de obra 600');
  // palavra que so comeca igual nao e repeticao
  assert.equal(juntarPedacos(['óleo', 'óleo do câmbio 60']), 'óleo do câmbio 60');
  assert.equal(juntarPedacos(['filtro de ar 35', 'filtro de óleo 28']), 'filtro de ar 35 filtro de óleo 28');
});

test('lista corrida sem preco e sem pausa, como o mecanico fala', () => {
  const r = lerFala('filtro de ar um jogo de vela limpeza no corpo de injeção óleo de motor filtro de óleo correia dentada rolamento PV aditivo bandejas e');
  assert.deepEqual(r.itens.map((i) => [i.descricao, i.qtd, i.sistema]), [
    ['Filtro de ar', 1, 'oleo'],
    ['Jogo de vela', 1, 'motor'],
    ['Limpeza no corpo de injeção', 1, 'motor'],
    ['Óleo de motor', 1, 'oleo'],
    ['Filtro de óleo', 1, 'oleo'],
    ['Correia dentada', 1, 'motor'],
    ['Rolamento PV', 1, 'motor'],
    ['Aditivo', 1, 'arrefecimento'],
    ['Bandejas', 1, 'suspensao'],
  ]);
  assert.ok(r.itens.every((i) => i.semPreco));
  // e misturado com preco
  const m = lerFala('kit embreagem 850 dois amortecedor dianteiro 380 cada disco de freio pastilha 180 bomba de óleo');
  assert.deepEqual(m.itens.map((i) => [i.descricao, i.qtd, i.valor]), [
    ['Kit embreagem', 1, 850], ['Amortecedor dianteiro', 2, 760], ['Disco de freio', 1, 0], ['Pastilha', 1, 180], ['Bomba de óleo', 1, 0],
  ]);
});

test('catalogo: falas longas de oficina separadas e no grupo certo', async () => {
  const { TAMANHO_DO_CATALOGO, sistemaPeloCatalogo } = await import('../js/catalogo-pecas.js');
  assert.ok(TAMANHO_DO_CATALOGO > 700);
  const casos = {
    'kit embreagem atuador da embreagem óleo do câmbio coxim do câmbio homocinética coifa':
      [['Kit embreagem', 'transmissao'], ['Atuador da embreagem', 'transmissao'], ['Óleo do câmbio', 'transmissao'], ['Coxim do câmbio', 'transmissao'], ['Homocinética', 'transmissao'], ['Coifa', 'transmissao']],
    'bomba d água válvula termostática mangueira superior reservatório de expansão':
      [['Bomba d água', 'arrefecimento'], ['Válvula termostática', 'arrefecimento'], ['Mangueira superior', 'arrefecimento'], ['Reservatório de expansão', 'arrefecimento']],
    'amortecedor dianteiro bieleta pivô bucha da bandeja terminal de direção barra axial rolamento de roda':
      [['Amortecedor dianteiro', 'suspensao'], ['Bieleta', 'suspensao'], ['Pivô', 'suspensao'], ['Bucha da bandeja', 'suspensao'], ['Terminal de direção', 'direcao'], ['Barra axial', 'direcao'], ['Rolamento de roda', 'suspensao']],
    'troca de óleo e filtro bico injetor tbi':
      [['Troca de óleo e filtro', 'oleo'], ['Bico injetor', 'motor'], ['TBI', 'motor']],
  };
  for (const [fala, esperado] of Object.entries(casos)) assert.deepEqual(lerFala(fala).itens.map((i) => [i.descricao, i.sistema]), esperado, fala);
  // o nome mais longo vence
  assert.equal(sistemaPeloCatalogo('Amortecedor da tampa traseira'), 'carroceria');
  assert.equal(sistemaPeloCatalogo('Rolamento PV'), 'motor');
  assert.equal(sistemaPeloCatalogo('Terminal da bateria'), 'eletrica');
  assert.equal(sistemaPeloCatalogo('Faróis'), 'eletrica');
});

test('peca que o cliente traz, falada de varios jeitos, entra sem preco e sem garantia', () => {
  const precos = aprenderPrecos({}, [{ descricao: 'Pastilha de freio', qtd: 1, valor: 180 }]);
  const r = lerFala('disco de freio 300, pastilha de freio do cliente, mao de obra 250', precos);
  assert.equal(r.itens.length, 2);
  assert.equal(r.itens[0].doCliente, undefined);
  assert.equal(r.itens[1].descricao, 'Pastilha de freio');
  assert.equal(r.itens[1].doCliente, true);
  assert.equal(r.itens[1].valor, 0); // o preco aprendido nao entra: o cliente ja comprou
  assert.equal(r.itens[1].semPreco, false);
  assert.equal(r.maoDeObra, 250);

  const r2 = lerFala('o cliente traz a correia dentada, tensor 150');
  assert.deepEqual(r2.itens.map((i) => [i.descricao, !!i.doCliente, i.valor]), [['Correia dentada', true, 0], ['Tensor', false, 150]]);

  const r3 = lerFala('amortecedor que o cliente trouxe 2 unidades');
  assert.deepEqual(r3.itens.map((i) => [i.descricao, i.qtd, !!i.doCliente]), [['Amortecedor', 2, true]]);
});

test('fala de verdade: ouvido errado, outro lado, numeros seguidos, correcao e medidas', () => {
  const casos = {
    // o celular ouviu errado
    'violeta dianteira pivot homo cinética cochim do motor': [['Bieleta dianteira', 1, 0], ['Pivô', 1, 0], ['Homocinética', 1, 0], ['Coxim do motor', 1, 0]],
    'pastilha de frio 180 embriagem 850': [['Pastilha de freio', 1, 180], ['Embreagem', 1, 850]],
    // a mesma peca do outro lado
    'amortecedor dianteiro 380 traseiro 350': [['Amortecedor dianteiro', 1, 380], ['Amortecedor traseiro', 1, 350]],
    'dois amortecedores dianteiros e dois traseiros': [['Amortecedores dianteiros', 2, 0], ['Amortecedores traseiros', 2, 0]],
    // numeros
    'vela quatro quarenta e cinco cada': [['Vela', 4, 180]],
    'filtro de óleo quarenta e cinco e noventa': [['Filtro de óleo', 1, 45.9]],
    'correia dentada 320 reais e 50 centavos': [['Correia dentada', 1, 320.5]],
    '320 da correia dentada e 180 da pastilha': [['Correia dentada', 1, 320], ['Pastilha', 1, 180]],
    // correcao
    'jogo de vela 180, não, 190': [['Jogo de vela', 1, 190]],
    'correia dentada 320, apaga a última, pastilha 90': [['Pastilha', 1, 90]],
    'correia dentada 320 pastilha 90 tensor 50 apaga a pastilha': [['Correia dentada', 1, 320], ['Tensor', 1, 50]],
    // medidas
    'óleo cinco w trinta quatro litros 45 cada': [['Óleo 5W30', 4, 180]],
    'pneu 175 70 14 quatro 380 cada': [['Pneu 175/70 R14', 4, 1520]],
    'bateria 60 amperes 450': [['Bateria 60 amperes', 1, 450]],
  };
  for (const [fala, esperado] of Object.entries(casos)) assert.deepEqual(lerFala(fala).itens.map((i) => [i.descricao, i.qtd, i.valor]), esperado, fala);
});

test('peca fora do catalogo se separa pela pausa e, depois de usada, pelo nome', async () => {
  const { juntarPedacos, melhorPalpite } = await import('../js/voz/escuta.js');
  assert.equal(juntarPedacos(['rebimboca', 'grampo do forro', 'amortecedor', 'dianteiro', '380']), 'rebimboca, grampo do forro, amortecedor dianteiro 380');
  assert.equal(juntarPedacos(['sensor', 'map']), 'sensor map');
  assert.equal(melhorPalpite(['disco de frio', 'disco de freio']), 'disco de freio');
  const precos = aprenderPrecos({}, [{ descricao: 'Rebimboca', qtd: 1, valor: 50 }]);
  assert.deepEqual(curto(lerFala('correia dentada rebimboca tensor', precos)).map((i) => [i[0], i[2]]), [['Correia dentada', 0], ['Rebimboca', 50], ['Tensor', 0]]);
});
