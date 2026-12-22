// App do mecanico: abre a tela do endereco (#/os/123) e fecha a anterior. O mapa dos arquivos esta no LEIA-ME.md.
import { banco } from './dados.js';
import { ligarAtualizacao } from './atualizar.js';
import { fecharOS, salvarAgora } from './os/estado.js';
import { desligarEventos } from './os/eventos.js';
import { telaOS } from './os/tela.js';
import { telaAjustes } from './telas/ajustes.js';
import { telaCliente } from './telas/cliente.js';
import { telaClientes } from './telas/clientes.js';
import { html } from './telas/comum.js';
import { telaFolha } from './telas/folha.js';
import { telaInicio } from './telas/inicio.js';
import { recado } from './ui.js';

// fundo: ir para um numero maior anima para a frente; menor, para tras
const ROTAS = {
  '': { fundo: 0, abrir: telaInicio },
  ajustes: { fundo: 1, abrir: telaAjustes },
  clientes: { fundo: 1, abrir: telaClientes },
  cliente: { fundo: 2, precisaId: true, abrir: telaCliente },
  os: { fundo: 1, precisaId: true, abrir: (id, etapa) => telaOS(id, etapa === 'fechar' ? 'fechar' : 'pecas') },
  folha: { fundo: 2, precisaId: true, abrir: telaFolha },
};

const clientesAntigos = banco.cadastrarClientesAntigos().catch(() => 0);
let fundoAntes = 0;

async function abrirTela() {
  await clientesAntigos;
  await fecharOS();
  desligarEventos();
  const [, nome = '', id, sub] = (location.hash || '#/').split('/');
  const achada = ROTAS[nome];
  const rota = achada && (id || !achada.precisaId) ? achada : ROTAS[''];
  html.dataset.direcao = rota.fundo < fundoAntes ? 'volta' : 'vai';
  fundoAntes = rota.fundo;
  window.scrollTo(0, 0);
  return rota.abrir(id, sub);
}

window.addEventListener('hashchange', abrirTela);
abrirTela();

// O celular pega a versao nova sozinho: salva antes e espera nao ter nada aberto nem sendo digitado
ligarAtualizacao({
  podeRecarregar: () => !document.querySelector('dialog[open]') && !document.activeElement?.matches?.('input, textarea, select'),
  antesDeRecarregar: salvarAgora,
  avisar: (texto) => recado(texto, 3000),
});
