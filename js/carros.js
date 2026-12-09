// Marcas, modelos e versoes da tabela FIPE (data/carros.json), no jeito do Mercado Livre:
// marca -> modelo -> ano -> versao. Puro: recebe os dados ja lidos.
import { normalizar } from './conta.js';

const NOMES_DE_MARCA = {
  'GM - Chevrolet': 'Chevrolet', 'VW - VolksWagen': 'Volkswagen', 'Kia Motors': 'Kia',
  'Caoa Chery/Chery': 'Chery', 'Caoa Chery': 'Caoa Chery', 'GREAT WALL': 'Great Wall',
  'ASTON MARTIN': 'Aston Martin', 'LAMBORGHINI': 'Lamborghini', 'SSANGYONG': 'SsangYong',
  'GEELY': 'Geely', 'LIFAN': 'Lifan', 'JINBEI': 'Jinbei', 'HAFEI': 'Hafei', 'CHANGAN': 'Changan',
  'CHANA': 'Chana', 'SHINERAY': 'Shineray', 'FOTON': 'Foton', 'IVECO': 'Iveco', 'Mclaren': 'McLaren',
};

// As que mais aparecem numa oficina no Brasil (a oficina pode por as dela na frente)
export const MARCAS_COMUNS = ['Chevrolet', 'Volkswagen', 'Fiat', 'Renault', 'Peugeot', 'Citroën', 'Ford',
  'Toyota', 'Hyundai', 'Honda', 'Jeep', 'Nissan'];

// Palavras que formam o nome do modelo com a seguinte ("Grand Siena", "Range Rover", "Classe A")
const EMENDA = new Set(['grand', 'new', 'nova', 'novo', 'range', 'classe', 'santa', 'space', 'gran', 'town', 'land']);

export const nomeDaMarca = (fipe) => NOMES_DE_MARCA[fipe] || fipe;

function capitalizar(p) {
  // "SANDERO" -> "Sandero"; "S10", "ID.4", "up!", "e-208" ficam como estao
  if (/^[A-ZÀ-Ý]{4,}$/.test(p)) return p[0] + p.slice(1).toLowerCase();
  return p;
}

export function baseDoModelo(versao) {
  const partes = String(versao).replace(/\//g, ' ').split(/\s+/).filter(Boolean);
  const n = EMENDA.has(partes[0]?.toLowerCase()) && partes[1] ? 2 : 1;
  return partes.slice(0, n).map(capitalizar).join(' ');
}

// O que vem depois do nome do modelo: "2008 Allure 1.6 Flex 16V 5p Aut." -> "Allure 1.6 Flex 16V 5p Aut."
export function restoDaVersao(versao, base) {
  const v = String(versao).replace(/\s+/g, ' ').trim();
  const n = base.split(' ').length;
  // HATCH ACTIV vira Hatch Activ; siglas curtas (TB, 12V, LTZ) ficam
  return (v.split(' ').slice(n).join(' ').replace(/^\/\s*/, '') || v).split(' ').map(capitalizar).join(' ');
}

export function montarIndice(dados) {
  const marcas = dados.marcas.map((m) => {
    const modelos = new Map();
    for (const v of m.versoes) {
      const base = baseDoModelo(v);
      const chave = normalizar(base);
      if (!modelos.has(chave)) modelos.set(chave, { nome: base, versoes: [] });
      modelos.get(chave).versoes.push(v);
    }
    return {
      nome: nomeDaMarca(m.marca),
      fipe: m.marca,
      anos: m.anos,
      modelos: [...modelos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })),
    };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return { marcas, porNome: new Map(marcas.map((m) => [normalizar(m.nome), m])) };
}

export const acharMarca = (indice, nome) => indice.porNome.get(normalizar(nome)) || null;

export function acharModelo(marca, nome) {
  return marca?.modelos.find((m) => normalizar(m.nome) === normalizar(nome)) || null;
}

// Busca de uma vez so: "onix" acha Chevrolet Onix; "peugeot 2008" acha o modelo; "ren" acha a marca
export function buscar(indice, texto, max = 12) {
  const q = normalizar(texto);
  if (!q) return [];
  const palavras = q.split(' ');
  const achados = [];
  for (const m of indice.marcas) {
    const nm = normalizar(m.nome);
    if (palavras.every((p) => nm.includes(p))) achados.push({ tipo: 'marca', marca: m, peso: nm.startsWith(q) ? 0 : 1 });
    for (const mod of m.modelos) {
      const alvo = `${nm} ${normalizar(mod.nome)}`;
      if (palavras.every((p) => alvo.includes(p)) && !palavras.every((p) => nm.includes(p))) {
        const comeca = normalizar(mod.nome).startsWith(palavras[palavras.length - 1]);
        achados.push({ tipo: 'modelo', marca: m, modelo: mod, peso: comeca ? 2 : 3 });
      }
    }
  }
  return achados.sort((a, b) => a.peso - b.peso || a.marca.nome.localeCompare(b.marca.nome)).slice(0, max);
}

export function anosDaMarca(marca, hoje = new Date()) {
  const fim = Math.min(marca?.anos?.[1] ?? hoje.getFullYear() + 1, hoje.getFullYear() + 1);
  const inicio = marca?.anos?.[0] ?? 1980;
  const lista = [];
  for (let a = fim; a >= inicio; a--) lista.push(a);
  return lista;
}

// O texto que vai para a OS, a folha e a assinatura
export function nomeDoCarro(v = {}) {
  if (!v.marca) return v.modelo || '';
  const versao = v.versao && v.modeloBase ? restoDaVersao(v.versao, v.modeloBase) : v.versao;
  return [v.marca, v.modeloBase, v.ano, versao].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}
