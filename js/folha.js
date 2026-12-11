// A folha da OS no formato do bloco de papel da oficina, e a prova da assinatura.
import * as c from './conta.js';
import { marcaSvg, nomeDaLogo } from './logo.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export async function sha256(texto) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function quando(iso) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
}

function aparelhoCurto(ua = '') {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : 'outro aparelho';
  const nav = /CriOS|Chrome/.test(ua) && !/Edg/.test(ua) ? 'Chrome' : /Edg/.test(ua) ? 'Edge'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'navegador';
  return `${so}, ${nav}`;
}

export function provaHtml(os, classe = 'bloco prova') {
  const a = os.assinatura;
  if (!a) return '';
  return `
  <section class="${classe}" aria-labelledby="h-prova">
    <h2 id="h-prova"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>Aprovado pelo cliente</h2>
    <p>${esc(a.nome)}${a.cpf ? ` (CPF ${esc(a.cpf)})` : ''} aprovou em ${quando(a.quando)}${a.meio === 'oficina' ? ', assinando no aparelho da oficina' : ', pelo link mandado no WhatsApp'}.</p>
    <img src="${esc(a.imagem)}" alt="Assinatura de ${esc(a.nome)}">
    <dl>
      <dt>Aparelho</dt><dd>${esc(aparelhoCurto(a.aparelho))}</dd>
      ${a.ip ? `<dt>Internet</dt><dd>${esc(a.ip)}</dd>` : ''}
      <dt>Código</dt><dd class="num">${esc(a.hash.slice(0, 16))}…</dd>
    </dl>
  </section>`;
}

const ICONE_ZAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20l1.2-4.4A8.4 8.4 0 1 1 20 11.5z"/></svg>';
const ICONE_TEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
const ICONE_LOCAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>';

const LINHAS_MINIMAS = 6;

const NOMES_DO_EVENTO = {
  criado: 'Orçamento criado pela oficina',
  enviado: 'Link mandado ao cliente',
  aberto: 'Cliente abriu o link',
  assinado: 'Cliente assinou',
  novaVersao: 'Nova versão aberta',
};

function horaCompleta(iso) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
}

// Segunda pagina: a prova da assinatura, como os servicos de assinatura eletronica entregam
async function comprovanteHtml(os, of) {
  const a = os.assinatura;
  const atual = await sha256(c.textoParaAssinar(os, of));
  const confere = atual === a.hash;
  const trilha = (os.historico || []).filter((e) => NOMES_DO_EVENTO[e.evento]);
  return `
  <section class="fl-comprovante" aria-labelledby="h-comprovante">
    <h2 id="h-comprovante">Comprovante de assinatura eletrônica</h2>
    <p class="fl-comp__doc">${os.situacao === 'os' ? 'Ordem de serviço' : 'Orçamento'} nº ${os.numero}${os.versao > 1 ? ` (versão ${os.versao})` : ''} · ${esc(of.nome)}${of.documento ? ` · CNPJ ${esc(of.documento)}` : ''}</p>
    <div class="fl-comp__selo ${confere ? 'ok' : 'erro'}">
      ${confere ? 'O conteúdo deste documento é o mesmo que foi assinado.' : 'Atenção: o conteúdo mudou depois da assinatura. O código não confere.'}
    </div>
    <table class="fl-comp__dados">
      <tr><th>Assinado por</th><td>${esc(a.nome)}${a.cpf ? ` · CPF ${esc(a.cpf)}` : ''}</td></tr>
      <tr><th>Quando</th><td>${horaCompleta(a.quando)}${a.fuso ? ` (${esc(a.fuso)})` : ''}${a.horaDe === 'aparelho' ? ' · hora do aparelho' : ' · hora do servidor'}</td></tr>
      <tr><th>Como</th><td>${a.meio === 'oficina' ? 'Assinatura com o dedo no aparelho da oficina, com o cliente presente' : `Assinatura com o dedo pelo link pessoal mandado ao WhatsApp ${esc(os.cliente.telefone || '')}`}</td></tr>
      <tr><th>Aparelho</th><td>${esc(aparelhoCurto(a.aparelho))}${a.tela ? ` · tela ${esc(a.tela)}` : ''}${a.ip ? ` · IP ${esc(a.ip)}` : ''}</td></tr>
      ${a.aceite ? `<tr><th>Aceite marcado</th><td>“${esc(a.aceite)}”</td></tr>` : ''}
      <tr><th>Código SHA-256</th><td class="fl-codigo">${esc(a.hash)}</td></tr>
    </table>
    ${trilha.length ? `<h3>Trilha de auditoria</h3>
    <ol class="fl-comp__trilha">${trilha.map((e) => `<li><span class="num">${horaCompleta(e.quando)}</span><span>${e.evento === 'aberto' && e.meio === 'oficina' ? 'Aberto para o cliente assinar na oficina' : NOMES_DO_EVENTO[e.evento]}${e.detalhe ? ` · ${esc(e.detalhe)}` : ''}${e.aparelho ? ` · ${esc(aparelhoCurto(e.aparelho))}` : ''}${e.ip ? ` · IP ${esc(e.ip)}` : ''}</span></li>`).join('')}</ol>` : ''}
    <p class="fl-comp__lei">${esc(c.BASE_LEGAL)}</p>
  </section>`;
}

