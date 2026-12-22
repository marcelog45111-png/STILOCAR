// Ajustes da oficina: cabecalho da OS, numeracao e garantia padrao.
import { banco } from '../dados.js';
import * as c from '../conta.js';
import { ICONE, esc, recado } from '../ui.js';
import { GARANTIAS, app, marcarErro } from './comum.js';

export async function telaAjustes() {
  const [of, prox] = await Promise.all([banco.oficina(), banco.proximoNumero()]);
  const campo = (id, rotulo, valor, extra = '') => `
    <div class="campo"><label for="${id}">${rotulo}</label>
    <input class="entrada" id="${id}" name="${id}" value="${esc(valor)}" ${extra}></div>`;
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/" aria-label="Voltar para a lista">${ICONE.voltar}</a>
      <span class="topo__titulo">Ajustes da oficina</span>
    </header>
    <main class="pagina">
      <form id="form-ajustes" novalidate>
        <section class="bloco" aria-labelledby="h-of">
          <h2 id="h-of" style="margin-bottom:18px">O que sai no cabeçalho da OS</h2>
          ${campo('nome', 'Nome da oficina', of.nome, 'autocapitalize="words"')}
          ${campo('subtitulo', 'Embaixo do nome', of.subtitulo)}
          ${campo('documento', 'CNPJ ou CPF', of.documento, 'inputmode="numeric"')}
          ${campo('endereco', 'Endereço', of.endereco)}
          <div class="dupla">
            ${campo('whatsapp', 'WhatsApp', of.whatsapp, 'type="tel" inputmode="tel"')}
            ${campo('telefone', 'Telefone fixo', of.telefone, 'type="tel" inputmode="tel"')}
          </div>
          ${campo('marcas', 'Marcas que atende', of.marcas)}
          ${campo('pix', 'Chave Pix (aparece no link do cliente)', of.pix, 'autocomplete="off"')}
        </section>
        <section class="bloco" aria-labelledby="h-num">
          <h2 id="h-num" style="margin-bottom:18px">Numeração e garantia</h2>
          <div class="campo">
            <label for="proximo">Próximo número de pedido</label>
            <input class="entrada num" id="proximo" name="proximo" inputmode="numeric" value="${prox}" aria-describedby="erro-proximo">
            <p class="erro-campo" id="erro-proximo"></p>
          </div>
          <div class="campo">
            <label for="garantiaDias">Garantia de uma OS nova</label>
            <select class="entrada" id="garantiaDias" name="garantiaDias">
              ${GARANTIAS.slice(1).map(([v, t]) => `<option value="${v}" ${of.garantiaDias === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
        </section>
        <p class="apagado" style="font-size:14px;padding:0 4px">Banco de dados: ${banco.modo === 'local' ? 'só neste aparelho, por enquanto. O banco online entra no próximo passo.' : 'online.'}</p>
      </form>
    </main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro"><button type="submit" form="form-ajustes" class="btn btn--primary">Salvar ajustes</button></div>
  </nav>`;
  document.getElementById('form-ajustes').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const dados = Object.fromEntries([...f.entries()].filter(([k]) => k !== 'proximo'));
    dados.garantiaDias = Number(dados.garantiaDias);
    dados.whatsapp = c.formatarTelefone(dados.whatsapp);
    dados.telefone = c.formatarTelefone(dados.telefone);
    const n = Number(f.get('proximo'));
    if (n !== prox) {
      try { await banco.definirProximoNumero(n); } catch (err) {
        marcarErro('proximo', 'erro-proximo', err.message).focus();
        return;
      }
    }
    await banco.salvarOficina(dados);
    recado('Ajustes salvos');
    location.hash = '#/';
  };
}
