// A pagina do cliente: confere o orcamento e aprova com a assinatura.
import { banco } from './dados.js';
import * as c from './conta.js';
import { sha256, provaHtml } from './folha.js';
import { formatarCpf, cpfValido, mesmoCpf } from './clientes.js';
import { MARCA, RISCO, esc, recado } from './ui.js';
import motion from '../assets/motion/motion.js';

const app = document.getElementById('app');
const parametros = new URLSearchParams(location.search);
const token = parametros.get('t') || '';
const naOficina = parametros.get('aqui') === '1';

function faixa(os, of, titulo, entra = true) {
  const t = c.totais(os);
  return `<section class="hero" ${entra ? 'data-enter' : ''} aria-labelledby="h-topo">
    ${RISCO()}
    <div class="hero__topo">${MARCA(of, true, false)}</div>
    <h1 id="h-topo">${titulo}</h1>
    <p class="hero__fatos"><span><b class="num">${c.dinheiro(t.total)}</b> no total</span>
      <span>${esc([os.veiculo.modelo, os.veiculo.placa].filter(Boolean).join(' · '))}</span></p>
  </section>`;
}

function voltarParaOficina(os) {
  return naOficina ? `<a class="btn btn--primary btn--largo" href="index.html#/os/${esc(os.id)}" style="margin-top:4px">Voltar para a OS</a>` : '';
}

function resumo(os, of) {
  const t = c.totais(os);
  return `
  <section class="bloco" aria-labelledby="h-orc">
    <h2 id="h-orc" style="margin-bottom:6px">${os.situacao === 'os' ? 'Ordem de serviço' : 'Orçamento'} nº ${os.numero}</h2>
    <p>${esc(os.cliente.nome)}</p>
    <p class="apagado">${esc([os.veiculo.modelo, os.veiculo.placa, os.veiculo.km && `${os.veiculo.km} km`].filter(Boolean).join(' · '))}</p>
    <p class="apagado">Feito em ${c.dataCurta(os.data)}${os.situacao === 'orcamento' ? ` · vale até ${c.dataCurta(c.validadeDoOrcamento(os))}` : ''}</p>
  </section>
  <section class="bloco" aria-labelledby="h-lista">
    <div class="bloco__cabeca"><h2 id="h-lista">Peças e serviços</h2><span class="rotulo">${os.itens.length} ${os.itens.length === 1 ? 'item' : 'itens'}</span></div>
    <div class="totais">
      ${os.itens.map((i) => `<div class="totais__linha"><span>${esc(i.descricao)}${i.qtd > 1 ? ` <span class="apagado">× ${i.qtd}</span>` : ''}${i.doCliente ? '<br><span class="apagado" style="font-size:14px">Você traz a peça · sem garantia</span>' : ''}</span><span class="num">${c.dinheiro(i.valor)}</span></div>`).join('')}
      <div class="totais__linha" style="border-top:1px solid var(--line);padding-top:12px"><span>Total peças</span><span class="num">${c.dinheiro(t.pecas)}</span></div>
      <div class="totais__linha"><span>Mão de obra</span><span class="num">${c.dinheiro(t.mao)}</span></div>
      ${t.desconto ? `<div class="totais__linha"><span>Desconto</span><span class="num">− ${c.dinheiro(t.desconto)}</span></div>` : ''}
      <div class="totais__linha totais__final"><span>Total</span><span class="num">${c.dinheiro(t.total)}</span></div>
    </div>
  </section>
  <section class="bloco" aria-labelledby="h-comb">
    <h2 id="h-comb" style="margin-bottom:14px">O que fica combinado</h2>
    <ul class="termo">${c.termoDeAutorizacao(os, of).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    ${os.observacoes ? `<p style="margin-top:12px"><b style="font-weight:500">Observações:</b> ${esc(os.observacoes)}</p>` : ''}
    ${of.pix ? `<p style="margin-top:12px"><b style="font-weight:500">Chave Pix:</b> <span class="num">${esc(of.pix)}</span></p>` : ''}
  </section>`;
}