export async function folhaHtml(os, of) {
  const t = c.totais(os);
  const termo = c.termoDeAutorizacao(os, of);
  const a = os.assinatura;
  const ehOS = os.situacao === 'os';
  const linhas = os.itens.map((i, n) => `
      <tr>
        <td class="fl-n num">${n + 1}</td>
        <td>${esc(i.descricao)}${i.doCliente ? '<small>Peça trazida pelo cliente · sem garantia</small>' : i.garantiaDias != null ? `<small>Garantia: ${c.textoDaGarantia(i.garantiaDias)}</small>` : ''}</td>
        <td class="fl-qtd num">${i.qtd}</td>
        <td class="fl-valor num">${c.dinheiro(i.valor)}</td>
      </tr>`).join('');
  const vazias = Math.max(0, LINHAS_MINIMAS - os.itens.length);
  const conferir = a ? a.hash : await sha256(c.textoParaAssinar(os, of));
  const numero = String(os.numero).padStart(4, '0');

  return `
  <article class="folha" aria-label="${ehOS ? 'Ordem de serviço' : 'Orçamento'} nº ${os.numero}">
    <header class="fl-topo">
      <div class="fl-logo">
        ${marcaSvg('fl-logo__marca')}
        <div>
          <div class="fl-logo__nome">${nomeDaLogo(of.nome)}</div>
          <div class="fl-logo__sub">${esc(of.subtitulo || '')}</div>
        </div>
      </div>
      <div class="fl-doc">
        <div class="fl-doc__tipo">${ehOS ? 'Ordem de serviço' : 'Orçamento'}</div>
        <div class="fl-doc__num num">Nº ${numero}${os.versao > 1 ? `<small> v${os.versao}</small>` : ''}</div>
        <div class="fl-doc__data">${c.dataCurta(os.data)}${ehOS ? '' : ` · vale até ${c.dataCurta(c.validadeDoOrcamento(os))}`}</div>
      </div>
    </header>

    <div class="fl-contato">
      ${of.whatsapp ? `<span>${ICONE_ZAP}${esc(of.whatsapp)}</span>` : ''}
      ${of.telefone ? `<span>${ICONE_TEL}${esc(of.telefone)}</span>` : ''}
      ${of.endereco ? `<span>${ICONE_LOCAL}${esc(of.endereco)}</span>` : ''}
    </div>

    <div class="fl-quem">
      <section class="fl-caixa">
        <h3>Cliente</h3>
        <p class="fl-forte">${esc(os.cliente.nome) || '&nbsp;'}</p>
        <p>${esc(os.cliente.telefone) || '&nbsp;'}</p>
        ${os.cliente.cpf ? `<p class="num">CPF ${esc(os.cliente.cpf)}</p>` : ''}
      </section>
      <section class="fl-caixa fl-caixa--carro">
        <h3>Veículo</h3>
        <p class="fl-forte">${esc(os.veiculo.modelo) || '&nbsp;'}</p>
        <div class="fl-carro">
          ${os.veiculo.placa ? `<span class="placa"><span>${esc(os.veiculo.placa)}</span></span>` : ''}
          ${os.veiculo.km ? `<span class="num">${esc(os.veiculo.km)} km</span>` : ''}
        </div>
      </section>
    </div>

    <table class="fl-tabela">
      <thead><tr><th class="fl-n">#</th><th>Peças e serviços</th><th class="fl-qtd">Qtd</th><th class="fl-valor">Valor</th></tr></thead>
      <tbody>${linhas}${'<tr class="fl-vazia"><td></td><td></td><td></td><td></td></tr>'.repeat(vazias)}</tbody>
    </table>

    <div class="fl-meio">
      <section class="fl-termo">
        <h3>${a ? 'O que o cliente autorizou' : 'Ao assinar, o cliente autoriza'}</h3>
        <ul>${termo.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
        ${os.observacoes ? `<p class="fl-obs"><b>Observações:</b> ${esc(os.observacoes)}</p>` : ''}
      </section>
      <div class="fl-totais">
        <div><span>Peças</span><span class="num">${c.dinheiro(t.pecas)}</span></div>
        <div><span>Mão de obra</span><span class="num">${c.dinheiro(t.mao)}</span></div>
        ${t.desconto ? `<div><span>Desconto</span><span class="num">− ${c.dinheiro(t.desconto)}</span></div>` : ''}
        <div class="fl-total"><span>Total</span><span class="num">${c.dinheiro(t.total)}</span></div>
      </div>
    </div>

    <div class="fl-assinaturas">
      <div class="fl-assina">
        <div class="fl-assina__img">${a ? `<img src="${esc(a.imagem)}" alt="Assinatura de ${esc(a.nome)}">` : ''}</div>
        <div class="fl-assina__linha">${a ? `${esc(a.nome)} · ${c.dataCurta(a.quando)}` : 'Assinatura do cliente'}</div>
        <div class="fl-assina__papel">${a ? 'Aprovado pelo cliente' : 'Cliente'}</div>
      </div>
      <div class="fl-assina fl-assina--oficina">
        <div class="fl-assina__img">${marcaSvg('fl-assina__marca')}</div>
        <div class="fl-assina__linha">${esc(of.nome)}${of.documento ? ` · CNPJ ${esc(of.documento)}` : ''}</div>
        <div class="fl-assina__papel">Oficina${of.marcas ? ` · ${esc(of.marcas)}` : ''}</div>
      </div>
    </div>


    <footer class="fl-rodape">
      ${a ? `<p><b>Assinado eletronicamente</b> por ${esc(a.nome)} em ${quando(a.quando)}, ${a.meio === 'oficina' ? 'no aparelho da oficina' : 'pelo link enviado ao WhatsApp do cliente'} (${esc(aparelhoCurto(a.aparelho))}${a.ip ? `, IP ${esc(a.ip)}` : ''}).</p>` : '<p>Orçamento ainda não aprovado. Este documento não é nota fiscal.</p>'}
      <p class="fl-codigo">Código de conferência (SHA-256): ${esc(conferir)}</p>
    </footer>
    ${a ? await comprovanteHtml(os, of) : ''}
  </article>`;
}
