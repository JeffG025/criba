const NOMBRADAS: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', zwnj: '', zwj: '', shy: '', ndash: '–', mdash: '—', minus: '−',
  lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', laquo: '«', raquo: '»', hellip: '…', bull: '•', middot: '·', deg: '°', euro: '€', pound: '£',
  yen: '¥', cent: '¢', copy: '©', reg: '®', trade: '™', times: '×', iexcl: '¡', iquest: '¿', ordm: 'º', ordf: 'ª', szlig: 'ß', check: '✓', rarr: '→', larr: '←', ge: '≥', le: '≤',
};
const ACENTOS: Record<string, string> = { acute: '\u0301', grave: '\u0300', uml: '\u0308', circ: '\u0302', tilde: '\u0303', cedil: '\u0327', ring: '\u030a' };

export function decodificar(s: string): string {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (todo, e: string) => {
    if (e[0] === '#') {
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    const fija = NOMBRADAS[e] ?? NOMBRADAS[e.toLowerCase()];
    if (fija !== undefined) return fija;
    const m = /^([a-z])(acute|grave|uml|circ|tilde|cedil|ring)$/i.exec(e);
    return m ? (m[1] + ACENTOS[m[2].toLowerCase()]).normalize('NFC') : todo;
  });
}

const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const ALTAS = new RegExp(`[\\u0080-\\u00ff${CP1252.replace(/[\u0080-\u00ff]/g, '')}]{2,}`, 'g');

// Repara "donâ€™t" y parecidos: texto UTF-8 leído como Windows-1252
export function repararLetras(s: string): string {
  if (!/[ÃÂâð]/.test(s)) return s;
  return s.replace(ALTAS, (t) => {
    const bytes = [...t].map((c) => { const i = CP1252.indexOf(c); return i >= 0 ? 0x80 + i : c.charCodeAt(0); });
    try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)); } catch { return t; }
  });
}

const BLOQUES = new Set('p div section article header footer ul ol table tbody tr h1 h2 h3 h4 h5 h6 blockquote pre dl dt dd figure'.split(' '));
const VACIAS = new Set('br img hr input meta link source wbr col area embed'.split(' '));
const MUDAS = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe']);
const ESCONDE = /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?!\s*\.?\d)|opacity\s*:\s*0(?!\s*\.?\d)/i;
const BLANCO = /(?:^|[;"'\s])color\s*:\s*(?:#fff(?:fff)?\b|white\b|rgba?\(\s*255\s*,\s*255\s*,\s*255)/i;
const esOculta = (attrs: string) => {
  const estilo = decodificar(/style\s*=\s*("[^"]*"|'[^']*')/i.exec(attrs)?.[1] ?? '');
  return ESCONDE.test(estilo) || (BLANCO.test(estilo) && !/background/i.test(estilo)) || /(?:^|\s)hidden(?:\s|=|$)/i.test(attrs.replace(/"[^"]*"|'[^']*'/g, '""'));
};

const QUEDA_HTML = /<\/?(p|div|ul|ol|li|br|strong|span|h[1-6])\b[^>]*>/i;
// Pasa HTML a texto: "# " en títulos, "• " en listas; aparta lo que la página esconde
export function aTexto(html: string, vuelta = 1): { texto: string; oculto: string } {
  let h = repararLetras(html);
  if (/&lt;\/?[a-z][^&]*&gt;/i.test(h) && !/<\/?(p|div|ul|li|br|strong|h\d)\b/i.test(h)) h = decodificar(h);
  const pila: { nombre: string; oculta: boolean; muda: boolean }[] = [];
  let texto = '';
  let oculto = '';
  const cerrarHasta = (nombre: string, tope?: Set<string>) => {
    for (let i = pila.length - 1; i >= 0; i--) {
      if (pila[i].nombre === nombre) { pila.length = i; return; }
      if (tope?.has(pila[i].nombre)) return;
    }
  };
  for (const [trozo, barra, etiqueta, attrs] of h.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</gi)) {
    if (etiqueta === undefined) {
      if (trozo.startsWith('<!--') || pila.some((p) => p.muda)) continue;
      const t = decodificar(trozo);
      if (pila.some((p) => p.oculta)) oculto += t; else texto += t;
      continue;
    }
    const n = etiqueta.toLowerCase();
    if (n === 'br' || n === 'hr') { texto += '\n'; continue; }
    if (VACIAS.has(n)) continue;
    if (barra) {
      cerrarHasta(n);
      if (n === 'strong' || n === 'b') texto += '\u0002';
      if (BLOQUES.has(n) || n === 'li') texto += '\n';
      if (n === 'td' || n === 'th') texto += ' ';
      continue;
    }
    if (n === 'p') cerrarHasta('p', new Set(['li', 'td', 'div', 'section']));
    if (n === 'li') cerrarHasta('li', new Set(['ul', 'ol']));
    if (!/\/\s*$/.test(attrs)) pila.push({ nombre: n, oculta: esOculta(attrs), muda: MUDAS.has(n) });
    if (n === 'li') texto += '\n• ';
    else if (/^h[1-6]$/.test(n)) texto += '\n# ';
    else if (BLOQUES.has(n)) texto += '\n';
    if (n === 'strong' || n === 'b') texto += '\u0001';
  }
  // Algunos anuncios traen HTML escapado dentro del HTML
  if (vuelta < 2 && QUEDA_HTML.test(texto)) {
    const otra = aTexto(texto.replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>').replace(/\n/g, '<br>'), vuelta + 1);
    return { texto: otra.texto, oculto: `${oculto} ${otra.oculto}`.replace(/\s+/g, ' ').trim() };
  }
  return { texto: ordenarLineas(texto), oculto: oculto.replace(/\s+/g, ' ').trim() };
}

// Limpia espacios, une viñetas sueltas con su texto y marca como título la línea que va toda en negritas
export function ordenarLineas(s: string): string {
  const salida: string[] = [];
  for (const cruda of s.replace(/[\u00a0\u2000-\u200a\u202f\t]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').split(/\r?\n/)) {
    let l = cruda.trim();
    const limpia = l.replace(/[\u0001\u0002]|\*\*/g, '').replace(/^(#[#\s]*)+(?=\S)/, '# ').replace(/\s+/g, ' ').trim();
    if (!limpia || /^#+$/.test(limpia)) { if (salida.at(-1)) salida.push(''); continue; }
    const negrita = /^\u0001[^\u0002]*\u0002[\s:]*$/.test(l.replace(/\u0002\s*\u0001/g, ' '));
    l = limpia.replace(/^[-*·‣▪●◦–]\s+/, '• ');
    if (l === '•') { salida.push('•'); continue; }
    if (salida.filter(Boolean).at(-1) === '•') {
      while (salida.at(-1) === '') salida.pop();
      salida[salida.length - 1] = `• ${l.replace(/^[•#]\s*/, '')}`;
      continue;
    }
    if (negrita && l.length < 90 && !l.startsWith('• ') && !l.startsWith('# ')) l = `# ${l}`;
    // Quita el título repetido y el hueco entre viñetas seguidas
    const previa = salida.filter(Boolean).at(-1) ?? '';
    if (previa.startsWith('# ') && previa.slice(2) === l.replace(/^# /, '')) continue;
    if (l.startsWith('• ') && previa.startsWith('• ')) while (salida.at(-1) === '') salida.pop();
    salida.push(l);
  }
  return salida.filter((l) => l !== '•').join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
