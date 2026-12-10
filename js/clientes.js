// Clientes da oficina: CPF, busca e o cadastro que se monta sozinho a cada orcamento. Puro.
import { normalizar, formatarPlaca } from './conta.js';
import { uuid } from './seguro.js';

const digitos = (t) => String(t || '').replace(/\D/g, '');

export function formatarCpf(t) {
  const d = digitos(t).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

// Digitos verificadores da Receita (modulo 11); recusa 000.000.000-00 e iguais
export function cpfValido(t) {
  const d = digitos(t);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(d[n])) return false;
  }
  return true;
}

export const mesmoCpf = (a, b) => digitos(a).length === 11 && digitos(a) === digitos(b);
const mesmoTelefone = (a, b) => digitos(a).length >= 10 && digitos(a).slice(-9) === digitos(b).slice(-9);
const placaLimpa = (p) => normalizar(p).replace(/[^a-z0-9]/g, '');

export function novoCliente(agora = new Date()) {
  return { id: uuid(), nome: '', telefone: '', cpf: '', carros: [], criadoEm: agora.toISOString(), alteradoEm: agora.toISOString() };
}

// Qual cliente ja cadastrado e o desta OS: pelo id, pelo CPF, pelo telefone, pela placa
export function acharClienteDaOS(clientes, os) {
  const c = os.cliente || {};
  return (os.clienteId && clientes.find((x) => x.id === os.clienteId))
    || (c.cpf && clientes.find((x) => mesmoCpf(x.cpf, c.cpf)))
    || (c.telefone && clientes.find((x) => mesmoTelefone(x.telefone, c.telefone)))
    || (os.veiculo?.placa && clientePorPlaca(clientes, os.veiculo.placa)?.cliente)
    || null;
}

export function clientePorPlaca(clientes, placa) {
  const p = placaLimpa(placa);
  if (p.length < 7) return null;
  for (const cliente of clientes) {
    const carro = cliente.carros.find((k) => placaLimpa(k.placa) === p);
    if (carro) return { cliente, carro };
  }
  return null;
}

const CAMPOS_DO_CARRO = ['marca', 'modeloBase', 'versao', 'ano', 'modelo', 'placa', 'km'];

// Junta o que a OS sabe ao cadastro (sem apagar o que ja havia: campo vazio na OS nao limpa o cadastro)
export function juntarNoCliente(cliente, os, agora = new Date()) {
  const c = os.cliente || {};
  const novo = { ...cliente, carros: cliente.carros.map((k) => ({ ...k })) };
  for (const k of ['nome', 'telefone', 'cpf']) if (String(c[k] || '').trim()) novo[k] = c[k].trim();
  const v = os.veiculo || {};
  if (v.placa || v.modelo) {
    const carro = Object.fromEntries(CAMPOS_DO_CARRO.filter((k) => String(v[k] ?? '').trim()).map((k) => [k, v[k]]));
    const i = novo.carros.findIndex((k) => (v.placa && placaLimpa(k.placa) === placaLimpa(v.placa))
      || (!v.placa && !k.placa && normalizar(k.modelo) === normalizar(v.modelo)));
    if (i >= 0) novo.carros[i] = { ...novo.carros[i], ...carro };
    else novo.carros.push(carro);
  }
  novo.alteradoEm = agora.toISOString();
  return novo;
}

export function buscarClientes(clientes, texto, max = 6) {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const d = digitos(texto);
  return clientes.map((c) => {
    const nome = normalizar(c.nome);
    const placas = c.carros.map((k) => placaLimpa(k.placa)).join(' ');
    let peso = -1;
    if (nome.startsWith(q)) peso = 0;
    else if (nome.split(' ').some((p) => p.startsWith(q))) peso = 1;
    else if (q.split(' ').every((p) => nome.includes(p))) peso = 2;
    else if (d.length >= 4 && (digitos(c.telefone).includes(d) || digitos(c.cpf).startsWith(d))) peso = 3;
    else if (placaLimpa(texto).length >= 3 && placas.includes(placaLimpa(texto))) peso = 3;
    return { c, peso };
  }).filter((x) => x.peso >= 0).sort((a, b) => a.peso - b.peso || a.c.nome.localeCompare(b.c.nome, 'pt-BR')).slice(0, max).map((x) => x.c);
}

// Numeros do cliente na oficina: quantas vezes veio, quanto gastou, ultima visita
export function historicoDoCliente(cliente, ordens, totalDe) {
  const dele = ordens.filter((o) => o.clienteId === cliente.id).sort((a, b) => b.data.localeCompare(a.data));
  const aprovadas = dele.filter((o) => o.situacao === 'os');
  return {
    ordens: dele,
    visitas: aprovadas.length,
    gasto: aprovadas.reduce((s, o) => s + totalDe(o), 0),
    ultima: dele[0]?.data || null,
  };
}

export const placaFormatada = formatarPlaca;
