// Etapa 1 da OS: carro e cliente, pecas e valores.
import * as c from '../conta.js';
import { ICONE, esc } from '../ui.js';
import { app, tituloDa } from '../telas/comum.js';
import { avisosDaOS } from './avisos.js';
import { campoDoCarro, clienteLigadoHtml, resumoCarroHtml } from './html-carro-cliente.js';
import { desenharItens } from './itens.js';

export function etapaPecas(os, travado, clientes) {
  const ro = travado ? 'readonly' : '';
  const fechado = travado || !!((os.veiculo.placa || os.veiculo.modelo) && os.cliente.nome.trim());
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/" aria-label="Voltar para a lista">${ICONE.voltar}</a>
      <span class="topo__titulo">${tituloDa(os)}</span>
      <span class="salvo" id="salvo" aria-live="polite"></span>
      <a class="btn btn--texto" href="#/folha/${os.id}">${ICONE.folha}<span>Folha</span></a>
    </header>
    <main class="pagina">
      ${avisosDaOS(os, travado)}

      <section class="bloco" aria-labelledby="h-carro">
        <div class="bloco__topo">
          <h2 id="h-carro" class="bloco__nome">Carro e cliente</h2>
          <button type="button" class="btn btn--texto" id="bt-carro" data-acao="editar-carro" aria-expanded="${!fechado}" aria-controls="carro-campos">${fechado ? (travado ? 'Ver tudo' : 'Editar') : 'Pronto'}</button>
        </div>
        <div class="resumo-carro" id="resumo-carro" ${fechado ? '' : 'hidden'}>${resumoCarroHtml(os)}</div>
        <div id="carro-campos" ${fechado ? 'hidden' : ''}>
        <div class="dupla">
          <div class="campo">
            <label for="placa">Placa</label>
            <div class="entrada-acao">
              <input class="entrada" id="placa" data-campo="veiculo.placa" data-formato="placa" value="${esc(os.veiculo.placa)}" placeholder="ABC1D23" autocapitalize="characters" autocomplete="off" aria-describedby="dica-placa" ${ro}>
              ${travado ? '' : `<button type="button" class="btn btn--icone btn--dentro" id="buscar-placa" data-acao="buscar-placa" aria-label="Buscar dados pela placa" title="Buscar dados pela placa">${ICONE.lupa}</button>`}
            </div>
          </div>
          <div class="campo">
            <label for="km">KM</label>
            <input class="entrada num" id="km" data-campo="veiculo.km" data-formato="km" inputmode="numeric" value="${esc(os.veiculo.km)}" placeholder="84.571" ${ro}>
          </div>
        </div>
        <p class="dica-campo" id="dica-placa">${travado ? '' : 'Toque na lupa para puxar o carro pela placa.'}</p>
        <div class="campo" id="campo-carro">${campoDoCarro(os.veiculo, travado)}</div>
        <div class="campo">
          <label for="cliente">Cliente</label>
          <div class="combo">
            <input class="entrada" id="cliente" data-campo="cliente.nome" value="${esc(os.cliente.nome)}" placeholder="Nome, telefone ou CPF" autocomplete="off" autocapitalize="words" aria-describedby="erro-cliente" ${ro}
              role="combobox" aria-expanded="false" aria-controls="sug-cliente" aria-autocomplete="list">
            <ul class="sugestoes sugestoes--cheia" id="sug-cliente" role="listbox" aria-label="Clientes já cadastrados" hidden></ul>
          </div>
          <p class="erro-campo" id="erro-cliente"></p>
          <p class="dica-campo dica-campo--cliente" id="cliente-ligado">${os.clienteId ? clienteLigadoHtml(os, clientes) : ''}</p>
        </div>
        <div class="dupla">
          <div class="campo">
            <label for="telefone">WhatsApp</label>
            <input class="entrada num" id="telefone" data-campo="cliente.telefone" data-formato="telefone" type="tel" inputmode="tel" value="${esc(os.cliente.telefone)}" placeholder="(12) 99999-9999" aria-describedby="erro-telefone" ${ro}>
            <p class="erro-campo" id="erro-telefone"></p>
          </div>
          <div class="campo">
            <label for="cpf">CPF <span class="apagado">(se tiver)</span></label>
            <input class="entrada num" id="cpf" data-campo="cliente.cpf" data-formato="cpf" inputmode="numeric" value="${esc(os.cliente.cpf || '')}" placeholder="000.000.000-00" autocomplete="off" aria-describedby="erro-cpf" ${ro}>
            <p class="erro-campo" id="erro-cpf"></p>
          </div>
        </div>
        </div>
      </section>

      <section class="bloco bloco--pecas" aria-labelledby="h-itens">
        <div class="bloco__topo">
          <h2 id="h-itens" class="bloco__nome">Peças e serviços</h2>
          <span class="rotulo num" id="n-itens"></span>
        </div>
        ${travado ? '' : `<div class="add-itens">
          <button type="button" class="btn btn--primary add-voz" data-acao="falar">${ICONE.microfone} Falar as peças</button>
          <button type="button" class="btn btn--secondary add-item" data-acao="novo-item">${ICONE.mais} Peça</button>
        </div>
        <p class="dica-fala">Ex.: “disco de freio 2 por 150, pastilha do cliente, mão de obra 450”</p>`}
        <p class="erro-campo" id="erro-itens"></p>
        <div class="itens" id="itens"></div>
      </section>

      <section class="bloco" aria-labelledby="h-totais">
        <h2 id="h-totais" class="bloco__nome">Valores</h2>
        <div class="totais">
          <div class="totais__linha"><span>Peças</span><b class="num rola" id="t-pecas" style="font-weight:500"></b></div>
          <div class="totais__linha">
            <label for="mao">Mão de obra</label>
            <div class="prefixo"><input class="entrada num" id="mao" data-campo="maoDeObra" data-formato="dinheiro" inputmode="decimal" value="${c.valorNoCampo(os.maoDeObra)}" placeholder="0,00" ${ro}></div>
          </div>
          <div class="totais__linha">
            <label for="desconto">Desconto</label>
            <div class="prefixo"><input class="entrada num" id="desconto" data-campo="desconto" data-formato="dinheiro" inputmode="decimal" value="${c.valorNoCampo(os.desconto)}" placeholder="0,00" ${ro}></div>
          </div>
          <div class="totais__linha totais__final"><span>Total</span><span class="num rola" id="t-total"></span></div>
        </div>
      </section>

      ${travado
        ? `<section class="bloco" aria-labelledby="h-mudar"><h2 id="h-mudar" style="margin-bottom:8px">Precisa mudar algo?</h2>
            <p class="apagado" style="margin-bottom:14px">A versão assinada fica guardada. A nova vira orçamento e o cliente assina outra vez.</p>
            <button type="button" class="btn btn--secondary btn--largo" data-acao="nova-versao">${ICONE.caneta} Abrir nova versão</button></section>`
        : '<div style="text-align:center;margin-top:12px"><button type="button" class="btn btn--texto btn--perigo" data-acao="apagar">Apagar este orçamento</button></div>'}
    </main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro">
      <div class="barra__total"><span class="rotulo">Total</span><b class="num rola" id="b-total"></b></div>
      <a class="btn btn--primary" href="#/os/${os.id}/fechar">${travado ? 'Ver o combinado' : 'Continuar'} ${ICONE.seta}</a>
    </div>
  </nav>`;
  desenharItens();
}
