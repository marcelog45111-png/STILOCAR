import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { baseDoModelo, restoDaVersao, montarIndice, buscar, acharMarca, acharModelo, anosDaMarca, nomeDoCarro } from '../js/carros.js';
import { formatarCpf, cpfValido, acharClienteDaOS, juntarNoCliente, buscarClientes, clientePorPlaca, novoCliente } from '../js/clientes.js';

const dados = JSON.parse(readFileSync(new URL('../data/carros.json', import.meta.url)));
const indice = montarIndice(dados);

test('nome do modelo sai da versao da FIPE', () => {
  assert.equal(baseDoModelo('2008 Allure 1.6 Flex 16V 5p Aut.'), '2008');
  assert.equal(baseDoModelo('SANDERO Stepway 1.6 Flex'), 'Sandero');
  assert.equal(baseDoModelo('Grand Siena ATTRACT 1.4 Flex'), 'Grand Siena');
  assert.equal(baseDoModelo('S10 Pick-Up LT 2.8 TDI'), 'S10');
  assert.equal(restoDaVersao('2008 Allure 1.6 Flex 16V 5p Aut.', '2008'), 'Allure 1.6 Flex 16V 5p Aut.');
});

test('indice tem as marcas da oficina com nomes limpos e modelos agrupados', () => {
  const peugeot = acharMarca(indice, 'peugeot');
  assert.ok(peugeot);
  const m2008 = acharModelo(peugeot, '2008');
  assert.ok(m2008.versoes.length > 5);
  assert.ok(acharMarca(indice, 'Chevrolet'), 'GM - Chevrolet vira Chevrolet');
  assert.ok(acharMarca(indice, 'Volkswagen'));
  const sandero = acharModelo(acharMarca(indice, 'Renault'), 'Sandero');
  assert.ok(sandero, 'SANDERO e Sandero viram um modelo so');
  assert.ok(indice.marcas.length > 100);
});

test('busca acha modelo de qualquer marca e a marca pelo comeco', () => {
  const onix = buscar(indice, 'onix');
  assert.equal(onix[0].tipo, 'modelo');
  assert.equal(onix[0].marca.nome, 'Chevrolet');
  const p = buscar(indice, 'peugeot 2008');
  assert.ok(p.some((r) => r.tipo === 'modelo' && r.modelo.nome === '2008'));
  assert.equal(buscar(indice, 'renau')[0].tipo, 'marca');
  assert.deepEqual(buscar(indice, ''), []);
});

test('anos da marca vem do mais novo para o mais velho e param no ano que vem', () => {
  const anos = anosDaMarca(acharMarca(indice, 'Peugeot'), new Date(2026, 11, 9));
  assert.equal(anos[0], 2027);
  assert.ok(anos.at(-1) <= 1995);
  assert.equal(nomeDoCarro({ marca: 'Peugeot', modeloBase: '2008', versao: '2008 Allure 1.6' }), 'Peugeot 2008 Allure 1.6');
  assert.equal(nomeDoCarro({ marca: 'Peugeot', modeloBase: '2008' }), 'Peugeot 2008');
  assert.equal(nomeDoCarro({ modelo: 'Carro à mão' }), 'Carro à mão');
});

test('CPF formata e confere os digitos', () => {
  assert.equal(formatarCpf('52998224725'), '529.982.247-25');
  assert.ok(cpfValido('529.982.247-25'));
  assert.ok(!cpfValido('529.982.247-24'));
  assert.ok(!cpfValido('111.111.111-11'));
  assert.ok(!cpfValido('123'));
});

test('cadastro do cliente se monta da OS sem perder o que ja tinha', () => {
  const c = novoCliente();
  const os1 = { cliente: { nome: 'João Silva', telefone: '(12) 99195-7528', cpf: '' }, veiculo: { marca: 'Peugeot', modelo: 'Peugeot 2008', placa: 'GGH-0442', km: '84.571', ano: 2021 } };
  const c1 = juntarNoCliente(c, os1);
  assert.equal(c1.carros.length, 1);
  const os2 = { cliente: { nome: 'João Silva', telefone: '', cpf: '529.982.247-25' }, veiculo: { modelo: 'Peugeot 2008', placa: 'ggh0442', km: '90.000' } };
  const c2 = juntarNoCliente(c1, os2);
  assert.equal(c2.telefone, '(12) 99195-7528', 'telefone vazio na OS nao apaga');
  assert.equal(c2.cpf, '529.982.247-25');
  assert.equal(c2.carros.length, 1, 'mesma placa e o mesmo carro');
  assert.equal(c2.carros[0].km, '90.000');
  assert.equal(c2.carros[0].ano, 2021);
  const c3 = juntarNoCliente(c2, { cliente: {}, veiculo: { modelo: 'Renault Sandero', placa: 'ABC1D23' } });
  assert.equal(c3.carros.length, 2);
});

test('acha o cliente da OS pelo CPF, telefone ou placa e busca por nome', () => {
  const joao = { ...novoCliente(), nome: 'João Silva', telefone: '(12) 99195-7528', cpf: '529.982.247-25', carros: [{ placa: 'GGH-0442', modelo: 'Peugeot 2008' }] };
  const maria = { ...novoCliente(), nome: 'Maria Souza', telefone: '(12) 98888-1111', cpf: '', carros: [] };
  const lista = [joao, maria];
  assert.equal(acharClienteDaOS(lista, { cliente: { cpf: '52998224725' } }), joao);
  assert.equal(acharClienteDaOS(lista, { cliente: { telefone: '12988881111' } }), maria);
  assert.equal(acharClienteDaOS(lista, { cliente: {}, veiculo: { placa: 'ggh0442' } }), joao);
  assert.equal(acharClienteDaOS(lista, { cliente: { nome: 'Pedro' } }), null);
  assert.equal(clientePorPlaca(lista, 'GGH 0442').cliente, joao);
  assert.deepEqual(buscarClientes(lista, 'mar').map((c) => c.nome), ['Maria Souza']);
  assert.deepEqual(buscarClientes(lista, 'silva').map((c) => c.nome), ['João Silva']);
  assert.deepEqual(buscarClientes(lista, 'ggh04').map((c) => c.nome), ['João Silva']);
});
