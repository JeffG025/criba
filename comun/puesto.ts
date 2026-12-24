import type { Nivel } from './tipos.ts';
import { plano } from './texto.ts';

const SI = /\b(engineer(ing)?|developer|software|full[\s-]?stack|back[\s-]?end|front[\s-]?end|programmer|programador\w*|desarrollador\w*|desarrollo|ingenier\w*|devops|sre|devsecops|sdet|qa|web|mobile|android|ios|java|javascript|typescript|python|react|node(\.?js)?|\.net|golang|ruby|php|data (engineer\w*|scien\w*|analy\w*|architect\w*|platform|infrastructure|ops|operations)|(analista|cientific\w*|ingenier\w*) de datos|machine learning|ml|mlops|(ai|ia|llm) (specialist|trainer|training|agents?|automation|implementation|solutions|deployment|research\w*)|(tech|technical) lead|lider tecnic\w*|cloud|platform|architect|arquitect\w*|tester|automation|coding|technical support)\b/;
const NO = /\b(sales|ventas|account (executive|manager)|customer success|marketing|recruit\w*|recluta\w*|talent|finance|financial|accountant|contador|legal|counsel|hr|human resources|copywriter|content|designer|disenador\w*|mechanical|mecanic\w*|electrical|electronic|civil|chemical|manufacturing|industrial|hvac|structural|process engineer|maintenance|field service|nurse|teacher|tutor|driver|warehouse|business development|partnerships?|procurement|payroll|paralegal|seo|social media|video|ads|creator|interior design|graphic|linguistic|clinical)\b/;
const FUERTE = /\b(software|full[\s-]?stack|back[\s-]?end|front[\s-]?end|developer|desarrollador\w*|programador\w*|devops|\.net|(ai|ml|machine learning|security|cloud|data|platform|iam|reliability|qa|infrastructure|web|mobile) engineer|tech(nical)? lead)\b/;

// Decide por el título si el puesto es de tecnología
export function esTecnico(titulo: string): boolean {
  const t = plano(titulo);
  return SI.test(t) && (!NO.test(t) || FUERTE.test(t));
}

const POR_TITULO: [Nivel, RegExp][] = [
  ['practicas', /\b(intern(ship)?|trainee|practicante|practicas|becario|becari[oa]|pasante|apprentice\w*|werkstudent|working student)\b/],
  ['lider', /\b(lead|leader|lider|head|director|directora|vp|vice president|chief|cto|manager|gerente|principal|staff|architect|arquitect[oa])\b/],
  ['senior', /\b(senior|sr|snr|expert|iii|iv)\b/],
  ['medio', /\b(mid(?![\s-]?market)|middle|mid-?level|semi[\s-]?senior|semi[\s-]?sr|ssr|intermediate|intermedio|ii)\b/],
  ['junior', /\b(junior|jr|entry|entry-?level|graduate|new grad|recien egresad\w*|sin experiencia|associate|i)\b/],
];

// Lee el nivel del título; vacío si no lo dice
export function nivelesDe(titulo: string): Nivel[] {
  const t = plano(titulo).replace(/\bsemi[\s-]?(senior|sr)\b/g, 'ssr');
  const hallados = POR_TITULO.filter(([, r]) => r.test(t)).map(([n]) => n);
  if (hallados.includes('lider') && /\b(lead generation|account manager)\b/.test(t)) return hallados.filter((n) => n !== 'lider');
  // "Engineering Manager II" es de líder aunque lleve número
  if (hallados.includes('lider') && !/\b(junior|jr|mid|middle|entry|senior|sr|ssr)\b/.test(t)) return ['lider'];
  return hallados;
}

const SOCIAL = /\b(incorporated|inc|llc|ltd|limited|gmbh|ag|ab|bv|oy|plc|corp|corporation|co|company|s\s?a\s?p?\s?i?\s?(de)?\s?c\s?v|s\s?a\s?s?|s\s?r\s?l|holdings?|group|grupo)\b/g;
export function claveEmpresa(nombre: string): string {
  const p = plano(nombre).replace(/\((an?|formerly|antes|via|by)\b[^)]*\)/g, ' ').replace(/\.(com|io|ai|co|dev|app|net)\b/g, ' ').replace(/[.,]/g, ' ').replace(/[^a-z0-9]+/g, ' ');
  return (p.replace(SOCIAL, ' ').replace(/\s+/g, '') || p.replace(/\s+/g, ''));
}

const RELLENO = /\b(remote(ly)?|remoto|100|fully|hybrid|hibrido|onsite|presencial|worldwide|global|anywhere|latam|latin america|latinoamerica|americas|emea|apac|europe|usa?|united states|uk|canada|mexico|brazil|brasil|argentina|colombia|chile|peru|india|m f d|m w d|f m d|h f|m f x|all genders|full time|part time|contract|contractor|freelance|w2|c2c|bilingue|bilingual)\b/g;
// Reduce el título a lo que identifica el puesto, para comparar entre sitios
export function claveTitulo(titulo: string): string {
  const p = plano(titulo).replace(/&/g, ' and ').replace(/^\W*\d{4,}\W+/, ' ').replace(/\bsr\b\.?/g, 'senior').replace(/\bjr\b\.?/g, 'junior').replace(/\bback[\s-]end\b/g, 'backend')
    .replace(/\bfront[\s-]end\b/g, 'frontend').replace(/\bfull[\s-]?stack\b/g, 'fullstack').replace(/\b(node|react|vue|next)\.?js\b/g, '$1').replace(/c\+\+/g, 'cpp').replace(/c#/g, 'csharp').replace(/\.net\b/g, 'dotnet').replace(/[^a-z0-9]+/g, ' ').trim();
  return (p.replace(RELLENO, ' ').replace(/\s+/g, ' ').trim() || p);
}

const frases = (s: string) => {
  const p = plano(s).split(/[^a-z0-9+#]+/).filter(Boolean);
  const r = new Set<string>();
  for (let i = 0; i + 4 <= p.length; i++) r.add(p.slice(i, i + 4).join(' '));
  return r;
};

// Parte del texto más corto que también está en el otro, de 0 a 1
export function parecido(a: string, b: string): number {
  const x = frases(a);
  const y = frases(b);
  const [corto, largo] = x.size < y.size ? [x, y] : [y, x];
  if (!corto.size) return 0;
  let comunes = 0;
  for (const f of corto) if (largo.has(f)) comunes++;
  return comunes / corto.size;
}
