// O cliente da OS: sugestoes do cadastro e preenchimento pelo nome ou pela placa.
import { buscarClientes, clientePorPlaca } from '../clientes.js';
import { esc, recado } from '../ui.js';
import { limparErro } from '../telas/comum.js';
import { usarCarro } from './carro.js';
import { agendarSalvar, atual } from './estado.js';
import { clienteLigadoHtml } from './html-carro-cliente.js';

export function preencherCliente(cli) {
  const { os } = atual;
  os.clienteId = cli.id;
  os.cliente = { nome: cli.nome, telefone: cli.telefone || '', cpf: cli.cpf || '' };
  for (const [id, v] of [['cliente', cli.nome], ['telefone', cli.telefone], ['cpf', cli.cpf]]) {
    const el = document.getElementById(id);
    el.value = v || '';
    limparErro(el);
  }
  document.getElementById('cliente-ligado').innerHTML = clienteLigadoHtml(os, atual.clientes);
  agendarSalvar();
}

export function escolherCliente(id) {
  const { os, clientes } = atual;
  const cli = clientes.find((x) => x.id === id);
  if (!cli) return;
  esconderClientes();
  preencherCliente(cli);
  const semCarro = !os.veiculo.placa && !os.veiculo.modelo;
  if (semCarro && cli.carros.length === 1) usarCarro(cli.carros[0]);
  recado(cli.carros.length > 1 && semCarro ? `${cli.nome}: escolha qual carro` : cli.nome);
}

export function mostrarClientes(texto) {
  const lista = document.getElementById('sug-cliente');
  const achados = buscarClientes(atual.clientes, texto);
  const input = document.getElementById('cliente');
  if (!achados.length) { esconderClientes(); return; }
  lista.innerHTML = achados.map((cl) => `<li role="option" data-cli="${cl.id}" aria-selected="false">
    <span><b>${esc(cl.nome)}</b><small>${esc([cl.telefone, cl.carros.map((k) => k.placa || k.modeloBase || k.modelo).filter(Boolean).join(', ')].filter(Boolean).join(' · '))}</small></span></li>`).join('');
  lista.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

export function esconderClientes() {
  const lista = document.getElementById('sug-cliente');
  if (!lista || lista.hidden) return;
  lista.hidden = true;
  document.getElementById('cliente')?.setAttribute('aria-expanded', 'false');
}

// A placa ja e de um cliente cadastrado: preenche os dois
export function tentarPlaca() {
  const { os, clientes } = atual;
  if (os.cliente.nome.trim()) return;
  const achado = clientePorPlaca(clientes, os.veiculo.placa);
  if (!achado) return;
  preencherCliente(achado.cliente);
  usarCarro(achado.carro);
  if (achado.carro.km) document.getElementById('km').placeholder = `última: ${achado.carro.km}`;
  recado(`${achado.carro.modeloBase || achado.carro.modelo} de ${achado.cliente.nome}`, 3200);
}
