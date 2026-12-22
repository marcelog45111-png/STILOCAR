// O desenho de uma peca: a linha da lista e a folha de editar. So HTML, sem mexer na OS.
import * as c from '../conta.js';
import { faltaPreco, quantidadeEPrecoHtml } from '../grupo-pecas.js';
import { SISTEMAS, nomeDoSistema } from '../sistemas.js';
import { ICONE, esc } from '../ui.js';
import { GARANTIAS } from '../telas/comum.js';

// A etiqueta da linha: o que o mecanico precisa ver sem abrir a peca
function etiquetaDoItem(it) {
  if (it.doCliente) return '<span class="etiqueta etiqueta--cliente">Sem garantia</span>';
  if (it.comprada) return `<span class="etiqueta etiqueta--feito">${ICONE.check}Comprada</span>`;
  if (it.garantiaDias != null) return `<span class="etiqueta etiqueta--acao">Garantia ${c.textoDaGarantia(it.garantiaDias)}</span>`;
  return '';
}

const comandos = (i) => ({ botao: () => `data-acao="quantidade" data-i="${i}"`, campo: `data-item="${i}" data-k="valor"` });

// Uma peca da lista: quantidade e preco mudam ali mesmo; tocar no nome abre o resto (garantia, quem fornece, parte do carro)
export function linhaHtml(it, i, { travado, nova }) {
  return `<div class="linha ${nova ? 'chegou' : ''} ${faltaPreco(it) ? 'falta' : ''}" id="linha-${i}" data-peca="${i}">
    <button type="button" class="linha__nome" data-acao="abrir-item" data-i="${i}">
      <span>${esc(it.descricao.trim() || 'Peça sem nome')}</span>${travado ? '' : `<span class="linha__editar">${ICONE.caneta}Editar</span>`}
    </button>
    ${etiquetaDoItem(it)}
    ${quantidadeEPrecoHtml(it, { ...comandos(i), travado })}</div>`;
}

// O que vai dentro da folha de editar uma peca. Os data-* sao os mesmos da lista: os eventos servem para os dois.
export function editorHtml(it, i, { travado, sistema, garantiaDaOS }) {
  const ro = travado ? 'readonly' : '';
  const dis = travado ? 'disabled' : '';
  const partes = SISTEMAS.map((p) => `<option value="${p.id}" ${p.id === sistema ? 'selected' : ''}>${p.nome}</option>`).join('');
  const garantia = GARANTIAS.map(([v, t]) => `<option value="${v ?? ''}" ${(it.garantiaDias ?? null) === v ? 'selected' : ''}>${v === null ? `A da OS (${c.textoDaGarantia(garantiaDaOS)})` : t}</option>`).join('');
  return `
    <div class="fc-topo">
      <span class="fc-vago"></span>
      <h2 id="fi-titulo">${it.descricao.trim() ? `Item ${i + 1}` : 'Nova peça'}${sistema ? ` · ${nomeDoSistema(sistema)}` : ''}</h2>
      <button type="button" class="btn btn--icone" data-acao="fechar-item" aria-label="Fechar">${ICONE.fechar}</button>
    </div>
    <div class="fi-corpo">
      <div class="campo">
        <label for="desc-${i}">Peça ou serviço</label>
        <div class="combo">
          <input class="entrada" id="desc-${i}" data-item="${i}" data-k="descricao" value="${esc(it.descricao)}" placeholder="Disco de freio, alinhamento…" autocomplete="off" autocapitalize="sentences" ${ro}
            role="combobox" aria-expanded="false" aria-controls="sug-${i}" aria-autocomplete="list">
          <ul class="sugestoes sugestoes--cheia" id="sug-${i}" role="listbox" aria-label="Peças já usadas" hidden></ul>
        </div>
      </div>
      <div class="campo">
        <span class="rotulo" id="r-dono">Quem fornece a peça</span>
        <div class="segmento" role="group" aria-labelledby="r-dono">
          <button type="button" data-acao="do-cliente" data-quem="oficina" data-i="${i}" aria-pressed="${!it.doCliente}" ${dis}>A oficina</button>
          <button type="button" data-acao="do-cliente" data-quem="cliente" data-i="${i}" aria-pressed="${!!it.doCliente}" ${dis}>O cliente traz</button>
        </div>
      </div>
      <div class="campo" data-peca="${i}">${quantidadeEPrecoHtml(it, { ...comandos(i), travado })}</div>
      ${it.doCliente
        ? '<p class="fi-aviso"><b>Sem garantia na peça.</b> Sai assim na folha e no que o cliente assina. O serviço de colocar segue a garantia da OS.</p>'
        : `<div class="caixa-opcoes">
          <div class="caixa-opcoes__linha">
            <label for="gar-${i}">Garantia</label>
            <select class="entrada entrada--curta" id="gar-${i}" data-item="${i}" data-k="garantiaDias" ${dis}>${garantia}</select>
          </div>
          <button type="button" class="caixa-opcoes__linha interruptor" data-acao="comprada" data-i="${i}" role="switch" aria-checked="${!!it.comprada}" ${dis}>
            <span>Já comprei a peça</span><span class="interruptor__trilho" aria-hidden="true"></span>
          </button>
        </div>`}
      <div class="campo">
        <label for="sis-${i}">Parte do carro</label>
        <select class="entrada" id="sis-${i}" data-item="${i}" data-k="sistema" ${dis}>${partes}</select>
      </div>
    </div>
    <div class="fv-rodape fi-rodape">
      <button type="button" class="btn btn--primary btn--largo" data-acao="fechar-item">Pronto</button>
      ${travado ? '' : `<button type="button" class="btn btn--texto btn--perigo btn--largo" data-acao="tirar" data-i="${i}">Tirar do orçamento</button>`}
    </div>`;
}
