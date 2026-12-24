import { plano } from './texto.ts';
import type { Apertura } from './tipos.ts';

export const MEXICO = /(?<!new )\b(mexico|mx|cdmx|guadalajara|zapopan|monterrey|queretaro|tijuana|merida|puebla|chihuahua|hermosillo|aguascalientes|cancun|toluca|saltillo|jalisco|nuevo leon|chilpancingo|acapulco)\b/;
const ABIERTA = /\b(latam|latin america|latin american|latinoamerica|america latina|americas|north (?:&|and) south america|worldwide)\b/;
const MUNDIAL = /\b(world|mundial|global|globally|all locations|todo el mundo|anywhere)\b/;
const AMBIGUA = /\b(amer|north america|norteamerica|south america|sudamerica|suramerica|central america|centroamerica|(?:utc|gmt) ?[-−] ?[4-8]\b)/;
const OTRAS = /\b(us|usa|u\.s\.?a?|united states|estados unidos|uk|u\.k\.|england|scotland|emea|eu|europe|europa|european union|european economic area|eea|apac|asia|asia pacific|oceania|africa|middle east|mena|dach|nordics|benelux|scandinavia|anz|can|turkey|korea|russia|czech republic|dubai|uae)\b/;
const CIUDADES = /\b(san francisco|bay area|new york|nyc|los angeles|san diego|seattle|austin|dallas|houston|boston|chicago|denver|atlanta|miami|washington|philadelphia|toronto|vancouver|montreal|calgary|ottawa|london|dublin|paris|berlin|munich|hamburg|amsterdam|stockholm|copenhagen|oslo|helsinki|zurich|madrid|barcelona|lisbon|milan|rome|warsaw|krakow|prague|budapest|bucharest|belgrade|sofia|athens|istanbul|tel aviv|cairo|lagos|nairobi|cape town|bangalore|bengaluru|hyderabad|pune|mumbai|delhi|chennai|gurgaon|noida|singapore|hong kong|beijing|shanghai|shenzhen|tokyo|seoul|taipei|manila|jakarta|bangkok|sydney|melbourne|auckland|sao paulo|rio de janeiro|buenos aires|bogota|medellin|santiago|lima|quito|montevideo)\b/;
const ESTADOS = /,\s*(A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY]|ON|BC|AB|QC)\b/;

const CODIGOS = 'AF AL DZ AD AO AR AM AU AT AZ BH BD BY BE BZ BJ BO BA BW BR BG BF KH CM CA CL CN CO CR HR CU CY CZ DK DO EC EG SV EE ET FI FR GE DE GH GR GT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KR KW KG LV LB LT LU MY MT MA MU MD MN ME MZ NA NP NL NZ NI NG MK NO OM PK PA PY PE PH PL PT PR QA RO RU RW SA SN RS SG SK SI ZA ES LK SE CH TW TZ TH TN TR UG UA AE GB US UY UZ VE VN ZM ZW'.split(' ');
const nombres = (idioma: string) => { const d = new Intl.DisplayNames([idioma], { type: 'region' }); return CODIGOS.map((c) => plano(d.of(c) ?? '')).filter((n) => n.length > 2); };
const PAISES = new RegExp(`\\b(${[...new Set([...nombres('en'), ...nombres('es')])].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`);

export const paisDe = (codigo: string, idioma = 'es') => {
  try { return codigo.length === 2 ? new Intl.DisplayNames([idioma], { type: 'region' }).of(codigo.toUpperCase()) ?? codigo : codigo; } catch { return codigo; }
};

function deEtiqueta(etiqueta: string, remota: boolean): Apertura {
  const p = plano(etiqueta);
  if (MEXICO.test(p)) return 'si';
  if (ABIERTA.test(p)) return 'si';
  if (AMBIGUA.test(p)) return 'duda';
  if (OTRAS.test(p) || PAISES.test(p) || CIUDADES.test(p) || ESTADOS.test(etiqueta)) return 'no';
  if (MUNDIAL.test(p)) return 'si';
  return remota || /\b(remote|remoto|home based|distributed)\b/.test(p) ? 'duda' : 'no';
}

// Lo mismo dentro de una frase: vacío si no nombra ningún lugar; "us" y "can" en minúsculas son palabras, no países
export function lugarEnFrase(frase: string): Apertura | '' {
  const p = plano(frase.replace(/\b(us|can|it)\b/g, '_'));
  if (MEXICO.test(p) || ABIERTA.test(p)) return 'si';
  if (AMBIGUA.test(p)) return 'duda';
  if (OTRAS.test(p) || PAISES.test(p) || CIUDADES.test(p)) return 'no';
  return /\b(worldwide|anywhere in the world|work from anywhere|cualquier parte del mundo|any country|hire globally|globally remote)\b/.test(p) ? 'si' : '';
}

// "Engineer (based in Brisbane)" cierra la puerta; "Engineer, US hours" no
export const tituloDeFuera = (titulo: string) => !/\b(hours?|shift|time ?zones?|market|clients?|horario|clientes|mercado|est|pst|cst)\b/i.test(titulo) && (lugarEnFrase(titulo) === 'no' || (lugarEnFrase(titulo) === '' && (ESTADOS.test(titulo) || /\bbased in [A-Z]/.test(titulo))));

// Qué dice la etiqueta de ubicación sobre alguien que vive en México
export function apertura(lugares: string[], modalidad: string): Apertura {
  if (!lugares.length) return 'duda';
  const r = lugares.map((l) => deEtiqueta(l, modalidad === 'remoto'));
  return r.includes('si') ? 'si' : r.includes('duda') ? 'duda' : 'no';
}