async function abrir() {
  const achado = token ? await banco.porToken(token) : null;
  if (!achado) {
    app.innerHTML = `<main class="pagina pagina--sem-barra"><div class="vazio"><h2>Este link não abre mais</h2>
      <p>O orçamento pode ter mudado e ganhado um link novo. Peça o link certo à oficina.</p></div></main>`;
    return;
  }
  const { os, oficina: of } = achado;
  if (!os.assinatura) banco.registrarAbertura(token, navigator.userAgent, naOficina ? 'oficina' : 'link').catch(() => {});
  document.title = `Orçamento nº ${os.numero} · ${of.nome}`;

  if (os.assinatura) {
    app.innerHTML = `${faixa(os, of, 'Orçamento aprovado')}<main class="pagina pagina--sem-barra">
      ${provaHtml(os)}${resumo(os, of)}${voltarParaOficina(os)}</main>`;
    motion.refresh();
    return;
  }

  if (c.orcamentoVencido(os)) {
    app.innerHTML = `${faixa(os, of, `Orçamento nº ${os.numero}`)}<main class="pagina pagina--sem-barra">
      <p class="aviso aviso--erro">Este orçamento valia até ${c.dataCurta(c.validadeDoOrcamento(os))}. Peça à ${esc(of.nome)} um orçamento novo antes de aprovar.</p>
      ${resumo(os, of)}${voltarParaOficina(os)}</main>`;
    motion.refresh();
    return;
  }

  const primeiro = (os.cliente.nome || '').split(' ')[0];
  app.innerHTML = `${faixa(os, of, `${primeiro ? primeiro + ', seu' : 'Seu'} orçamento está pronto`)}
  <main class="pagina">
    ${resumo(os, of)}
    <form class="bloco" id="form" novalidate aria-labelledby="h-ass">
      <h2 id="h-ass" style="margin-bottom:18px">Aprovar o orçamento</h2>
      <div class="campo">
        <label for="nome">Seu nome completo</label>
        <input class="entrada" id="nome" value="${esc(os.cliente.nome)}" autocomplete="name" autocapitalize="words" aria-describedby="erro-nome">
        <p class="erro-campo" id="erro-nome"></p>
      </div>
      <div class="campo">
        <label for="cpf">Seu CPF</label>
        <input class="entrada num" id="cpf" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" aria-describedby="erro-cpf dica-cpf">
        <p class="erro-campo" id="erro-cpf"></p>
        <p class="dica-campo" id="dica-cpf">Identifica quem está aprovando. Fica só neste orçamento e no cadastro da oficina.</p>
      </div>
      <div class="campo">
        <span class="rotulo" id="r-ass">Sua assinatura</span>
        <div class="quadro-assinatura" id="quadro" tabindex="-1" aria-labelledby="r-ass" aria-describedby="erro-ass">
          <div class="quadro-assinatura__linha"></div>
          <span class="quadro-assinatura__dica" id="dica">Assine aqui com o dedo</span>
          <canvas id="tela" role="img" aria-label="Espaço para assinar"></canvas>
        </div>
        <div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn--texto" id="limpar">Apagar e assinar de novo</button></div>
        <p class="erro-campo" id="erro-ass"></p>
      </div>
      <label class="caixa-sim">
        <input type="checkbox" class="m-check" id="concordo" aria-describedby="erro-concordo">
        <span>${esc(c.textoDoAceite(os, of))}</span>
      </label>
      <p class="erro-campo" id="erro-concordo"></p>
      <p class="apagado" style="font-size:14px;margin-top:12px">Ao aprovar, ficam guardados como prova: seu nome, CPF e assinatura, o aceite acima, a data e a hora, o aparelho e um código do conteúdo deste orçamento. Se alguém mudar uma vírgula depois, o código não confere mais. Você recebe uma cópia neste mesmo link.</p>
    </form>
  </main>
  <nav class="barra" aria-label="Ações">
    <div class="barra__dentro">
      <div class="barra__total"><span class="rotulo">Total</span><b class="num">${c.dinheiro(c.totais(os).total)}</b></div>
      <button type="submit" form="form" class="btn btn--primary" id="aprovar">Aprovar orçamento</button>
    </div>
  </nav>`;
  motion.refresh();

  const quadro = ligarAssinatura();
  const form = document.getElementById('form');
  for (const [id, erro] of [['nome', 'erro-nome'], ['cpf', 'erro-cpf'], ['concordo', 'erro-concordo']]) {
    document.getElementById(id).addEventListener('input', () => {
      document.getElementById(id).removeAttribute('aria-invalid');
      document.getElementById(erro).textContent = '';
    });
  }

  const campoCpf = document.getElementById('cpf');
  campoCpf.addEventListener('input', () => { campoCpf.value = formatarCpf(campoCpf.value); });

  form.onsubmit = async (e) => {
    e.preventDefault();
    const nome = document.getElementById('nome');
    const cpf = document.getElementById('cpf');
    const concordo = document.getElementById('concordo');
    const erros = [];
    if (nome.value.trim().split(/\s+/).length < 2) {
      nome.setAttribute('aria-invalid', 'true');
      document.getElementById('erro-nome').textContent = 'Escreva o nome e o sobrenome.';
      erros.push(nome);
    }
    const erroCpf = !cpfValido(cpf.value) ? 'Escreva seu CPF completo. Confira os números.'
      : os.cliente.cpf && !mesmoCpf(cpf.value, os.cliente.cpf) ? 'Esse CPF não é o que está no orçamento. Fale com a oficina.' : '';
    if (erroCpf) {
      cpf.setAttribute('aria-invalid', 'true');
      document.getElementById('erro-cpf').textContent = erroCpf;
      erros.push(cpf);
    }
    if (!quadro.assinou()) {
      document.getElementById('erro-ass').textContent = 'Assine no quadro com o dedo.';
      erros.push(document.getElementById('quadro'));
    }
    if (!concordo.checked) {
      concordo.setAttribute('aria-invalid', 'true');
      document.getElementById('erro-concordo').textContent = 'Marque que leu e autoriza.';
      erros.push(concordo);
    }
    if (erros.length) {
      erros[0].focus({ preventScroll: true });
      erros[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
      recado(erros.length === 1 ? 'Falta 1 coisa para aprovar' : `Faltam ${erros.length} coisas para aprovar`);
      return;
    }
    const botao = document.getElementById('aprovar');
    botao.disabled = true;
    botao.textContent = 'Guardando…';
    try {
      const atual = await banco.porToken(token); // confere com o que esta guardado agora
      // o CPF que o cliente digitou passa a fazer parte do conteudo assinado
      const conteudo = { ...atual.os, cliente: { ...atual.os.cliente, cpf: atual.os.cliente.cpf || formatarCpf(cpf.value) } };
      const assinado = await banco.assinar(token, {
        nome: nome.value.trim().replace(/\s+/g, ' '),
        cpf: formatarCpf(cpf.value),
        imagem: quadro.imagem(),
        quando: new Date().toISOString(),
        meio: naOficina ? 'oficina' : 'link',
        aceite: c.textoDoAceite(atual.os, atual.oficina),
        aparelho: navigator.userAgent,
        tela: `${screen.width}x${screen.height}`,
        fuso: Intl.DateTimeFormat().resolvedOptions().timeZone,
        idioma: navigator.language,
        versao: atual.os.versao,
        hash: await sha256(c.textoParaAssinar(conteudo, atual.oficina)),
      });
      app.innerHTML = `<main class="pagina pagina--sem-barra">
        <div class="feito" role="status">
          <svg viewBox="0 0 88 88" fill="none" aria-hidden="true"><circle cx="44" cy="44" r="40" stroke="#1e3f8f" stroke-width="4"/><path d="M27 45l11 11 23-25" stroke="#1e3f8f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <h2>Orçamento aprovado</h2>
          <p>A ${esc(of.nome)} já pode começar o serviço. Guarde este link: ele mostra o que foi combinado.</p>
        </div>
        ${provaHtml(assinado)}
        ${voltarParaOficina(assinado)}
      </main>`;
      window.scrollTo(0, 0);
    } catch (err) {
      botao.disabled = false;
      botao.textContent = 'Aprovar orçamento';
      recado(err.message, 4000);
    }
  };
}

function ligarAssinatura() {
  const quadro = document.getElementById('quadro');
  const tela = document.getElementById('tela');
  const dica = document.getElementById('dica');
  const ctx = tela.getContext('2d');
  let pontos = 0;
  let tracado = 0; // comprimento do risco, em px: um toque solto nao vale como assinatura
  let ultimo = null;

  function medir() {
    const r = quadro.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const copia = pontos ? tela.toDataURL() : null;
    tela.width = Math.round(r.width * dpr);
    tela.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1c1b19';
    ctx.lineWidth = 2.6;
    if (copia) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height); img.src = copia; }
  }
  medir();
  window.addEventListener('resize', medir);

  const ponto = (e) => { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  tela.addEventListener('pointerdown', (e) => {
    try { tela.setPointerCapture(e.pointerId); } catch { /* toque ja solto */ }
    ultimo = ponto(e);
    ctx.beginPath();
    ctx.arc(ultimo.x, ultimo.y, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1b19';
    ctx.fill();
    dica.hidden = true;
    quadro.classList.add('tem');
    document.getElementById('erro-ass').textContent = '';
  });
  tela.addEventListener('pointermove', (e) => {
    if (!ultimo) return;
    const juntos = e.getCoalescedEvents?.() ?? [];
    for (const ev of juntos.length ? juntos : [e]) {
      const p = ponto(ev);
      ctx.beginPath();
      ctx.moveTo(ultimo.x, ultimo.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      tracado += Math.hypot(p.x - ultimo.x, p.y - ultimo.y);
      ultimo = p;
      pontos++;
    }
  });
  const soltar = () => { ultimo = null; };
  tela.addEventListener('pointerup', soltar);
  tela.addEventListener('pointercancel', soltar);
  document.getElementById('limpar').onclick = () => {
    ctx.clearRect(0, 0, tela.width, tela.height);
    pontos = 0;
    tracado = 0;
    dica.hidden = false;
    quadro.classList.remove('tem');
  };

  return {
    assinou: () => tracado >= 120,
    imagem: () => {
      // fundo branco: a assinatura fica legivel no PDF e em qualquer tema
      const saida = document.createElement('canvas');
      saida.width = tela.width;
      saida.height = tela.height;
      const s = saida.getContext('2d');
      s.fillStyle = '#ffffff';
      s.fillRect(0, 0, saida.width, saida.height);
      s.drawImage(tela, 0, 0);
      return saida.toDataURL('image/png');
    },
  };
}

abrir();
