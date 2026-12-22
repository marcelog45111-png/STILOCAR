// O desenho do bloco "Carro e cliente". So HTML.
import { restoDaVersao } from '../carros.js';
import { ICONE, esc } from '../ui.js';
import { placa } from '../telas/comum.js';

export function campoDoCarro(v, travado, manual = false) {
  if (v.marca && !manual) {
    const versao = v.versao ? restoDaVersao(v.versao, v.modeloBase) : '';
    return `<span class="rotulo" id="r-carro">Carro</span>
      <button type="button" class="carro-escolhido" data-acao="escolher-carro" aria-describedby="r-carro" ${travado ? 'disabled' : ''}>
        <span class="carro-escolhido__icone">${ICONE.carro}</span>
        <span class="carro-escolhido__texto"><small>${esc(v.marca)}</small><b>${esc(v.modeloBase || '')}${v.ano ? ` <span class="num">${v.ano}</span>` : ''}</b>
          <small>${esc(versao || 'Versão não informada')}</small></span>
        ${travado ? '' : '<span class="carro-escolhido__trocar">Trocar</span>'}
      </button>`;
  }
  if (v.modelo || manual) {
    return `<label for="modelo">Carro</label>
      <input class="entrada" id="modelo" data-campo="veiculo.modelo" value="${esc(v.modelo)}" placeholder="Marca, modelo e ano" autocapitalize="words" ${travado ? 'readonly' : ''}>
      ${travado ? '' : '<button type="button" class="btn btn--texto dica-botao" data-acao="escolher-carro">Escolher da lista de carros</button>'}`;
  }
  return `<span class="rotulo">Carro</span>
    <button type="button" class="carro-vazio" data-acao="escolher-carro">${ICONE.carro}<span>Escolher marca, modelo e ano</span>${ICONE.seta}</button>
    <button type="button" class="btn btn--texto dica-botao" data-acao="carro-manual">Escrever o carro à mão</button>`;
}

export function clienteLigadoHtml(os, clientes) {
  const cli = clientes.find((x) => x.id === os.clienteId);
  if (!cli) return '';
  return `<span class="selo-cliente">${ICONE.check} Cliente cadastrado</span> <a class="link" href="#/cliente/${cli.id}">Ver ficha</a>`
    + (cli.carros.length > 1 && !os.assinatura ? `<span class="carros-do-cliente">${cli.carros.map((k, i) => `<button type="button" class="chip chip--carro" data-acao="carro-do-cliente" data-i="${i}" aria-pressed="${!!k.placa && k.placa === os.veiculo.placa}">${esc(k.modeloBase || k.modelo || 'Carro')}${k.placa ? ` · ${esc(k.placa)}` : ''}</button>`).join('')}</span>` : '');
}

// O resumo do carro e do cliente, quando ja esta preenchido
export function resumoCarroHtml(os) {
  const v = os.veiculo;
  const cl = os.cliente;
  const carro = v.modelo || [v.marca, v.modeloBase].filter(Boolean).join(' ') || 'Carro não informado';
  const extra = [v.ano, v.km && `${v.km} km`].filter(Boolean).join(' · ');
  const letras = cl.nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return `<div class="rc-linha">${v.placa ? placa(v.placa) : '<span class="rc-semplaca">Sem placa</span>'}
      <div class="rc-texto"><b>${esc(carro)}</b>${extra ? `<small class="num">${esc(extra)}</small>` : ''}</div></div>
    <div class="rc-linha rc-linha--cliente"><span class="rc-letras" aria-hidden="true">${esc(letras || '?')}</span>
      <div class="rc-texto"><b>${esc(cl.nome.trim() || 'Cliente não informado')}</b>${cl.telefone ? `<small class="num">${esc(cl.telefone)}</small>` : ''}</div></div>`;
}
