// A consulta de placa, sem tela nem rede: le o texto da pagina do Placa FIPE e devolve so o que a OS usa.
// O mesmo arquivo roda no servidor do PC (ferramentas/placa.mjs) e no celular.
import { normalizar } from './conta.js';
import { baseDoModelo, acharMarca } from './carros.js';

export const limparPlaca = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

// Antiga ABC1234 ou Mercosul ABC1D23
export const placaValida = (t) => /^[A-Z]{3}\d[A-Z\d]\d{2}$/.test(limparPlaca(t));

export function linkPlacaFipe(t) {
  const p = limparPlaca(t);
  return placaValida(p) ? `https://placafipe.com/placa/${p}` : null;
}

// O site escreve a marca de varios jeitos; aqui vira o nome da tabela FIPE do app
const APELIDOS_DE_MARCA = {
  vw: 'Volkswagen', 'vw - volkswagen': 'Volkswagen', volkswagen: 'Volkswagen',
  gm: 'Chevrolet', 'gm - chevrolet': 'Chevrolet', chevrolet: 'Chevrolet', chev: 'Chevrolet',
  citroen: 'Citroën', 'mercedes benz': 'Mercedes-Benz', 'm.benz': 'Mercedes-Benz', mbenz: 'Mercedes-Benz',
  'land rover': 'Land Rover', 'kia motors': 'Kia', 'caoa chery': 'Caoa Chery', chery: 'Chery',
  'great wall': 'Great Wall', 'mini': 'MINI', bmw: 'BMW', jac: 'JAC', byd: 'BYD', gwm: 'GWM', ram: 'RAM',
};

const SIGLAS = new Set(['hr', 'hrv', 'suv', 'abs', 'gti', 'gts', 'gli', 'gt', 'tsi', 'mpi', 'tdi', 'mpfi', 'dohc', 'sohc', 'cvt', 'thp', 'ltz', 'lt', 'ls', 'xei', 'gli', 'srv']);

// "SAO JOSE DOS CAMPOS" -> "Sao Jose Dos Campos"; CG, HB20, S10, HR-V ficam como estao
export function tituloCase(s) {
  return String(s || '').trim().split(/(\s+)/).map((parte) => {
    if (!parte || /^\s+$/.test(parte)) return parte;
    const nucleo = parte.replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
    if (nucleo && nucleo === nucleo.toUpperCase() && (/\d/.test(nucleo) || nucleo.length <= 2 || SIGLAS.has(nucleo.toLowerCase()))) return parte;
    return parte.toLowerCase().replace(/(^|[-/.])([a-zà-ú])/g, (_, a, b) => a + b.toUpperCase());
  }).join('');
}

/**
 * Le o texto visivel da pagina (titulo na primeira linha) e diz em que pe esta:
 * { situacao: 'carregando' | 'bloqueado' | 'naoEncontrada' | 'ok', lido? }
 */
export function lerPaginaDaPlaca(texto) {
  const t = String(texto || '');
  if (/Just a moment|Um momento|You have been blocked|Verifying you are human|Verificando se você é humano/i.test(t)) return { situacao: 'bloqueado' };
  if (/N[ãa]o encontramos a placa|placa .{0,12}n[ãa]o encontrada/i.test(t)) return { situacao: 'naoEncontrada' };
  const linhas = t.split('\n').map((l) => l.trim());
  // No site o rotulo vem numa linha e o valor na seguinte: "Marca" / "PEUGEOT"
  const depois = (rotulo) => {
    const i = linhas.indexOf(rotulo);
    return i >= 0 ? (linhas[i + 1] || '') : '';
  };
  const marca = depois('Marca');
  const modelo = depois('Modelo');
  if (!marca && !modelo) return { situacao: 'carregando' };

  // Tabela FIPE: "Código FIPE<tab>Modelo<tab>Valor" e depois "024213-6<tab>2008 Griffe 1.6 Flex 16V 5p Aut.<tab>R$ 53.853,00"
  const fipe = [];
  const iCab = linhas.findIndex((l) => /^Código FIPE\t/i.test(l));
  if (iCab >= 0) {
    for (let j = iCab + 1; j < linhas.length; j++) {
      const cels = linhas[j].split('\t').map((c) => c.trim());
      if (cels.length < 2 || !/^\d{6}-\d$/.test(cels[0])) break;
      fipe.push(cels[1]);
    }
  }

  return {
    situacao: 'ok',
    lido: {
      marca, modelo, generico: depois('Genérico'),
      ano: depois('Ano'), anoModelo: depois('Ano Modelo'),
      cor: depois('Cor'), combustivel: depois('Combustível'), cilindrada: depois('Cilindrada'),
      uf: depois('UF'), municipio: depois('Município'), fipe,
    },
  };
}

