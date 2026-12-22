// O carro da OS: escolher na lista, escrever a mao e abrir ou fechar o bloco.
import { nomeDoCarro } from '../carros.js';
import { escolherCarro } from '../escolher-carro.js';
import { recado } from '../ui.js';
import { agendarSalvar, atual } from './estado.js';
import { campoDoCarro, clienteLigadoHtml, resumoCarroHtml } from './html-carro-cliente.js';

export function abrirCarro() {
  const campos = document.getElementById('carro-campos');
  if (!campos || !campos.hidden) return;
  campos.hidden = false;
  document.getElementById('resumo-carro').hidden = true;
  const b = document.getElementById('bt-carro');
  b.textContent = 'Pronto';
  b.setAttribute('aria-expanded', 'true');
}

export function fecharCarro() {
  const campos = document.getElementById('carro-campos');
  if (!campos || campos.hidden) return;
  const r = document.getElementById('resumo-carro');
  r.innerHTML = resumoCarroHtml(atual.os);
  campos.hidden = true;
  r.hidden = false;
  const b = document.getElementById('bt-carro');
  b.textContent = atual.os.assinatura ? 'Ver tudo' : 'Editar';
  b.setAttribute('aria-expanded', 'false');
}

// Volta o campo do carro para texto livre
export function escreverCarroAMao() {
  document.getElementById('campo-carro').innerHTML = campoDoCarro(atual.os.veiculo, false, true);
  document.getElementById('modelo').focus();
}

export async function abrirEscolhaDoCarro() {
  const { os, oficina } = atual;
  const r = await escolherCarro(os.veiculo, { marcasDaOficina: String(oficina.marcas || '').split(/,| e /).map((x) => x.trim()).filter(Boolean) });
  if (!r || !atual || atual.os !== os) return;
  if (r.manual) { escreverCarroAMao(); return; }
  usarCarro(r);
  recado(`${r.marca} ${r.modeloBase} ${r.ano}`);
}

// poe um carro (escolhido na lista ou do cadastro) na OS, sem apagar a placa e o KM digitados
export function usarCarro(k) {
  const { os } = atual;
  for (const campo of ['marca', 'modeloBase', 'versao', 'ano']) os.veiculo[campo] = k[campo] ?? '';
  os.veiculo.modelo = k.marca ? nomeDoCarro(k) : (k.modelo || '');
  if (k.placa) { os.veiculo.placa = k.placa; document.getElementById('placa').value = k.placa; }
  document.getElementById('campo-carro').innerHTML = campoDoCarro(os.veiculo, false);
  document.getElementById('campo-carro').classList.add('revela');
  const ligado = document.getElementById('cliente-ligado');
  if (ligado && os.clienteId) ligado.innerHTML = clienteLigadoHtml(os, atual.clientes);
  agendarSalvar();
}
