// Lista de clientes, com busca por nome, telefone, CPF ou placa.
import { banco } from '../dados.js';
import * as c from '../conta.js';
import { buscarClientes, historicoDoCliente, novoCliente } from '../clientes.js';
import { ICONE, esc } from '../ui.js';
import { app } from './comum.js';

let buscaClientes = '';

export async function telaClientes() {
  const [clientes, ordens] = await Promise.all([banco.clientes(), banco.listar()]);
  document.title = 'Clientes';
  const total = (o) => c.totais(o).total;
  app.innerHTML = `
  <div class="tela">
    <header class="topo">
      <a class="btn btn--icone" href="#/" aria-label="Voltar para o início">${ICONE.voltar}</a>
      <span class="topo__titulo">Clientes</span>
      <span class="rotulo num" style="padding-right:12px">${clientes.length}</span>
    </header>
    <main class="pagina">
      <label class="sr" for="busca-cli">Buscar cliente por nome, telefone, CPF ou placa</label>
      <input class="entrada" id="busca-cli" type="search" placeholder="Nome, telefone, CPF ou placa" value="${esc(buscaClientes)}" autocomplete="off">
      <div class="lista" id="lista-cli" style="margin-top:12px"></div>
    </main>
  </div>
  <nav class="barra" aria-label="Ações"><div class="barra__dentro">
    <button type="button" class="btn btn--primary" id="novo-cli">${ICONE.mais} Cadastrar cliente</button>
  </div></nav>`;
  const desenhar = () => {
    const vis = buscaClientes.trim() ? buscarClientes(clientes, buscaClientes, 50) : [...clientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const el = document.getElementById('lista-cli');
    if (!clientes.length) {
      el.innerHTML = '<div class="vazio"><h2>Nenhum cliente ainda</h2><p>Todo cliente de orçamento entra aqui sozinho. Da próxima vez, é só digitar a placa ou o começo do nome.</p></div>';
      return;
    }
    el.innerHTML = vis.map((cl, i) => {
      const h = historicoDoCliente(cl, ordens, total);
      return `<a class="card card--cliente" href="#/cliente/${cl.id}" style="--i:${Math.min(i, 8)}">
        <div class="card__linha"><span class="card__nome">${esc(cl.nome)}</span>${h.visitas ? `<span class="selo selo--os">${h.visitas} ${h.visitas === 1 ? 'visita' : 'visitas'}</span>` : ''}</div>
        <div class="card__carro">${cl.carros.slice(0, 3).map((k) => k.placa ? `<span class="placa"><span>${esc(k.placa)}</span></span>` : `<span>${esc(k.modeloBase || k.modelo)}</span>`).join('')}
          <span>${esc(cl.telefone || '')}</span></div>
      </a>`;
    }).join('') || `<div class="vazio"><p>Ninguém com “${esc(buscaClientes)}”.</p></div>`;
  };
  desenhar();
  document.getElementById('busca-cli').oninput = (e) => { buscaClientes = e.target.value; desenhar(); };
  document.getElementById('novo-cli').onclick = async () => {
    const cl = await banco.salvarCliente({ ...novoCliente(), nome: '' });
    location.hash = `#/cliente/${cl.id}?editar`;
  };
}
