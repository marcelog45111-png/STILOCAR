// Baixa marcas e modelos de carros da tabela FIPE (API publica parallelum) e grava data/carros.json.
// Rodar de vez em quando para pegar modelos novos: node ferramentas/baixar-fipe.mjs
import { writeFile, mkdir } from 'node:fs/promises';

const BASE = 'https://parallelum.com.br/fipe/api/v1/carros';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function pegar(url, tentativas = 4) {
  for (let i = 0; i < tentativas; i++) {
    const r = await fetch(url, { headers: { 'user-agent': 'stilocar-os-build' } });
    if (r.ok) return r.json();
    await espera(1500 * (i + 1));
  }
  throw new Error(`Falhou: ${url}`);
}

const marcas = await pegar(`${BASE}/marcas`);
const saida = [];
for (const [i, m] of marcas.entries()) {
  const d = await pegar(`${BASE}/marcas/${m.codigo}/modelos`);
  const anos = (d.anos || []).map((a) => parseInt(a.codigo, 10)).filter((a) => a > 1900 && a < 2100);
  saida.push({
    marca: m.nome,
    anos: anos.length ? [Math.min(...anos), Math.max(...anos)] : null,
    versoes: [...new Set(d.modelos.map((x) => x.nome.replace(/\s+/g, ' ').trim()))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  });
  process.stdout.write(`\r${i + 1}/${marcas.length} ${m.nome}                `);
  await espera(250);
}
await mkdir('data', { recursive: true });
await writeFile('data/carros.json', JSON.stringify({ fonte: 'Tabela FIPE (parallelum.com.br)', baixadoEm: new Date().toISOString().slice(0, 10), marcas: saida }));
console.log(`\nok: ${saida.length} marcas, ${saida.reduce((s, m) => s + m.versoes.length, 0)} versões`);
