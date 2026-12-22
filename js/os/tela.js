// Abre a OS na etapa 'pecas' (carro, pecas, valores) ou 'fechar' (pagamento, prazo, mandar).
import { html, tituloDa } from '../telas/comum.js';
import { abrirOS } from './estado.js';
import { etapaFechar } from './etapa-fechar.js';
import { etapaPecas } from './etapa-pecas.js';
import { ligarEventos } from './eventos.js';
import { esquecerItemAberto } from './itens.js';
import { mostrarOQueFalta } from './mandar.js';
import { atualizarTotais, esquecerTotal } from './totais.js';

export async function telaOS(id, etapa = 'pecas') {
  const aberta = await abrirOS(id);
  if (!aberta) { location.hash = '#/'; return; }
  const { os, oficina, clientes } = aberta;
  const travado = !!os.assinatura;
  esquecerItemAberto();
  esquecerTotal();
  document.title = `${tituloDa(os)} · ${oficina.nome}`;
  if (etapa === 'fechar') etapaFechar(os, travado);
  else etapaPecas(os, travado, clientes);
  atualizarTotais();
  ligarEventos({ reabrir });
  if (etapa !== 'fechar') mostrarOQueFalta();
}

// Desenha a mesma OS de novo, sem a animacao de troca de tela
function reabrir(id, etapa) {
  html.dataset.direcao = 'nada';
  return telaOS(id, etapa);
}
