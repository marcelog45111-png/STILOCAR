// A folha da OS na tela, para imprimir ou salvar em PDF.
import { banco } from '../dados.js';
import { folhaHtml } from '../folha.js';
import { ICONE } from '../ui.js';
import { app, tituloDa } from './comum.js';

export async function telaFolha(id) {
  const [os, oficina] = await Promise.all([banco.ler(id), banco.oficina()]);
  if (!os) { location.hash = '#/'; return; }
  document.title = `${tituloDa(os)} · ${oficina.nome}`;
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/os/${os.id}" aria-label="Voltar para o orçamento">${ICONE.voltar}</a>
      <span class="topo__titulo">Folha · ${tituloDa(os)}</span>
    </header>
    <main class="pagina">${await folhaHtml(os, oficina)}</main>
  </div>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro"><button type="button" class="btn btn--primary" id="imprimir">${ICONE.folha} Imprimir ou salvar PDF</button></div>
  </nav>`;
  document.getElementById('imprimir').onclick = () => window.print();
}
