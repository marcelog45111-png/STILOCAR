// As palavras que a leitura da fala reconhece, fora os nomes de pecas (esses estao no catalogo-pecas.js). Sem acento.
const palavras = (texto) => new Set(texto.trim().split(/\s+/));

export const QUANTIDADE = palavras('unidade unidades un und peca pecas pc pcs x vezes jogos pares litro litros lt');
export const DINHEIRO = palavras('reais real r$ conto contos pila pilas');
export const LIGACAO = palavras('de do da dos das');

// o numero faz parte do nome: "aro 14", "dot 4"; "60 amperes", "12 volts"
export const ANTES_DO_NUMERO_DO_NOME = palavras('aro numero n no medida ano modelo serie dot');
export const MEDIDA = palavras('amperes ampere ah mm milimetros milimetro cm polegadas polegada volts volt v watts watt graus cavalos cv');

// "amortecedor dianteiro 380, traseiro 350": o segundo e outra peca com o mesmo nome
export const LADO = palavras(`dianteiro dianteira dianteiros dianteiras traseiro traseira traseiros traseiras
  direito direita direitos direitas esquerdo esquerda esquerdos esquerdas
  superior superiores inferior inferiores interno interna internos internas externo externa externos externas`);

// tiradas das pontas do nome
export const ENCHIMENTO = palavras(`e mais tambem de do da um uma o a os as com por sai fica ficou custa custando vai valor preco
  no na que ai entao tipo reais real cada ambos ambas lado`);
export const VERBOS_DO_COMECO = palavras('trocar troca colocar coloca por botar bota poe precisa vai tem mais e tambem item');
// depois do preco nao dizem nada: "900 tudo"
export const DEPOIS_DO_PRECO = palavras('tudo junto total ao todo cada x');

// "180, nao, 190": vale o segundo. "apaga a ultima": tira a peca que acabou de entrar
export const CORRIGE = palavras('nao alias digo corrigindo melhor');
export const APAGA = palavras('apaga apagar cancela cancelar esquece');
export const A_ULTIMA = palavras('ultima ultimo essa esse isso anterior');

// "pastilha do cliente", "o cliente traz a correia", "amortecedor que o cliente trouxe"
export const ANTES_DE_CLIENTE = palavras('do da que o a pelo pela e');
export const DEPOIS_DE_CLIENTE = palavras('traz tras trouxe trazer trouxer vai mesmo ja comprou');

// Abrem o nome de uma peca mesmo fora do catalogo: o mecanico fala a lista corrida, sem preco e sem pausa
const ABRE = palavras(`filtro jogo par conjunto kit limpeza oleo correia rolamento aditivo bandeja pastilha disco lona
  amortecedor mola batente coxim bieleta pivo bucha terminal axial cremalheira vela cabo bobina bico bomba junta retentor
  tensor polia valvula sensor sonda mangueira radiador reservatorio tampa fluido embreagem plato homocinetica coifa semieixo
  cubo pneu alinhamento balanceamento geometria bateria alternador lampada palheta farol lanterna silencioso catalisador
  escapamento ponteira higienizacao carga revisao regulagem diagnostico scanner lavagem descarbonizacao retrovisor parachoque
  pintura funilaria cilindro tbi injetor compressor condensador termostatica ventoinha eletroventilador trizeta cruzeta
  suporte abracadeira parafuso`);
export const abrePeca = (p) => !!p && (ABRE.has(p) || ABRE.has(p.replace(/s$/, '')) || ABRE.has(p.replace(/es$/, '')));

// ... menos logo depois destas: "filtro de oleo" e "kit embreagem" ficam inteiros
export const NAO_ABRE_DEPOIS = palavras(`de do da dos das no na nos nas d com para pra pro sem kit jogo par conjunto bico bomba
  valvula cilindro limpeza troca trocar reparo regulagem carga higienizacao revisao cabo tampa`);

export const SIGLAS = palavras('pv tbi abs egr ecu dpf tps map maf pcv iac atf led gnv arla ac');
