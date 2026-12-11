import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/conta.js';

// A folha real de 07/12/2026 (Peugeot 2008)
const FOLHA = [177, 120, 296, 70, 60, 220, 55, 160, 120, 130, 700, 250, 280];

test('a folha de papel: 13 linhas dao R$ 2.638 e o total com a mao de obra R$ 3.538', () => {
  const os = { itens: FOLHA.map((valor) => ({ descricao: 'x', qtd: 1, valor })), maoDeObra: 900 };
  assert.deepEqual(c.totais(os), { pecas: 2638, mao: 900, desconto: 0, total: 3538 });
  assert.equal(c.totais({ ...os, desconto: 8 }).total, 3530);
});

test('le dinheiro do jeito brasileiro', () => {
  assert.equal(c.lerDinheiro('1.299,90'), 1299.9);
  assert.equal(c.lerDinheiro('R$ 899'), 899);
  assert.equal(c.lerDinheiro('899.90'), 899.9);
  assert.equal(c.lerDinheiro('1.299'), 1299);
  assert.equal(c.lerDinheiro(''), 0);
  assert.equal(c.valorNoCampo(1299.9), '1.299,90');
  assert.equal(c.valorNoCampo(0), '');
});

test('placa antiga leva traco, Mercosul nao', () => {
  assert.equal(c.formatarPlaca('ggh0442'), 'GGH-0442');
  assert.equal(c.formatarPlaca('abc1d23'), 'ABC1D23');
  assert.equal(c.formatarPlaca('ab'), 'AB');
});

test('telefone e numero do WhatsApp', () => {
  assert.equal(c.formatarTelefone('12991957528'), '(12) 99195-7528');
  assert.equal(c.formatarTelefone('1239214044'), '(12) 3921-4044');
  assert.equal(c.telefoneWhatsApp('(12) 99195-7528'), '5512991957528');
  assert.equal(c.telefoneWhatsApp('123'), '');
});

test('o preco aprendido e por unidade e a sugestao ignora acento', () => {
  let p = c.aprenderPrecos({}, [{ descricao: 'Óleo de motor', qtd: 4, valor: 220 }], '2026-12-07');
  assert.equal(p['oleo de motor'].unitario, 55);
  p = c.aprenderPrecos(p, [{ descricao: 'Filtro de óleo', qtd: 1, valor: 55 }, { descricao: 'ab', qtd: 1, valor: 9 }]);
  assert.equal(Object.keys(p).length, 2, 'descricao curta nao entra');
  const s = c.sugerirPrecos(p, 'oleo');
  assert.equal(s.length, 2);
  assert.deepEqual(c.sugerirPrecos(p, 'filtro ole').map((x) => x.nome), ['Filtro de óleo']);
  assert.deepEqual(c.sugerirPrecos(p, 'Filtro de óleo'), [], 'o que ja esta escrito nao e sugerido de novo');
});

test('validade do orcamento: 10 dias (CDC art. 40)', () => {
  const os = { situacao: 'orcamento', data: '2026-12-07' };
  assert.equal(c.validadeDoOrcamento(os), '2026-12-17');
  assert.equal(c.orcamentoVencido(os, '2026-12-17'), false);
  assert.equal(c.orcamentoVencido(os, '2026-12-18'), true);
  assert.equal(c.orcamentoVencido({ ...os, situacao: 'os' }, '2027-01-30'), false);
});

test('marcar peca comprada nao muda o que foi assinado; mudar valor muda', () => {
  const of = { nome: 'Stilo Car', documento: '37.845.470/0001-66' };
  const os = { numero: 1, data: '2026-12-07', itens: [{ descricao: 'Pivô', qtd: 2, valor: 250 }], maoDeObra: 900 };
  const a = c.textoParaAssinar(os, of);
  assert.equal(c.textoParaAssinar({ ...os, itens: [{ ...os.itens[0], comprada: true }] }, of), a);
  assert.notEqual(c.textoParaAssinar({ ...os, maoDeObra: 950 }, of), a);
});

test('garantia escrita por extenso', () => {
  assert.equal(c.textoDaGarantia(90), '3 meses');
  assert.equal(c.textoDaGarantia(30), '1 mês');
  assert.equal(c.textoDaGarantia(365), '1 ano');
  assert.equal(c.textoDaGarantia(0), 'sem garantia');
});

test('a mensagem do WhatsApp leva nome, carro, total e link', () => {
  const m = c.mensagemParaAssinar(
    { numero: 128, cliente: { nome: 'João Silva' }, veiculo: { modelo: 'Peugeot 2008', placa: 'GGH-0442' }, itens: [{ valor: 100 }], maoDeObra: 50 },
    { nome: 'Stilo Car' },
    'https://x/assinar.html?t=abc',
  );
  assert.match(m, /Olá João!/);
  assert.match(m, /nº 128 \(Peugeot 2008, GGH-0442\)/);
  assert.match(m, /R\$\s150,00/);
  assert.match(m, /t=abc/);
});

// Stilo Car: a peca da oficina nao e original e tem 3 meses; a que o cliente traz nao tem garantia
test('peca que o cliente traz fica sem garantia; a da oficina segue a da OS', () => {
  const os = { garantiaDias: 90, itens: [
    { descricao: 'Pastilha de freio', qtd: 1, valor: 0, doCliente: true, garantiaDias: null },
    { descricao: 'Disco de freio', qtd: 2, valor: 300, garantiaDias: null },
    { descricao: 'Bateria', qtd: 1, valor: 500, garantiaDias: 365 },
  ] };
  assert.equal(c.garantiaDoItem(os.itens[0], os), 0);
  assert.equal(c.garantiaDoItem(os.itens[1], os), 90);
  assert.equal(c.garantiaDoItem(os.itens[2], os), 365);
});

test('o termo diz que a peca da oficina nao e original e que a do cliente nao tem garantia', () => {
  const of = { nome: 'Stilo Car' };
  const os = { numero: 7, garantiaDias: 90, pecasOriginais: false, maoDeObra: 200, pagamento: {}, itens: [
    { descricao: 'Pastilha de freio', qtd: 1, valor: 0, doCliente: true },
    { descricao: 'Disco de freio', qtd: 2, valor: 300 },
  ] };
  const termo = c.termoDeAutorizacao(os, of).join('\n');
  assert.match(termo, /não são originais de fábrica/);
  assert.match(termo, /Garantia de 3 meses .*peças fornecidas pela oficina/);
  assert.match(termo, /Pastilha de freio.*trazida pelo cliente.*sem garantia/i);
  // sem peca do cliente, nada de linha a mais
  const so = c.termoDeAutorizacao({ ...os, itens: [os.itens[1]] }, of).join('\n');
  assert.doesNotMatch(so, /trazid/);
});

test('marcar peca do cliente muda o que foi assinado; OS antiga continua com o mesmo codigo', () => {
  const of = { nome: 'Stilo Car' };
  const base = { numero: 1, data: '2026-12-09', garantiaDias: 90, itens: [{ descricao: 'Pastilha', qtd: 1, valor: 0, garantiaDias: null }] };
  const antes = c.conteudoAssinado(base, of);
  assert.equal('doCliente' in antes.itens[0], false);
  const depois = c.conteudoAssinado({ ...base, itens: [{ ...base.itens[0], doCliente: true }] }, of);
  assert.equal(depois.itens[0].doCliente, true);
});
