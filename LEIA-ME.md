# Stilo Car OS

Orçamento e ordem de serviço da oficina, no celular. Site estático (GitHub Pages), sem etapa de build: o que está em `js/` é o que roda.

- `npm run servir`: abre no PC e no celular da mesma rede
- `npm test`: contas, clientes, carros e leitura da fala

## Onde fica cada coisa

| Pasta ou arquivo | O que tem |
|---|---|
| `js/app.js` | Endereços (`#/os/123`) e troca de tela |
| `js/telas/` | Uma tela por arquivo: início, clientes, cliente, ajustes, folha. `comum.js` tem o que elas dividem |
| `js/os/` | A tela do orçamento/OS |
| `js/voz/` | Falar as peças |
| `js/dados.js` | O banco (hoje no próprio navegador) |
| `js/conta.js`, `clientes.js`, `carros.js`, `sistemas.js` | Regras puras, sem tela |
| `js/catalogo-pecas.js` | Nomes de peças por parte do carro |
| `js/grupo-pecas.js` | O bloco colorido de cada parte do carro e a linha de quantidade e preço (lista e voz). As cores estão no `css/app.css`, em `[data-sistema]` |
| `js/folha.js`, `assinar.js` | A folha impressa e a página que o cliente assina |

### Dentro de `js/os/`

- `estado.js`: a OS aberta (`atual`) e o salvamento automático
- `tela.js`: monta a etapa 1 (`etapa-pecas.js`) ou a 2 (`etapa-fechar.js`)
- `eventos.js`: digitar e tocar. Botão novo = `data-acao="nome"` no HTML e uma linha em `ACOES`
- `itens.js`, `sugestoes.js`, `carro.js`, `cliente.js`, `placa.js`, `totais.js`, `mandar.js`, `falar.js`: uma parte da tela cada
- `html-*.js`: só o desenho

### O caminho da voz

`microfone.js` (liga e religa) → `escuta.js` (junta os pedaços; a pausa vira vírgula) → `ler-fala.js` (texto → peças) → `folha.js` (mostra e corrige) → `os/falar.js` (põe no orçamento).

Uma fala saiu errada?

- O celular **ouviu outra palavra** ("violeta" no lugar de bieleta): acrescente em `TROCAS`, em `voz/ouvido.js`
- A peça **não se separou ou caiu no grupo errado**: acrescente o nome em `catalogo-pecas.js`
- Depois ponha a frase em `test/orcamento-por-voz.test.mjs`
