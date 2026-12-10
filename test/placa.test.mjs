import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import { lerPaginaDaPlaca, escolherVersaoFipe, dadosParaOS, placaValida, limparPlaca, linkPlacaFipe } from '../js/placa.js';
import { montarIndice } from '../js/carros.js';
import { sha256Puro, uuid } from '../js/seguro.js';

const pagina = (nome) => readFileSync(new URL(`./fixtures/${nome}`, import.meta.url), 'utf8');
const indice = montarIndice(JSON.parse(readFileSync(new URL('../data/carros.json', import.meta.url))));

test('placa antiga e Mercosul, com ou sem traco', () => {
  for (const ok of ['GGH-0442', 'ggh0442', ' ABC1D23 ']) assert.ok(placaValida(ok), ok);
  for (const ruim of ['', 'ABC12', 'AB12C34', 'ABC12345', '1234ABC']) assert.ok(!placaValida(ruim), ruim);
  assert.equal(limparPlaca('abc-1d23'), 'ABC1D23');
  assert.equal(linkPlacaFipe('ggh-0442'), 'https://placafipe.com/placa/GGH0442');
  assert.equal(linkPlacaFipe('ggh'), null);
});

test('le a pagina real do Placa FIPE (GGH0442, 10/12/2026)', () => {
  const p = lerPaginaDaPlaca(pagina('placafipe-ggh0442.txt'));
  assert.equal(p.situacao, 'ok');
  assert.equal(p.lido.marca, 'PEUGEOT');
  assert.equal(p.lido.modelo, '2008 GRIFFE AT');
  assert.equal(p.lido.anoModelo, '2017');
  assert.equal(p.lido.cilindrada, '1587 cc');
  assert.equal(p.lido.fipe.length, 11);
});

test('a versao FIPE e a do mesmo modelo: o site poe um 3008 na frente de um 2008', () => {
  const { lido } = lerPaginaDaPlaca(pagina('placafipe-ggh0442.txt'));
  assert.equal(lido.fipe[0], '3008 Griffe 1.6 Turbo 16V 5p Aut.');
  assert.equal(escolherVersaoFipe(lido), '2008 Griffe 1.6 Flex 16V 5p Aut.');
  assert.equal(escolherVersaoFipe({ ...lido, modelo: '2008 GRIFFE MT' }), '2008 Griffe 1.6 Flex 16V 5p Mec.');
  assert.equal(escolherVersaoFipe({ ...lido, modelo: 'KICKS SV' }), '', 'nenhuma da lista serve');
});

test('o que vai para a OS segue o jeito da tabela FIPE do app', () => {
  const { lido } = lerPaginaDaPlaca(pagina('placafipe-ggh0442.txt'));
  assert.deepEqual(dadosParaOS('ggh-0442', lido, indice), {
    placa: 'GGH0442', marca: 'Peugeot', modeloBase: '2008', ano: 2017, versao: '2008 Griffe 1.6 Flex 16V 5p Aut.',
    modeloDoDocumento: '2008 Griffe AT', cor: 'Branca', combustivel: 'Álcool / Gasolina',
    municipio: 'Sao Jose Dos Campos', uf: 'SP',
  });
  assert.equal(dadosParaOS('ABC1234', { marca: 'VW', modelo: 'GOL 1.0' }, indice).marca, 'Volkswagen');
  assert.equal(dadosParaOS('ABC1234', { marca: 'GM', modelo: 'ONIX LT' }, indice).marca, 'Chevrolet');
});

test('placa que o site nao tem e a verificacao da Cloudflare', () => {
  assert.equal(lerPaginaDaPlaca(pagina('placafipe-nao-encontrada.txt')).situacao, 'naoEncontrada');
  assert.equal(lerPaginaDaPlaca('Just a moment...\nVerifying you are human').situacao, 'bloqueado');
  assert.equal(lerPaginaDaPlaca('').situacao, 'carregando');
});

test('SHA-256 sem crypto.subtle (iPhone pelo endereco do PC) e igual ao de verdade', async () => {
  for (const t of ['', 'abc', 'Orçamento nº 12 · R$ 3.538,00', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(1000)]) {
    const puro = Buffer.from(sha256Puro(new TextEncoder().encode(t))).toString('hex');
    assert.equal(puro, createHash('sha256').update(t).digest('hex'), `tamanho ${t.length}`);
  }
});

test('id novo sem crypto.randomUUID', () => {
  const original = webcrypto.randomUUID;
  try {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true });
    const id = uuid();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.notEqual(uuid(), id);
  } finally {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: original, configurable: true });
  }
});
