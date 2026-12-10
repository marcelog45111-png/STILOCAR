import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sistemaDaPeca, gruposDosItens } from '../js/sistemas.js';
import { lerFala } from '../js/fala.js';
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
    ['Óleo 5w30', 4, 171.6, 'oleo'],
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
