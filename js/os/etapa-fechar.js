// Etapa 2 da OS: pagamento, prazo, garantia, observacoes e mandar.
import * as c from '../conta.js';
import { ICONE, esc } from '../ui.js';
import { GARANTIAS, app, tituloDa } from '../telas/comum.js';
import { avisosDaOS } from './avisos.js';

export function etapaFechar(os, travado) {
  const ro = travado ? 'readonly' : '';
  const p = os.pagamento || { formas: [] };
  const formas = Object.entries(c.FORMAS_DE_PAGAMENTO).map(([k, t]) =>
    `<button type="button" class="chip" data-forma="${k}" aria-pressed="${p.formas.includes(k)}" ${travado ? 'disabled' : ''}>${ICONE.check}${k === 'entrada' ? 'Entrada + resto' : t}</button>`).join('');
  const t = c.totais(os);
  const doCliente = os.itens.filter((i) => i.doCliente && i.descricao.trim());
  const carro = [os.veiculo.modeloBase || os.veiculo.modelo, os.veiculo.placa, os.cliente.nome.trim().split(/\s+/)[0]].filter(Boolean).join(' · ');
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/os/${os.id}" aria-label="Voltar para as peças">${ICONE.voltar}</a>
      <span class="topo__titulo">Fechar e mandar</span>
      <span class="salvo" id="salvo" aria-live="polite"></span>
      <a class="btn btn--texto" href="#/folha/${os.id}">${ICONE.folha}<span>Folha</span></a>
    </header>
    <main class="pagina pagina--barra-dupla">
      ${avisosDaOS(os, travado)}

      <a class="resumo-escuro" href="#/os/${os.id}">
        <span class="resumo-escuro__texto">
          <small>${esc(carro || tituloDa(os))}</small>
          <b class="num rola" id="t-total"></b>
          <small class="num">${os.itens.length} ${os.itens.length === 1 ? 'item' : 'itens'}${t.mao ? ` · mão de obra ${c.dinheiro(t.mao)}` : ''}</small>
        </span>
        <span class="resumo-escuro__ver">Ver peças</span>
      </a>

      <section class="bloco" aria-labelledby="h-pag">
        <h2 id="h-pag" class="bloco__nome">Pagamento</h2>
        <p class="dica-bloco">Marque todas as formas que o cliente pode usar.</p>
        <div class="chips chips--grade" role="group" aria-labelledby="h-pag">${formas}</div>
        <div class="campo revela campo--linha" id="campo-entrada" ${p.formas.includes('entrada') ? '' : 'hidden'}>
          <label for="entrada">Valor da entrada</label>
          <div class="prefixo"><input class="entrada num" id="entrada" data-campo="pagamento.entrada" data-formato="dinheiro" inputmode="decimal" value="${c.valorNoCampo(p.entrada)}" placeholder="0,00" ${ro}></div>
        </div>
      </section>

      <section class="bloco" aria-labelledby="h-prazo">
        <h2 id="h-prazo" class="bloco__nome">Prazo</h2>
        <div class="dupla">
          <div class="campo">
            <label for="inicio">Começa</label>
            <input class="entrada" id="inicio" type="date" data-campo="inicio" value="${esc(os.inicio || '')}" ${ro}>
          </div>
          <div class="campo">
            <label for="prazo">Entrega</label>
            <input class="entrada" id="prazo" type="date" data-campo="prazo" value="${esc(os.prazo)}" ${ro}>
          </div>
        </div>
        <div class="campo">
          <label for="data">Data do orçamento</label>
          <input class="entrada" id="data" type="date" data-campo="data" value="${esc(os.data)}" aria-describedby="dica-data" ${ro}>
          <p class="dica-campo" id="dica-data">Vale ${c.VALIDADE_ORCAMENTO_DIAS} dias, até ${c.dataCurta(c.validadeDoOrcamento(os))}.</p>
        </div>
      </section>

      <section class="bloco" aria-labelledby="h-gar">
        <h2 id="h-gar" class="bloco__nome">Garantia e peças</h2>
        <div class="caixa-opcoes">
          <div class="caixa-opcoes__linha">
            <label for="garantia">Garantia</label>
            <select class="entrada entrada--curta" id="garantia" data-campo="garantiaDias" ${travado ? 'disabled' : ''}>
              ${GARANTIAS.slice(1).map(([v, tx]) => `<option value="${v}" ${os.garantiaDias === v ? 'selected' : ''}>${tx}</option>`).join('')}
            </select>
          </div>
          <label class="caixa-opcoes__linha interruptor">
            <span>Peças originais de fábrica<small>Desligado: as peças da oficina são de reposição.</small></span>
            <input type="checkbox" class="sr" data-campo="pecasOriginais" role="switch" ${os.pecasOriginais !== false ? 'checked' : ''} ${travado ? 'disabled' : ''}>
            <span class="interruptor__trilho" aria-hidden="true"></span>
          </label>
          ${doCliente.length ? `<p class="caixa-opcoes__nota">${doCliente.length === 1 ? 'Peça trazida' : 'Peças trazidas'} pelo cliente, sem garantia: ${esc(doCliente.map((i) => i.descricao.trim()).join(', '))}.</p>` : ''}
        </div>
      </section>

      <section class="bloco" aria-labelledby="h-obs">
        <h2 class="bloco__nome" id="h-obs"><label for="obs">Observações</label></h2>
        <textarea class="entrada" id="obs" data-campo="observacoes" rows="2" placeholder="Barulho na suspensão dianteira; cliente traz o carro às 8h" aria-describedby="dica-obs" ${ro}>${esc(os.observacoes)}</textarea>
        <p class="dica-campo" id="dica-obs">Sai na folha e no que o cliente assina.</p>
      </section>
    </main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro barra__dentro--dupla">
      ${travado
        ? `<a class="btn btn--primary btn--largo" href="#/folha/${os.id}">${ICONE.folha} Folha e PDF</a>`
        : `<button type="button" class="btn btn--primary btn--zap btn--largo" data-acao="enviar">${ICONE.conversa} Mandar para o cliente assinar</button>
           <button type="button" class="btn btn--secondary btn--largo" data-acao="assinar-aqui">${ICONE.caneta} O cliente está aqui: assinar agora</button>`}
    </div>
  </nav>`;
}
