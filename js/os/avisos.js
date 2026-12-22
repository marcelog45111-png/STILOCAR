// Os avisos do topo da OS: assinada, vencida ou ja mandada.
import * as c from '../conta.js';
import { provaHtml } from '../folha.js';

export function avisosDaOS(os, travado) {
  const vencido = c.orcamentoVencido(os);
  return (travado ? provaHtml(os) : '')
    + (!travado && vencido ? `<p class="aviso aviso--erro">Este orçamento venceu em ${c.dataCurta(c.validadeDoOrcamento(os))}. Mude a data para hoje antes de mandar de novo.</p>` : '')
    + (!travado && os.enviadoEm && !vencido ? `<p class="aviso">Mandado para o cliente em ${new Date(os.enviadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Se mudar algo, mande de novo.</p>` : '');
}
