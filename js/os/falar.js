// "Falar as pecas": o que foi ouvido entra na OS, cada peca na sua parte do carro.
import * as c from '../conta.js';
import { movimentoReduzido, recado } from '../ui.js';
import { limparErro } from '../telas/comum.js';
import { falarPecas } from '../voz/folha.js';
import { agendarSalvar, atual } from './estado.js';
import { desenharItens, novaPeca } from './itens.js';
import { atualizarTotais } from './totais.js';

export async function falarNoOrcamento() {
  const { os, precos } = atual;
  const falado = await falarPecas({ precos });
  if (!falado || atual?.os !== os) return;
  const novas = falado.itens.map(({ descricao, qtd, valor, unitario, doCliente }) => novaPeca({
    descricao, qtd, valor, ...(unitario ? { unitario } : {}), ...(doCliente ? { doCliente: true, garantiaDias: 0 } : {}),
  }));
  os.itens.push(...novas);
  porValor('maoDeObra', 'mao', falado.maoDeObra);
  porValor('desconto', 'desconto', falado.desconto);
  desenharItens();
  limparErro(document.getElementById('erro-itens'));
  atualizarTotais();
  agendarSalvar();
  contarOQueEntrou(falado);

  const linhaDa = (it) => document.getElementById(`linha-${os.itens.indexOf(it)}`);
  for (const it of novas) linhaDa(it)?.classList.add('chegou');
  const primeira = novas.find((it) => !(it.valor > 0) && !it.doCliente) || novas[0];
  if (primeira) linhaDa(primeira)?.scrollIntoView({ block: 'center', behavior: movimentoReduzido() ? 'auto' : 'smooth' });
}

function porValor(campo, id, valor) {
  if (valor == null) return;
  atual.os[campo] = valor;
  const el = document.getElementById(id);
  if (el) el.value = c.valorNoCampo(valor);
}

function contarOQueEntrou({ itens, maoDeObra, desconto }) {
  const n = itens.length;
  const entrou = [n && `${n} ${n === 1 ? 'item entrou' : 'itens entraram'}`, maoDeObra != null && 'mão de obra', desconto != null && 'desconto'].filter(Boolean).join(', ');
  const semPreco = itens.filter((it) => it.semPreco).length;
  recado(`${entrou || 'Nada entrou'}.${semPreco ? ` Falta o preço de ${semPreco}.` : ''}`, 3500);
}
