// A lupa da placa: consulta o servidor (ou o que ja foi consultado) e preenche o carro.
import { clientePorPlaca } from '../clientes.js';
import { recado } from '../ui.js';
import { preencherCliente } from './cliente.js';
import { agendarSalvar, atual } from './estado.js';
import { campoDoCarro } from './html-carro-cliente.js';

const VALIDADE_PLACA = 60 * 24 * 60 * 60 * 1000; // 60 dias

// Guarda a consulta no próprio celular: placa repetida não gasta internet.
function lerCachePlaca(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return null;
    const { quando, dados } = JSON.parse(bruto);
    if (!quando || !dados || Date.now() - quando > VALIDADE_PLACA) { localStorage.removeItem(chave); return null; }
    return dados;
  } catch { return null; }
}

function gravarCachePlaca(chave, dados) {
  try { localStorage.setItem(chave, JSON.stringify({ quando: Date.now(), dados })); } catch { /* sem espaço */ }
}

// Consulta a placa em segundo plano (scraper placafipe.com via servidor local)
// e preenche os dados do veículo automaticamente.
export async function buscarPlaca() {
  const { os, clientes } = atual || {};
  if (!os || os.assinatura) return;
  const placa = String(os.veiculo.placa || '').trim();
  const limpa = placa.replace(/[^A-Za-z0-9]/g, '');
  if (limpa.length < 7) { recado('Digite a placa completa primeiro.'); document.getElementById('placa')?.focus(); return; }

  const botao = document.getElementById('buscar-placa');
  const dica = document.getElementById('dica-placa');
  if (botao) { botao.disabled = true; botao.classList.add('girando'); botao.setAttribute('aria-busy', 'true'); }
  const chave = `stilocar:placa:${limpa.toUpperCase()}`;
  try {
    // Placa já consultada neste celular: usa o que está salvo e nem vai na rede.
    let d = lerCachePlaca(chave);
    if (!d) {
      if (dica) dica.textContent = 'Buscando dados da placa…';
      recado('Buscando placa…', 2000);
      if (navigator.onLine === false) throw new Error('Sem internet agora. Preencha o carro manualmente.');
      const ctrl = new AbortController();
      const limite = setTimeout(() => ctrl.abort(), 45000);
      try {
        const r = await fetch(`api/placa/${encodeURIComponent(limpa)}`, { cache: 'no-store', signal: ctrl.signal });
        if (r.status === 404) throw new Error('A busca de placa precisa do servidor local. No celular, abra o endereço mostrado no PC (ex.: http://192.168.x.x:8640).');
        const corpo = await r.json().catch(() => ({}));
        if (!r.ok || !corpo?.ok) throw new Error(corpo?.erro || 'Não foi possível consultar a placa.');
        d = corpo.dados;
      } finally {
        clearTimeout(limite);
      }
      if (!d || (!d.marca && !d.modeloBase)) throw new Error('Placa não encontrada.');
      gravarCachePlaca(chave, d);
    }

    const v = os.veiculo;
    const temCarro = !!(v.modelo && v.modelo.trim());
    if (temCarro && v.marca) {
      if (!v.cor && d.cor) v.cor = d.cor;
      if (!v.combustivel && d.combustivel) v.combustivel = d.combustivel;
      if (!v.versao && d.versao) v.versao = d.versao;
    } else {
      v.marca = d.marca || v.marca || '';
      v.modeloBase = d.modeloBase || v.modeloBase || '';
      v.ano = d.ano || v.ano || null;
      v.versao = d.versao || v.versao || '';
      v.modelo = [v.marca, v.modeloBase, v.ano].filter(Boolean).join(' ');
      v.cor = d.cor || v.cor || '';
      v.combustivel = d.combustivel || v.combustivel || '';
      v.municipio = d.municipio || '';
      v.uf = d.uf || '';
    }

    document.getElementById('campo-carro').innerHTML = campoDoCarro(v, false);
    document.getElementById('campo-carro').classList.add('revela');
    agendarSalvar();

    const achado = clientePorPlaca(clientes, v.placa);
    if (achado && !os.cliente.nome.trim()) { preencherCliente(achado.cliente); }

    const resumo = [d.marca, d.modeloBase, d.ano].filter(Boolean).join(' ');
    recado(resumo ? `Encontrado: ${resumo}` : 'Dados da placa preenchidos.', 3200);
    if (dica) dica.textContent = [d.cor, d.combustivel, d.municipio && d.uf ? `${d.municipio}/${d.uf}` : ''].filter(Boolean).join(' · ') || 'Dados puxados pela placa.';
  } catch (e) {
    console.error('buscarPlaca', e);
    if (e?.name === 'AbortError') e = new Error('A consulta demorou. Tente de novo.');
    if (dica) dica.textContent = 'Não deu para puxar a placa. Confira o número ou preencha o carro manualmente.';
    recado(e.message || 'Não deu para consultar a placa.', 4200);
  } finally {
    const b = document.getElementById('buscar-placa');
    if (b) { b.disabled = false; b.classList.remove('girando'); b.removeAttribute('aria-busy'); }
  }
}