const palavras = (s) => normalizar(s).replace(/[^a-z0-9.]+/g, ' ').trim().split(' ').filter(Boolean);
const ehAut = (ps) => ps.some((p) => /^(at|aut\.?|automatico|automatica|cvt|tiptronic|dsg)$/.test(p));
const ehMec = (ps) => ps.some((p) => /^(mt|mec\.?|manual)$/.test(p));
const ehTurbo = (ps) => ps.some((p) => /^(turbo|tb|thp|tsi|tfsi)$/.test(p));

/**
 * Das versoes da tabela FIPE que o site lista para a placa, a que mais combina com o modelo do documento.
 * O site poe na frente versoes de outros modelos da marca (um 3008 para um 2008): o nome do modelo tem
 * que bater, senao nenhuma serve.
 */
export function escolherVersaoFipe(lido) {
  const doc = palavras(lido.modelo || lido.generico);
  if (!doc.length || !lido.fipe?.length) return '';
  const litros = (() => {
    const cc = Number(String(lido.cilindrada || '').replace(/\D/g, ''));
    return cc >= 600 && cc <= 9000 ? (Math.round(cc / 100) / 10).toFixed(1) : '';
  })();
  const comb = normalizar(lido.combustivel);
  let melhor = '';
  let nota = -Infinity;
  for (const versao of lido.fipe) {
    const v = palavras(versao);
    if (normalizar(baseDoModelo(versao)).split(' ')[0] !== doc[0]) continue;
    let n = 10;
    for (const p of doc.slice(1)) if (p.length > 1 && v.includes(p)) n += 2;
    if (ehAut(doc)) n += ehAut(v) ? 3 : ehMec(v) ? -3 : 0;
    if (ehMec(doc)) n += ehMec(v) ? 3 : ehAut(v) ? -3 : 0;
    if (litros) n += v.includes(litros) ? 2 : v.some((p) => /^\d\.\d$/.test(p)) ? -2 : 0;
    if (ehTurbo(doc)) n += ehTurbo(v) ? 2 : -1; else if (ehTurbo(v)) n -= 1;
    if (/alcool|gasolina|flex/.test(comb) && comb.includes('/')) n += v.includes('flex') ? 1 : 0;
    if (comb.includes('diesel')) n += v.includes('diesel') ? 2 : -2;
    if (n > nota) { nota = n; melhor = versao; }
  }
  return melhor;
}

export function nomeDaMarcaDaPlaca(marca, indice) {
  const n = normalizar(marca);
  if (!n) return '';
  const apelido = APELIDOS_DE_MARCA[n];
  if (indice) {
    const m = acharMarca(indice, apelido || marca) || acharMarca(indice, tituloCase(marca));
    if (m) return m.nome;
  }
  return apelido || tituloCase(marca);
}

/** O que a OS guarda, no mesmo jeito da escolha pela tabela FIPE do app (marca, modelo, ano, versao). */
export function dadosParaOS(placa, lido, indice = null) {
  const versao = escolherVersaoFipe(lido);
  const doDocumento = tituloCase(lido.modelo || lido.generico || '');
  return {
    placa: limparPlaca(placa),
    marca: nomeDaMarcaDaPlaca(lido.marca, indice),
    modeloBase: versao ? baseDoModelo(versao) : baseDoModelo(doDocumento),
    ano: Number(lido.anoModelo || lido.ano) || null,
    versao,
    modeloDoDocumento: doDocumento,
    cor: tituloCase(lido.cor),
    combustivel: tituloCase(lido.combustivel),
    municipio: tituloCase(lido.municipio),
    uf: String(lido.uf || '').toUpperCase(),
  };
}
