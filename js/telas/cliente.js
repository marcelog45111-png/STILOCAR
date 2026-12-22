// A ficha de um cliente: dados, carros, historico e novo orcamento.
import { banco } from '../dados.js';
import * as c from '../conta.js';
import { cpfValido, formatarCpf, historicoDoCliente } from '../clientes.js';
import { ICONE, esc, recado } from '../ui.js';
import { app, marcarErro, selo, situacaoDoCartao } from './comum.js';

export async function telaCliente(idComParam) {
  const [id, param] = idComParam.split('?');
  const [cl, ordens] = await Promise.all([banco.cliente(id), banco.listar()]);
  if (!cl) { location.hash = '#/clientes'; return; }
  const h = historicoDoCliente(cl, ordens, (o) => c.totais(o).total);
  const editar = param === 'editar' || !cl.nome;
  document.title = cl.nome || 'Cliente';
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/clientes" aria-label="Voltar para os clientes">${ICONE.voltar}</a>
      <span class="topo__titulo">${esc(cl.nome || 'Cliente novo')}</span>
    </header>
    <main class="pagina">
      ${editar ? `<form class="bloco" id="form-cli" novalidate aria-labelledby="h-dados">
        <div class="bloco__cabeca"><h2 id="h-dados">Dados</h2></div>
        <div class="campo"><label for="c-nome">Nome</label>
          <input class="entrada" id="c-nome" name="nome" value="${esc(cl.nome)}" autocapitalize="words" aria-describedby="e-nome">
          <p class="erro-campo" id="e-nome"></p></div>
        <div class="campo"><label for="c-tel">WhatsApp</label>
          <input class="entrada num" id="c-tel" name="telefone" type="tel" inputmode="tel" value="${esc(cl.telefone || '')}" placeholder="(12) 99999-9999"></div>
        <div class="campo"><label for="c-cpf">CPF</label>
          <input class="entrada num" id="c-cpf" name="cpf" inputmode="numeric" value="${esc(cl.cpf || '')}" placeholder="000.000.000-00" aria-describedby="e-cpf">
          <p class="erro-campo" id="e-cpf"></p></div>
        <button class="btn btn--primary btn--largo" type="submit">Salvar dados</button>
      </form>` : `<section class="bloco" aria-labelledby="h-dados">
        <div class="bloco__cabeca"><h2 id="h-dados">Dados</h2><button class="btn btn--texto" type="button" id="editar-cli">Editar</button></div>
        <dl class="ficha">
          <div><dt>WhatsApp</dt><dd class="num">${esc(cl.telefone || '–')}</dd></div>
          <div><dt>CPF</dt><dd class="num">${esc(cl.cpf || '–')}</dd></div>
          <div><dt>Cliente desde</dt><dd>${c.dataCurta(String(cl.criadoEm || '').slice(0, 10)) || '–'}</dd></div>
        </dl>
      </section>`}
      <section class="bloco" aria-labelledby="h-numeros">
        <h2 id="h-numeros" class="sr">Na oficina</h2>
        <div class="numeros">
          <div><b class="num">${h.visitas}</b><span>${h.visitas === 1 ? 'serviço feito' : 'serviços feitos'}</span></div>
          <div><b class="num">${c.dinheiro(h.gasto)}</b><span>em serviços</span></div>
          <div><b class="num">${h.ultima ? c.dataCurta(h.ultima) : '–'}</b><span>última vez</span></div>
        </div>
      </section>
      <section class="bloco" aria-labelledby="h-carros">
        <div class="bloco__cabeca"><h2 id="h-carros">Carros</h2></div>
        ${cl.carros.length ? cl.carros.map((k, i) => `<div class="carro-linha">
          <span><b>${esc(k.modeloBase ? `${k.marca} ${k.modeloBase}` : k.modelo || 'Carro')}${k.ano ? ` <span class="num apagado">${k.ano}</span>` : ''}</b>
          <small>${[k.placa, k.km && `${k.km} km`].filter(Boolean).map(esc).join(' · ')}</small></span>
          <button type="button" class="btn btn--secondary" data-novo-carro="${i}">Orçamento</button></div>`).join('')
          : '<p class="apagado">Os carros entram aqui quando ele fizer um orçamento.</p>'}
      </section>
      <section class="bloco" aria-labelledby="h-hist">
        <div class="bloco__cabeca"><h2 id="h-hist">Histórico</h2></div>
        <div class="lista">${h.ordens.length ? h.ordens.map((o) => `<a class="card" href="#/os/${o.id}" data-situacao="${situacaoDoCartao(o)}">
          <div class="card__linha"><span class="card__nome">${esc(o.veiculo.modeloBase || o.veiculo.modelo || 'Carro')}</span>${selo(o)}</div>
          <div class="card__pe"><span class="card__total num">${c.dinheiro(c.totais(o).total)}</span><span class="card__num">Nº ${o.numero} · ${c.dataCurta(o.data)}</span></div></a>`).join('')
          : '<p class="apagado">Nenhum orçamento ainda.</p>'}</div>
      </section>
    </main>
  </div>
  <nav class="barra" aria-label="Ações"><div class="barra__dentro">
    <button type="button" class="btn btn--primary" id="orc-cli">${ICONE.mais} Novo orçamento para ${esc((cl.nome || 'ele').split(' ')[0])}</button>
  </div></nav>`;

  const novoOrc = async (carro) => {
    const os = await banco.criar({ cliente: cl, carro });
    location.hash = `#/os/${os.id}`;
  };
  document.getElementById('orc-cli').onclick = () => novoOrc(cl.carros.length === 1 ? cl.carros[0] : null);
  app.querySelectorAll('[data-novo-carro]').forEach((b) => (b.onclick = () => novoOrc(cl.carros[Number(b.dataset.novoCarro)])));
  document.getElementById('editar-cli')?.addEventListener('click', () => { location.hash = `#/cliente/${cl.id}?editar`; });
  const cpf = document.getElementById('c-cpf');
  if (!cpf) return;
  cpf.oninput = () => { cpf.value = formatarCpf(cpf.value); cpf.removeAttribute('aria-invalid'); document.getElementById('e-cpf').textContent = ''; };
  const tel = document.getElementById('c-tel');
  tel.oninput = () => { tel.value = c.formatarTelefone(tel.value); };
  document.getElementById('form-cli').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const nome = String(f.get('nome')).trim();
    const cpfV = String(f.get('cpf')).trim();
    let erro = null;
    if (!nome) erro = marcarErro('c-nome', 'e-nome', 'Escreva o nome.');
    if (cpfV && !cpfValido(cpfV)) erro ??= marcarErro('c-cpf', 'e-cpf', 'Esse CPF não confere. Veja se faltou ou trocou algum número.');
    if (erro) { erro.focus(); return; }
    await banco.salvarCliente({ ...cl, nome, telefone: String(f.get('telefone')).trim(), cpf: cpfV });
    recado('Cliente salvo');
    location.hash = `#/cliente/${cl.id}`;
  };
}
