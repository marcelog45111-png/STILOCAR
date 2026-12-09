// A logo da Stilo Car, vetorizada da foto do cartao (contorno automatico dos pixels, 12/2026).
export const MARCA_CAMINHOS = [
  'M69.3 15.6 L40.1 56.5 L35 64.4 L34.1 67.8 L63.6 104.3 L63.9 105.9 L60.3 109.5 L59.5 111.5 L71 129.5 L54.4 117.5 L51.8 117.1 L3 160.8 L6.6 154.8 L37.8 114.1 L42.1 107.8 L43.6 104.5 L43.3 102.3 L39.6 97.8 L14.9 71.8 L14.5 69.6 L18.6 64.3 L19.3 62.1 L9.9 44.6 L21.4 56.5 L23.1 58.1 L24.4 58.3 L61.9 21.6 Z',
  'M78.6 31.8 L77 35.5 L61.3 61 L60.4 64.4 L66.5 74.5 L80.5 95 L77.5 94.4 L73.1 91.3 L47 67.6 L47.5 66 L53.4 60 L70.3 40.4 Z',
];

// so o desenho (sem o nome); a cor vem de currentColor
export const marcaSvg = (classe = '') =>
  `<svg class="${classe}" viewBox="0 12 84 152" fill="currentColor" aria-hidden="true">${MARCA_CAMINHOS.map((d) => `<path d="${d}"/>`).join('')}</svg>`;

// "Stilo Car" -> STILO em negrito e CAR fino, como no cartao
export function nomeDaLogo(nome) {
  const n = String(nome || '').toUpperCase().replace(/\s+/g, '');
  const m = n.match(/^(.*?)(CAR)$/);
  const e = (t) => t.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  return m && m[1] ? `<b>${e(m[1])}</b><span>${e(m[2])}</span>` : `<b>${e(n)}</b>`;
}
