// Os numeros de Valores e da barra de baixo.
import * as c from '../conta.js';
import { rolar } from '../ui.js';
import { atual } from './estado.js';

let totalAntes = null;

export function atualizarTotais() {
  const t = c.totais(atual.os);
  rolar(document.getElementById('t-pecas'), c.dinheiro(t.pecas));
  rolar(document.getElementById('t-total'), c.dinheiro(t.total), totalAntes != null && t.total < totalAntes);
  rolar(document.getElementById('b-total'), c.dinheiro(t.total), totalAntes != null && t.total < totalAntes);
  totalAntes = t.total;
}

// Outra OS: o primeiro total aparece parado, sem rolar
export function esquecerTotal() {
  totalAntes = null;
}
