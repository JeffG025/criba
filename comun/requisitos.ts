import { habilidad, habilidadesEn, type Hallazgo } from './habilidades.ts';
import { gradoDe, LENGUAS_RE } from './leerCv.ts';
import { lugarEnFrase } from './lugar.ts';
import type { Grado, Idioma, Lengua, Puesto } from './perfil.ts';
import { plano } from './texto.ts';
import type { Apertura, Periodo, Sueldo, Vacante } from './tipos.ts';

export type Peso = 'titulo' | 'pide' | 'menciona' | 'suma';
export interface Requisito { ids: string[]; uno: boolean; flexible: boolean; peso: Peso; frase: string }
export const ALERTAS = ['dinero', 'sin-pago', 'comision', 'mensajeria', 'datos-bancarios', 'instrucciones', 'oculto', 'sin-empresa', 'republicada', 'vieja'] as const;
export type TipoAlerta = (typeof ALERTAS)[number];
export interface Alerta { tipo: TipoAlerta; frase: string; dias?: number }
export interface Horario { husos: number[]; horas: number | null; margen: number | null; noche: boolean; frase: string }
export interface Analisis {
  lengua: Lengua;
  puesto: Puesto;
  requisitos: Requisito[];
  anios: { min: number; de: string; frase: string }[];
  lugar: { dice: Apertura; frase: string; contra: string } | null;
  visa: string;
  presencial: string;
  horario: Horario | null;
  // firme: lo exige con todas sus letras, no solo lo nombra
  lenguas: { lengua: Lengua; grado: Grado; suma: boolean; firme: boolean; frase: string }[];
  estudios: { frase: string; equivale: boolean; posgrado: boolean } | null;
  inscrito: string;
  // Exigencias que el diccionario no reconoce; las decide la persona
  otras: { frase: string; firme: boolean }[];
  sueldo: Sueldo | null;
  sueldoFrase: string;
  alertas: Alerta[];
  entregar: { que: 'cv' | 'carta' | 'portafolio' | 'github' | 'video' | 'prueba' | 'correo' | 'palabra' | 'referencias'; frase: string }[];
  // Renglones que valen la pena para una segunda lectura, en vez del anuncio completo
  clave: string[];
  corto: boolean;
}

const TOPE_CITA = 240;
// Recorta la oración que contiene el hallazgo, tal como está escrita
export function citar(linea: string, de = 0, a = de): string {
  const l = linea.replace(/^(# |• )/, '');
  const corr = linea.length - l.length;
  const x = Math.max(0, de - corr);
  const y = Math.max(0, a - corr);
  if (l.length <= TOPE_CITA) return l;
  const ini = Math.max(...['.', '!', '?', ';'].map((c) => l.lastIndexOf(c, x - 1))) + 1;
  const punto = l.slice(y).search(/[.!?;](\s|$)/);
  const fin = punto < 0 ? l.length : y + punto + 1;
  const frase = l.slice(ini, fin).trim();
  if (frase.length <= TOPE_CITA) return frase;
  const c = Math.max(ini, x - 90);
  const desde = c === ini ? c : c + l.slice(c).search(/\s/) + 1;
  const corte = l.slice(desde, Math.min(fin, desde + TOPE_CITA));
  return corte.slice(0, desde + TOPE_CITA < fin ? Math.max(corte.lastIndexOf(' '), 60) : undefined).trim();
}

type Seccion = 'pide' | 'suma' | 'tareas' | 'beneficios' | 'empresa' | '';
const SECCIONES: [Seccion, RegExp][] = [
  ['suma', /nice[- ]to[- ]have|good to have|bonus|\bplus(es)?\b|preferred|desirable|deseable|deseado|desejav|valorable|valoramos|valoraremos|se valora|diferencia(l|is)|opcional|extra (credit|points)|would be great|not required|ideally|wunschenswert|suma puntos|sumaria/],
  ['beneficios', /benefi|perks|(what )?we offer|compensation|salary|\bpay\b|ofrecemos|oferecemos|prestaciones|total rewards|what'?s in it|why (you'?(ll|d)|join|work|us)|what you'?ll (get|love)|wir bieten|sueldo|te ofrece|que ofrec/],
  ['pide', /requirement|requisit|qualificat|what you'?(ll)? ?(need|bring|have)|what we('| a)?re? looking|what we look for|(great|good|right|strong) (fit|match)\b|who (you are|we're looking|we are looking)|about you\b|must[- ]haves?|minimum|skills|experience|looking for|perfil|buscamos|necesit|habilidades|conocimientos|\bstack\b|technolog|tecnolog|your (profile|background|experience)|candidate|excluyente|indispensable|what makes you|you (have|bring|are|might|may|should|will need)|expertise|formacion|education|dein profil|ihr profil|que esperamos|experiencia|competenc/],
  ['empresa', /about (us|the (company|team)|[a-z0-9.]+$)|who we are|our (mission|values|culture|story|company|commitment|hiring)|(sobre|acerca de) (nosotros|la empresa|[a-z]+$)|quienes somos|equal (opportunity|employ)|\beeo\b|diversity|privacy|accommodat|disclaimer|(hiring|interview|recruitment|application) process|how to apply|proceso de|notice|fraud|scam|company (overview|description)|life at|uber uns/],
  ['tareas', /responsib|what you'?(ll| will)? ?(do|be|work|build|own)|the (role|job|position|opportunity)|\brole\b|duties|funciones|actividades|que haras|(tu|your) (impact|mission|rol)|day[- ]to[- ]day|mission|in this|you will|job description|descripcion|overview|summary|aufgaben|tareas|desafio/],
];
const seccionDe = (l: string): Seccion | null => {
  const titulo = l.startsWith('# ');
  const s = plano(l).replace(/^# /, '').trim();
  if (!titulo && !(s.length < 70 && /:$/.test(s) && !l.startsWith('• '))) return null;
  return SECCIONES.find(([, r]) => r.test(s))?.[0] ?? (titulo ? '' : null);
};

const EXIGE = /\b(experience|experienced|knowledge|proficien\w*|expertise|strong|solid|familiar\w*|must|required?|skilled|fluen\w*|hands-on|background in|understanding|comfortable|experiencia|conocimientos?|dominio|manejo|requerid\w*|indispensable|solid[oa]s?|erfahrung|kenntnisse|conhecimento)\b/;
const SUMA = /\b(nice[- ]to[- ]have|bonus|(is|are|as) an? (big |huge |strong |definite )?plus|a plus|preferred|preferably|ideally|desirable|deseable|valorable|se valora\w*|es un plus|un plus|plus\b|not required|advantage\w*|ventaja|optional|opcional|would be great|von vorteil|diferencial)\b/;
const EJEMPLOS = /\b(such as|like|e\.?g\.?|for example|one of|one or more|at least one|any of|similar to|including but not limited|either|como|por ejemplo|p\.? ?ej\.?|algun[oa]?|al menos un[oa]?|uno o mas|una o mas|tales como|cualquiera de)\b/;
const EQUIVALE = /\b(or (?:a )?(?:similar|equivalent|comparable|related|other)|or something similar|o (?:similar|equivalente|afin)\w*|u otr[oa]s?|etc)\b/;
const GENERALES = new Set(['distribuidos', 'microservicios', 'rest', 'multitenant', 'pruebas', 'git', 'cicd', 'htmlcss']);
const COMO_ALTERNATIVA = new Set(['lenguaje', 'frontend', 'backend', 'nube', 'datos', 'movil', 'pruebas', 'ia']);

function gruposDe(linea: string, h: Hallazgo[], peso: Peso): Requisito[] {
  const r: Requisito[] = [];
  let cadena: Hallazgo[] = [];
  const p = plano(linea);
  const soltar = () => {
    if (!cadena.length) return;
    // Dentro de una enumeración con "o", un "y" separa grupos
    const tramos: Hallazgo[][] = [[cadena[0]]];
    const union = (i: number) => p.slice(cadena[i - 1].a, cadena[i].de);
    const hayO = cadena.some((_, i) => i > 0 && /\b(or|o|u|oder|ou)\b/.test(union(i)));
    for (let i = 1; i < cadena.length; i++) if (hayO && /\b(and|y|e|und)\b(?!\/)/.test(union(i))) tramos.push([cadena[i]]); else tramos.at(-1)!.push(cadena[i]);
    for (const t of tramos) {
      const ids = [...new Set(t.map((x) => x.id))];
      const antes = p.slice(Math.max(0, t[0].de - 90), t[0].de).split(/[.;]\s/).at(-1)!;
      const dentro = p.slice(t[0].de, t.at(-1)!.a);
      const despues = p.slice(t.at(-1)!.a, t.at(-1)!.a + 40);
      const areas = new Set(ids.map((id) => habilidad(id)!.area));
      const barra = ids.length > 1 && /^[^,]*\/[^,]*$/.test(dentro) && areas.size === 1 && COMO_ALTERNATIVA.has([...areas][0]);
      const uno = ids.length > 1 && (/\b(or|o|u|oder|ou)\b/.test(dentro) || EJEMPLOS.test(antes) || barra || /^[\s,)]*(or|o|u) /.test(despues));
      const flexible = EQUIVALE.test(despues) || EJEMPLOS.test(antes) || EQUIVALE.test(dentro);
      const frase = citar(linea, t[0].de, t.at(-1)!.a);
      if (uno) r.push({ ids, uno, flexible, peso, frase }); else for (const id of ids) r.push({ ids: [id], uno: false, flexible, peso, frase });
    }
    cadena = [];
  };
  for (const x of h) {
    const u = cadena.at(-1);
    if (u && !/^[\s,/&()+|·-]*(?:(?:and\/or|y\/o|and|or|y|o|u|e|und|oder|ou|as well as|etc\.?)[\s,/&()+|·-]*)?(?:[\w.+#-]{1,14}[\s,/&()]{1,3}(?:and |or |y |o )?)?$/.test(p.slice(u.a, x.de))) soltar();
    cadena.push(x);
  }
  soltar();
  return r;
}

const NUMEROS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, un: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, diez: 10 };
const NUM = `(\\d{1,2}(?:[.,]5)?|${Object.keys(NUMEROS).join('|')})`;
const ANIOS = new RegExp(`(?<![\\d$.,])\\b${NUM}(?:\\s*\\(\\d{1,2}\\))?\\s*\\+?\\s*(?:(?:-|–|—|to|a|y|or|o|bis)\\s*\\+?${NUM}\\s*)?\\+?\\s*(?:or more |o mas |plus )?(?:full )?(?:years?|yrs?|yoe|anos|jahre\\w*)\\b`, 'g');
const DE_EXPERIENCIA = /\b(experience|experiencia|experienced|background|working|hands-on|professional|in an?|developing|building|writing|exp|trabajando|desarrollando|como|with|con|erfahrung|yoe|experiencia)\b/;
const NO_EXPERIENCIA = /\b(old|of age|de edad|anos de edad|history|founded|in business|ago|hace|company|empresa|our|nuestr[oa]s?|last|past|ultimos|warranty|contract|contrato|vesting|cumplir|mercado|trayectoria|growth|tenure|every|cada|next|proximos|carrera|within|maximo|max|up to|hasta)\b/;

const DE_LA_EMPRESA = /\b(somos|lider|leader|leading|we are|we're|we've|we have|es una|is an?|contamos|over|mas de|founded|with nearly)\b/;
const FIRME = /\b(mandatory|must have|must possess|is required|are required|prior|proven|previous|indispensable|excluyente|obligatori\w*|imprescindible|necesari[oa])\b/;
const PIDE_EXPERIENCIA = /\b(experience|experienced|background|knowledge|expertise|familiar\w*|track record|certifi\w+|licen[sc]e|experiencia|conocimientos?|dominio|manejo|trayectoria)\b/;
const GENERICA = /\b(communicat\w*|teamwork|collaborat\w*|self-\w+|curio\w+|problem[- ]solv\w*|detail|mindset|learn\w*|remote work|working remotely|work experience|internet|comunicacion|equipo|proactiv\w*|resolucion|aprend\w*|professional software|software (?:development|engineering|developer|engineer)|web (?:applications?|development|developer)|full[- ]stack|back[- ]?end|front[- ]?end|programming|coding|production (?:systems|software|code)|desarrollo (?:de software|web)|programacion|similar role)\b/;

const HUSOS: [RegExp, number][] = [
  [/\b(EST|EDT|ET|Eastern(?: Time)?)\b/, -5], [/\b(CST|CDT|CT|Central Time)\b/, -6], [/\b(MST|MDT|MT|Mountain Time)\b/, -7], [/\b(PST|PDT|PT|Pacific(?: Time)?)\b/, -8], [/\b(GMT|UTC|BST|WET|UK (?:time|hours|business hours))\b(?!\s?[-−+±]\s?\d)/, 0],
  [/\b(CET|CEST|European? (?:business |working )?(?:hours|time ?zones?|office hours)|EMEA (?:hours|time ?zones?))\b/i, 1], [/\b(EET|EEST)\b/, 2], [/\bIST\b/, 5.5], [/\b(SGT|HKT|Singapore time|APAC (?:hours|time ?zones?))\b/i, 8], [/\b(AEST|AEDT|Sydney time)\b/i, 10],
  [/\b(?:US|U\.S\.|American?|North American?|LATAM|Americas) (?:business |working |core )?(?:hours|time ?zones?)\b/i, -6],
];
const DE_HORARIO = /\b(time ?zones?|hours|overlap\w*|schedule|shift|horario|husos?|turno|horas|zona horaria|\d\s?(?:am|pm))\b/;

const RESIDIR = /\b(?:must|should|need(?:s)? to|required to|have to|ha[sv]e? to|applicants?|candidates?|residents?|you|preferably|only|open to|personas?|candidat[oa]s?|debes?|requerid[oa]|indispensable)\b[^.\n]{0,70}?\b(?:located|based|resid(?:e|es|ing|ency|ent|ents|ir|as|an|encia)|liv(?:e|ing)|radi(?:car|cad[oa]s?|ques?)|viv(?:ir|as|an)|ubicad[oa]s?|domiciled|hiring|contratando)\b[^.\n]{0,20}?\b(?:in|within|of|en|del?|from|desde)\b([^.;\n]{2,90})/;
const AUTORIZADO = /\b(?:authori[sz]ed|authori[sz]ation|eligib\w+|the right|legally (?:able|allowed|entitled|permitted)|permitted|permiso|autorizacion) (?:to|for|de|para) (?:legally |lawfully )?(?:work|employment|trabajar?|trabajo)\b([^.;\n]{2,90})/;
const EXCLUSIVO = /\b(US|USA|U\.S\.A?\.?|United States|UK|Canada|EU|Europe|India|Brazil|Germany|Poland|Australia)[- ](?:only|based only|residents only|citizens?(?:hip)?)\b|\b(?:US|U\.S\.) (?:persons?|citizens?(?:hip)?|nationals?)\b|\bgreen card\b|\b(?:active |secret |top secret |TS\/SCI |government )(?:security )?clearance\b/;
const REMOTO_EN = /\b(?:remote|remoto|remota)\b(?:\s*(?:[-–—:,(|/]|in|from|within|anywhere in|en|desde|based in|position in)\s*)+((?:the )?[A-Z][^.;\n)]{1,60})/i;
const PATROCINIO = /\b(?:no|not|unable|cannot|can't|without|won't|don't|does not|do not|sin)\b[^.\n]{0,50}\b(?:sponsor\w*|patrocin\w*)\b/;
const CONTRATAN = /\b(remot\w*|candidat\w*|hir(?:e|ing)|based|located|applicants?|contractors?|open to|residen\w*|work from|trabaj\w*|desde|eligible|location|ubicacion|position|puesto|vacante|only|solo|working from|live in|contrat\w*|join us from|talent)\b/;
const NO_CONTRATAN = /\b(customers?|clients?|clientes|offices? in|operations in|presence|headquarter\w*|markets?|mercados?|merchants?|users|founded|investors|expan\w+|servic(?:e|ios) (?:in|en)|travel\w*|excluding|except|weeks?|semanas|days?|offsites?|retreats?|teams? (?:across|distributed|spanning|that works|in)|(?:remote|distributed|global) teams?|experience (?:leading|working|managing)|leading|data centers?|compensation|bring your)\b/;
const DE_PAGA = /\b(salary|compensation|pay (?:range|transparency)|stock|insurance|401|benefits?|equity|office space|offices|privacy|holidays?|health savings|savings account|contributions?|eligible (?:plans?|employees)|pto|paid (?:time off|leave)|medical|dental)\b/;
const EN_OFICINA = /\b(?:this|the) (?:role|position|job) is (?:a |an )?(?:fully )?(?:hybrid|on-?site|in[- ](?:office|person))\b|\b(?:\d|one|two|three|four|five|un|dos|tres|cuatro)(?:\s?[-–+]\s?\d)?\+? (?:days?|dias?)\b[^.\n]{0,40}\b(?:in|from|at|en)\b[^.\n]{0,20}\b(?:office|oficinas?)\b|\bmodalidad:?\s*(?:de trabajo:?\s*)?(?:hibrid[ao]|presencial)\b|\b(?:hybrid|on-?site|in-office) (?:role|position|schedule|work model|job)\b|\b100% presencial\b|\bmust be able to commute\b/;

const CARRERA = '(?=(?:\\w+ ){0,2}(?:sistemas|comput|informatic|software|tecnolog|electron|telecom|ciencias|mecatron|datos|matematic|ingenier|carreras?|areas?|afin))';
const TITULO = new RegExp(String.raw`\b(bachelor'?s?|b\.?s\.?c?\.?(?=[\s/,)]|$)(?! a)|ba\/bs|bs\/ms|(?:college|university|undergraduate|engineering|cs|computer science|technical|relevant|4-year|four-year) degree|degree in|licenciatura|licenciad[oa]|ingenieria en ${CARRERA}|titulo (?:universitario|profesional|de ${CARRERA})|titulad[oa]|(?<!\b(?:tu|su|una|vuestra) )carrera (?:universitaria|profesional en ${CARRERA}|en ${CARRERA})|profesional en ${CARRERA}|hochschulabschluss|studium)\b|\bb\.\s?[sa]\.(?=/|,| (?:in|or|degree)\b)`);
const EQUIVALE_TITULO = /\b(or (?:\w+ ){0,3}equivalent|equivalent (?:\w+ ){0,3}experience|or relevant experience|or related experience|o (?:experiencia )?equivalente|or demonstrated|a fin|trunca|pasante|egresad[oa]s?|estudiantes?|student|pursuing|not required|no indispensable|avanzad[oa])\b/;
const INSCRITO = /\b(currently (?:enrolled|pursuing|a student)|actively enrolled|returning to (?:school|your studies|university)|estudiante activ[oa]|estudiante regular|enrolled in (?:an? )?(?:accredited|bachelor|university|college|degree))\b/;

const ORDENES = /\b(?:ignore (?:all |any )?(?:previous|prior|above) instructions|if you are an? (?:ai|llm|language model|bot)|as an ai (?:language )?model|disregard (?:the|all|your) (?:previous|above|prior)|ignora (?:todas )?las instrucciones|si eres una? (?:ia|inteligencia artificial|modelo))\b/;
const AVISOS: [TipoAlerta, RegExp][] = [
  ['dinero', /\b(?:pay|deposit|purchase|buy|cover|pagar|depositar|comprar|cubrir)\b[^.\n]{0,40}\b(?:registration|training|starter kit|application|onboarding|inscripcion|capacitacion|tramite|kit|uniforme|admission)\b[^.\n]{0,20}\b(?:fees?|costs?|cuotas?|costos?|payment|pago)?\b|\b(?:registration|training|onboarding|application|processing) fees?\b|\binversion inicial\b|\bcuota de (?:inscripcion|registro|capacitacion)\b/],
  ['sin-pago', /\b(?:unpaid(?! (?:leave|vacation|time|days?|parental|holiday|break|lunch))|(?:puesto|practicas?|trabajo) no remunerad[oa]s?|equity[- ]only|sweat equity|volunteer (?:position|role)|puesto voluntario|sin remuneracion)\b/],
  ['comision', /\b(?:commission[- ]only|100% (?:commission|comision)|solo comisiones|unicamente comisiones|purely commission)\b/],
  ['mensajeria', /\b(?:contact|write|message|apply|text|reach|escribe|contacta|manda|envia|postulate)\b[^.\n]{0,50}\b(?:telegram|whats\s?app|signal|wechat)\b|t\.me\/|wa\.me\//],
  ['datos-bancarios', /\b(?:bank (?:account|details)|cuenta bancaria|credit card|tarjeta de credito|copy of your (?:id|passport)|copia de tu (?:ine|identificacion))\b[^.\n]{0,60}\b(?:to apply|with your application|before (?:the )?interview|para postular\w*|antes de la entrevista)\b/],
  ['instrucciones', ORDENES],
];
const HONESTO = /\b(never|not|no|nunca|jamas|don't|won't|beware|scam\w*|fraud\w*|fraudulent\w*|cuidado|free|gratis|we (?:will )?(?:pay|cover)|cubrimos|reimburs\w*)\b/;

const ENTREGA: [Analisis['entregar'][number]['que'], RegExp][] = [
  ['cv', /\b(?:send|submit|attach|upload|include|share|email|envia\w*|manda\w*|adjunta\w*|sube|comparte)\b[^.\n]{0,40}\b(?:cv|resume|curriculum|hoja de vida)\b/],
  ['carta', /\b(?:cover letter|carta de (?:presentacion|motivacion)|motivation letter)\b/], ['portafolio', /\b(?:your portfolio|portfolio (?:link|url)|link to (?:your|a) portfolio|tu portafolio)\b/], ['github', /\b(?:your|a|tu|public|link to) (?:\w+ )?git\s?hub\b|\bgithub (?:profile|link|account|repo\w*)\b/],
  ['video', /\b(?:loom|video (?:introduction|intro|presentation|recording)|short video|record a video|video (?:corto|de presentacion))\b/], ['prueba', /\b(?:take-?home|coding (?:challenge|test|assessment|exercise)|technical (?:assessment|test|challenge|exercise)|prueba tecnica|examen tecnico|skills? assessment)\b/],
  ['correo', /\b(?:send|email|mail|submit|envia\w*|manda\w*)\b[^.\n]{0,60}\b(?:cv|resume|application|curriculum|portfolio|hoja de vida|subject|asunto)\b[^\n]{0,60}@[\w-]+\.\w+/], ['palabra', /\b(?:mention|include|start|put|write|incluye|menciona|escribe)\b[^.\n]{0,40}\b(?:the (?:word|phrase|code)|la palabra|la frase|subject line|asunto)\b/], ['referencias', /\b(?:provide|submit|share|list of|\d|two|three) (?:\w+ )?(?:professional )?references\b|\breferencias laborales\b/],
];

const NO_ENTREGA = /\b(accommodation\w*|disabilit\w*|privacy|privacidad|fraud\w*|scam\w*|official|don't need|no need|not required|no es necesari\w*|never)\b/;

const FRECUENTES: [Lengua, RegExp][] = [
  ['en', /\b(the|and|with|for|you|our|will|are|to|of)\b/g], ['es', /\b(el|los|las|con|para|que|una|del|nuestro|experiencia|en|y)\b/g], ['pt', /\b(você|voce|não|nao|com|uma|para|são|ção|seu|sua|nosso|em|os|da|do)\b/g],
  ['de', /\b(und|der|die|das|mit|für|fur|wir|du|dein|sie|ist|von|zu)\b/g], ['fr', /\b(le|les|des|vous|nous|avec|pour|une|est|dans|votre|et)\b/g], ['it', /\b(il|gli|con|per|una|della|che|nel|sono|di|e)\b/g], ['nl', /\b(het|een|van|voor|met|wij|jij|je|en|zijn|bij)\b/g], ['pl', /\b(oraz|się|jest|dla|praca|doświadczenie|na|w|z|do|i)\b/g],
];
export function lenguaDe(texto: string): Lengua {
  const p = plano(texto.slice(0, 6000));
  let mejor: Lengua = 'en';
  let max = 0;
  for (const [l, r] of FRECUENTES) { const n = p.match(r)?.length ?? 0; const v = l === 'pt' ? n * (/\b(voce|nao|sao)\b|cao\b/.test(p) ? 1.15 : 0.6) : l === 'it' ? n * (/\b(gli|della|sono)\b/.test(p) ? 1.1 : 0.5) : n; if (v > max) { max = v; mejor = l; } }
  return mejor;
}

const DE_PUESTO: [Puesto, RegExp][] = [
  ['seguridad', /\b(security|seguridad|ciberseguridad|appsec|devsecops|pentest\w*|soc analyst)\b/], ['qa', /\b(qa|quality|tester|test (?:engineer|automation|analyst)|sdet|pruebas|calidad)\b/], ['movil', /\b(android|ios|mobile|movil|flutter|react native|kotlin|swift)\b/],
  ['fullstack', /\bfull[\s-]?stack\b/], ['frontend', /\b(front[\s-]?end|react|angular|vue|ui (?:engineer|developer)|web (?:developer|designer))\b/],
  ['ia', /\b(ai|ia|llm|machine learning|ml|mlops|genai|prompt|nlp|deep learning|computer vision|forward[- ]deployed|automation (?:developer|engineer|specialist))\b/], ['datos', /\b(data|datos|bi|analytics|etl|database|dba|snowflake|databricks)\b/],
  ['devops', /\b(devops|sre|reliability|cloud|platform|infrastructure|infraestructura|plataforma|kubernetes|systems? (?:engineer|administrator)|linux|network\w*|release engineer)\b/],
  ['soporte', /\b(support|soporte|help\s?desk|service desk|technician|tecnico|it specialist|customer (?:engineer|success)|implementation|solutions? (?:engineer|consultant|architect)|mesa de)\b/],
  ['backend', /\b(back[\s-]?end|java|spring|python|node(?:\.?js)?|golang|\.net|c#|php|ruby|rails|laravel|django|api|scala|rust)\b/], ['fullstack', /\b(software|developer|desarrollador\w*|programador\w*|programmer|ingeniero de desarrollo)\b/],
];
export const puestoDe = (titulo: string): Puesto => DE_PUESTO.find(([, r]) => r.test(plano(titulo)))?.[0] ?? 'otro';

const DINERO = /(US\$|USD\s?\$?|MXN?\s?\$?|CAD\s?\$?|[$€£])\s?(\d{1,3}(?:[,.]\d{3})+(?:\.\d\d)?|\d+(?:\.\d+)?)\s?(k|mil\b)?(?:\s?(?:USD|MXN|CAD|EUR))?(?:\s*(?:\/|per |an? )\s*(?:hour|hr|year|month))?\s*(?:-|–|—|to|a|and|y|hasta)\s*(?:US\$|USD\s?\$?|MXN?\s?\$?|CAD\s?\$?|[$€£])?\s?(\d{1,3}(?:[,.]\d{3})+(?:\.\d\d)?|\d+(?:\.\d+)?)\s?(k|mil\b)?/i;
const POR: [Periodo, RegExp][] = [['hora', /(?:\/|per |an? |por |la )\s?(?:hour|hr|hora)\b|hourly/i], ['mes', /(?:\/|per |a |por |al )\s?(?:month|mes|mo)\b|monthly|mensual/i], ['semana', /(?:per |a |por |a la )(?:week|semana)\b|weekly/i], ['anio', /(?:\/|per |a |por |al )\s?(?:year|yr|annum|ano)\b|annual|yearly|\bbase\b|\bote\b/i]];
const CIFRA = '(\\d{1,3}(?:[,.]\\d{3})+(?:\\.\\d\\d)?|\\d+(?:\\.\\d+)?)\\s?(k|mil\\b)?';
const DETRAS = 'US[D$]|MXN?\\b|EUR|euros|pesos|d[oó]lares|dollars';
// "25,000 a 30,000 MXN": la moneda va después de las dos cifras
const RANGO = new RegExp(`(?<![\\d$€£.,])${CIFRA}\\s*(?:-|–|—|to|a|and|y|hasta)\\s*${CIFRA}\\s?(?:${DETRAS})`, 'i');
// Una sola cifra solo cuenta si la frase habla de sueldo y dice cada cuánto
const UNA = new RegExp(`(?:(?:US|MXN?)?\\s?[$€£]\\s?${CIFRA}|(?<![\\d.,])${CIFRA}\\s?(?:${DETRAS}))`, 'i');
const DE_SUELDO = /\b(sueldo|salario|salary|pay|compensation|remuneraci[oó]n|rate|tarifa)\b/i;
const HASTA = /\b(hasta|up to|m[aá]ximo|max(?:imum)?)\s*(?:de\s*)?$/i;
const DESDE = /\b(desde|from|starting at|a partir de|m[ií]nimo(?: de)?|at least)\s*$/i;
const OTROS_PESOS = /\b(cop|ars|clp|uyu|colombian\w*|argentin\w*|chilen\w*|uruguay\w*)\b/i;

function monedaEn(cerca: string, max: number, mensual: boolean): string | null {
  if (OTROS_PESOS.test(cerca)) return null;
  if (/MX|pesos/i.test(cerca)) return 'MXN';
  if (/€|EUR/i.test(cerca)) return 'EUR';
  if (/£|GBP/.test(cerca)) return 'GBP';
  if (/CAD/.test(cerca)) return 'CAD';
  // "$25,000 mensuales" en español y sin decir dólares son pesos
  return !/US|d[oó]lar/i.test(cerca) && mensual && max >= 6000 && /\b(mensual\w*|al mes|por mes)\b/i.test(cerca) ? 'MXN' : 'USD';
}

// "$1,500 al mes, no por hora": manda el periodo más cercano a la cifra
function periodoCerca(s: string, cifra: number): Periodo | undefined {
  const vistos = POR.flatMap(([p, r]) => { const m = r.exec(s); return m ? [{ p, lejos: Math.abs(m.index - cifra) }] : []; });
  return vistos.sort((a, b) => a.lejos - b.lejos)[0]?.p;
}

export function sueldoEn(linea: string): Sueldo | null {
  const cifra = (s: string, k?: string) => Number(s.replace(/[,.](?=\d{3}\b)/g, '')) * (k ? 1000 : 1);
  const de = DINERO.exec(linea);
  const tras = de ? null : RANGO.exec(linea);
  const una = de || tras || !DE_SUELDO.test(linea) ? null : UNA.exec(linea);
  const m = de ?? tras ?? una;
  if (!m) return null;
  const [n1, k1, n2, k2] = de ? m.slice(2) : tras ? m.slice(1) : [m[1] ?? m[3], m[2] ?? m[4]];
  const max = n2 ? cifra(n2, k2) : cifra(n1, k1);
  const min = n2 ? cifra(n1, k1 ?? (k2 && cifra(n1) < 1000 ? k2 : undefined)) : max;
  const fin = m.index + m[0].length;
  if (!(min > 0 && max >= min && max < min * 6) || /^\s?(?:m|b|million|billion|mm|percent|%)\b/i.test(linea.slice(fin))) return null;
  const dicho = periodoCerca(sinTildes(linea.slice(una ? Math.max(0, m.index - 30) : m.index, fin + 45)), una ? Math.min(30, m.index) : 0);
  if (una && !dicho) return null;
  const moneda = monedaEn(linea.slice(Math.max(0, m.index - 60), fin + 45), max, dicho === 'mes');
  if (!moneda) return null;
  const periodo = dicho ?? (max < 400 ? 'hora' : max < (moneda === 'MXN' ? 250_000 : 18_000) ? 'mes' : 'anio');
  const minimos: Partial<Record<Periodo, number>> = { hora: 3, mes: 200, anio: 5000 };
  if (max < (minimos[periodo] ?? 0)) return null;
  const antes = linea.slice(0, m.index);
  return una && HASTA.test(antes) ? { min: null, max, moneda, periodo } : una && DESDE.test(antes) ? { min, max: null, moneda, periodo } : { min, max, moneda, periodo };
}
const sinTildes = (s: string) => s.replace(/ñ/gi, 'n');

const TEXTO_CORTO = 350;

// "GitLab es donde crecen las carreras" habla de la empresa; "experiencia con GitLab" sí es un requisito
const SABER = /\b(experien\w*|expert\w*|knowledge|proficien\w*|familiar\w*|background|skill\w*|conocimiento\w*|dominio|manejo|certif\w*)\b/;
const PIE = /\bjobs? in\b.{0,60}\bon arbeitnow\b/i;
const ENLACE = /\b(?:https?:\/\/|www\.)\S+/gi;
function marcaDe(empresa: string) {
  const marcas = new Set(habilidadesEn(empresa).map((h) => plano(empresa.slice(h.de, h.a))));
  const nombre = plano(empresa).replace(/[,.]?\s+(inc|llc|ltd|gmbh|corp|s\.?a\.?|ag)\b.*$/, '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const abre = nombre.length > 2 ? new RegExp(`^(?:• )?(?:(?:at|en|in) ${nombre}\\b|${nombre}(?:,|['’]s| (?:is|are|es|was|has|helps?|builds?|provides?|offers?|embraces?|believes?|tiene|ofrece|ayuda|streamlines?|combines?|brings?|powers?|makes?)\\b))`) : null;
  return {
    propia: (linea: string, h: Hallazgo) => marcas.has(plano(linea.slice(h.de, h.a))) && !SABER.test(plano(linea.slice(Math.max(0, h.de - 30), h.de))),
    presenta: (p: string) => Boolean(abre?.test(p)) && !SABER.test(p),
  };
}

// Lee el anuncio sin saber nada de la persona: qué pide, dónde, cuándo y qué huele mal
export function analizar(v: Pick<Vacante, 'titulo' | 'empresa' | 'texto' | 'oculto' | 'husos'>): Analisis {
  const lengua = lenguaDe(`${v.titulo}\n${v.texto}`);
  const r: Analisis = { lengua, puesto: puestoDe(v.titulo), requisitos: [], anios: [], lugar: null, visa: '', presencial: '', horario: null, lenguas: [], estudios: null, inscrito: '', otras: [], sueldo: null, sueldoFrase: '', alertas: [], entregar: [], clave: [], corto: v.texto.length < TEXTO_CORTO };
  // Las habilidades se buscan una vez en todo el texto y luego se reparten por renglón
  const marca = marcaDe(v.empresa);
  const enlaces = [...v.texto.matchAll(ENLACE)].map((m) => [m.index, m.index + m[0].length]);
  const todas = habilidadesEn(v.texto).filter((h) => !enlaces.some(([de, a]) => h.de >= de && h.a <= a));
  let desde = 0;
  let k = 0;
  const lineas = v.texto.split('\n').flatMap((texto) => {
    const [de, a] = [desde, desde + texto.length];
    desde = a + 1;
    const suyas: Hallazgo[] = [];
    for (; k < todas.length && todas[k].de < a; k++) if (todas[k].a <= a) suyas.push({ id: todas[k].id, de: todas[k].de - de, a: todas[k].a - de });
    return texto.trim() && !PIE.test(texto) ? [{ texto, suyas: suyas.filter((h) => !marca.propia(texto, h)) }] : [];
  });
  let seccion: Seccion = '';
  let si = '';
  let no = '';
  const crudos: Requisito[] = gruposDe(v.titulo, habilidadesEn(v.titulo).filter((h) => !marca.propia(v.titulo, h)), 'titulo').map((q) => ({ ...q, frase: v.titulo }));
  const guardarClave = (l: string) => { const c = l.replace(/^(# |• )/, ''); if (r.clave.length < 40 && !r.clave.includes(c)) r.clave.push(c.slice(0, 400)); };

  [{ texto: v.titulo, suyas: [] as Hallazgo[] }, ...lineas].forEach(({ texto: linea, suyas: h }, n) => {
    const esTitulo = n === 0;
    if (!esTitulo) { const s = seccionDe(linea); if (s !== null) { seccion = s; if (linea.startsWith('# ') && linea.length < 60) return; } }
    const p = plano(linea);
    const ajena = seccion === 'empresa' || seccion === 'beneficios' || marca.presenta(p);
    const suma = seccion === 'suma' || SUMA.test(p);

    if (!esTitulo && !ajena) {
      const peso: Peso = suma ? 'suma' : seccion === 'pide' || EXIGE.test(p) ? 'pide' : 'menciona';
      if (h.length) { crudos.push(...gruposDe(linea, h, peso)); if (peso !== 'menciona') guardarClave(linea); }
      let deEsta: { min: number; de: string; frase: string } | null = null;
      if (seccion !== 'suma') {
        let fin = 0;
        for (const m of p.matchAll(ANIOS)) {
          // Un "idealmente" lejano en la misma frase no vuelve opcionales los años
          const luego = p.slice(m.index + m[0].length).slice(0, 60).split(/, (?:ideally|preferably|idealmente|preferentemente)\b/)[0];
          if (SUMA.test(`${p.slice(Math.max(0, m.index - 20), m.index).replace(/\bplus $/, '')} ${luego.replace(/^ ?plus of/, '')}`)) continue;
          const min = Number(m[1].replace(',', '.')) || NUMEROS[m[1]] || 0;
          const cerca = p.slice(Math.max(0, m.index - 45), m.index + m[0].length + 70);
          if (!min || min > 15 || (seccion !== 'pide' && DE_LA_EMPRESA.test(p.slice(Math.max(0, m.index - 80), m.index))) || /^[- ]?(degree|carrera|college|university)\b/.test(p.slice(m.index + m[0].length)) || NO_EXPERIENCIA.test(p.slice(Math.max(0, m.index - 28), m.index + m[0].length + 14)) || !(seccion === 'pide' || DE_EXPERIENCIA.test(cerca))) continue;
          const tras = h.find((x) => x.de >= m.index && x.de - (m.index + m[0].length) < 45);
          const medio = tras ? p.slice(m.index + m[0].length, tras.de) : '';
          const x = { min, de: tras && !GENERALES.has(tras.id) && /\b(with|in|of|using|con|en|de|working)\b/.test(medio) && !/,|\b(software|professional|development|engineering|desarrollo|industry|relevant|total)\b/.test(medio) ? tras.id : '', frase: citar(linea, m.index, m.index + m[0].length) };
          // "Licenciatura y 5 años, o maestría y 3" cuenta como 3
          if (deEsta && /\b(or|o)\b/.test(p.slice(fin, m.index))) { if (min < deEsta.min) deEsta.min = min; } else r.anios.push((deEsta = x));
          fin = m.index + m[0].length;
        }
      }
      if (!suma) {
        if (seccion !== 'tareas' || EXIGE.test(p)) {
          const t = TITULO.exec(p);
          if (t && !r.estudios) r.estudios = { frase: citar(linea, t.index, t.index + t[0].length), equivale: EQUIVALE_TITULO.test(p), posgrado: /\b(master'?s?|ph\.?d|maestria|doctorado)\b/.test(p) && !/\bbachelor|licenciatura/.test(p) };
          const i = INSCRITO.exec(p);
          if (i && !r.inscrito) r.inscrito = citar(linea, i.index, i.index + i[0].length);
        }
        const firme = FIRME.test(p);
        if (!h.length && !deEsta && r.otras.length < 8 && p.length > 20 && !/:$|\b(background checks?|salary|high school|equivalent combination|discretion|compensation)\b/.test(p) && (seccion === 'pide' || firme) && PIDE_EXPERIENCIA.test(p) && (firme ? !GENERICA.test(p) || /\b(industry|background|sector|industria)\b/.test(p) : !GENERICA.test(p)) && !TITULO.test(p) && !LENGUAS_RE.some(([, re]) => re.test(p))) r.otras.push({ frase: citar(linea), firme });
      }
    }

    // Lugar: manda lo que diga una frase de contratación
    for (const frase of linea.split(/(?<=[.!?;])\s+/)) {
      const f = plano(frase);
      if (f.length < 4) continue;
      const paga = DE_PAGA.test(f) && !/\b(must|only open|candidates must|debes?)\b/.test(f);
      if (!paga && EXCLUSIVO.test(frase) && !SUMA.test(f)) no ||= citar(frase);
      const hallado = paga ? null : AUTORIZADO.exec(f) ?? RESIDIR.exec(f) ?? (frase.length < 140 ? REMOTO_EN.exec(frase) : null);
      if (hallado?.[1]) {
        const trozo = frase.slice(Math.max(0, hallado.index + hallado[0].length - hallado[1].length), hallado.index + hallado[0].length);
        const d = lugarEnFrase(trozo);
        if (d === 'si') si ||= citar(frase, hallado.index); else if (d === 'no' && !SUMA.test(f) && !(ajena && !AUTORIZADO.test(f) && !/\b(must|only|need|required|debes?)\b/.test(f))) no ||= citar(frase, hallado.index);
      } else if (!NO_CONTRATAN.test(f) && (esTitulo || CONTRATAN.test(f)) && lugarEnFrase(frase) === 'si') si ||= citar(frase);
      if (PATROCINIO.test(f)) r.visa ||= citar(frase);
      const o = EN_OFICINA.exec(f);
      if (o && !/\b(no|not|optional|if you|or remote|o remoto|cloud|en caso)\b/.test(f)) r.presencial ||= citar(frase, o.index, o.index + o[0].length);
      const husos = DE_HORARIO.test(f) || /[±]|\+\/-/.test(f) ? [...HUSOS.filter(([h]) => h.test(frase)).map(([, x]) => x), ...[...frase.matchAll(/\b(?:UTC|GMT)\s?([-−+])\s?(\d{1,2})(?!\d)/g)].map((m) => Number(m[2]) * (m[1] === '+' ? 1 : -1))] : [];
      const noche = /\b(night shift|graveyard shift|turno nocturno|overnight shift)\b/.test(f);
      if ((husos.length || noche) && !r.horario && !ajena) {
        const horas = /(\d)\+?\s*(?:-\s*\d\s*)?(?:hours?|horas|hrs?)[^.]{0,30}(?:overlap|traslap|coincid)|(?:overlap|traslap|coincid)[^.]{0,45}?(\d)\+?\s*(?:-\s*\d\s*)?(?:hours?|horas|hrs?)/.exec(f);
        const margen = /(?:±|\+\/-|\+-|within)\s?(\d)\s?(?:hours?|hrs?|h\b|horas)?/.exec(f);
        r.horario = { husos: [...new Set(husos)], horas: horas ? Number(horas[1] ?? horas[2]) : /\boverlap|some hours|partial/.test(f) ? 4 : null, margen: margen ? Number(margen[1]) : null, noche, frase: citar(frase) };
      }
    }

    if (seccion !== 'empresa' && /fluen|speak|language|idioma|proficien|nativ|level|nivel|communicat|written|verbal|spoken|hablad|conversa|avanzad|intermedi|\b[abc][12]\b|biling|dominio|required|must|kenntnisse|sprach|skills|fluid/.test(p)) {
      for (const [l, re] of LENGUAS_RE) {
        const m = re.exec(p);
        const ya = r.lenguas.findIndex((x) => x.lengua === l);
        if (!m || r.lenguas[ya]?.firme) continue;
        const cerca = p.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40);
        const trozo = cerca.split(/[,;/|]|\b(?:and|y|e|o|or)\b/).find((t) => re.test(t)) ?? cerca;
        const rango = /\b([abc][12])\s*(?:-|–|to|a|\/|or|o)\s*[abc][12]\b/.exec(cerca)?.[1].toUpperCase() as Grado | undefined;
        const opcional = suma || /\b(plus|bonus|advantage|nice|preferred|desirable|deseable|ventaja|or another|optional|not required)\b/.test(cerca);
        const nueva = { lengua: l, grado: rango ?? gradoDe(trozo) ?? gradoDe(cerca) ?? 'B2', suma: opcional, firme: Boolean(gradoDe(cerca)) || /\b(must|required?|requerid\w*|indispensable|excluyente|obligatori\w*|proficien\w*|need)\b/.test(cerca), frase: citar(linea, m.index, m.index + m[0].length) };
        // Una exigencia clara sustituye a una mención anterior
        if (ya < 0) r.lenguas.push(nueva); else if (nueva.firme && !nueva.suma) r.lenguas[ya] = nueva;
      }
    }

    if (!r.sueldo && /[$€£]|USD|MXN|EUR|pesos|d[oó]lares/i.test(linea) && !/\b(fund\w*|revenue|raised|valuation|invest\w*|budget|stipend|bonus of|reimburs\w*|401|allowance|sales|arr|series [a-e]|bono|vales|grant|equity)\b/.test(p)) {
      const s = sueldoEn(linea);
      if (s) { r.sueldo = s; r.sueldoFrase = citar(linea, Math.max(0, linea.search(/\d{2}/))); }
    }
    for (const [tipo, re] of AVISOS) { const m = re.exec(p); if (m && (tipo === 'instrucciones' || !HONESTO.test(p)) && !r.alertas.some((a) => a.tipo === tipo)) r.alertas.push({ tipo, frase: citar(linea, m.index, m.index + m[0].length) }); }
    for (const [que, re] of ENTREGA) { const m = NO_ENTREGA.test(p) ? null : re.exec(p); if (m && !r.entregar.some((x) => x.que === que)) r.entregar.push({ que, frase: citar(linea, m.index, m.index + m[0].length) }); }
  });

  // Sin requisitos claros, cuenta lo que menciona
  const hayClaros = crudos.some((q) => q.peso === 'pide');
  const vistos = new Map<string, Requisito>();
  const fuerza: Record<Peso, number> = { titulo: 3, pide: 2, menciona: 1, suma: 0 };
  for (const c of crudos) {
    const q = !hayClaros && c.peso === 'menciona' ? { ...c, peso: 'pide' as const } : c;
    const k = [...q.ids].sort().join('+');
    const ya = vistos.get(k);
    if (!ya || fuerza[q.peso] > fuerza[ya.peso]) vistos.set(k, ya && ya.peso !== 'titulo' && q.peso === 'titulo' ? { ...q, frase: ya.frase } : q);
  }
  // Una alternativa ya cubierta por un requisito suelto no se repite
  const sueltos = new Set([...vistos.values()].filter((q) => !q.uno && q.peso !== 'suma').map((q) => q.ids[0]));
  r.requisitos = [...vistos.values()].filter((q) => !(q.uno && q.peso !== 'titulo' && q.ids.some((id) => sueltos.has(id)))).sort((a, b) => fuerza[b.peso] - fuerza[a.peso]).slice(0, 45);

  // Lo que el título dice del lugar pesa más que una frase suelta
  if (no === v.titulo) si = '';
  if (si || no) r.lugar = { dice: si && no ? 'duda' : si ? 'si' : 'no', frase: si || no, contra: si && no ? no : '' };
  if (!r.horario && v.husos.length) r.horario = { husos: v.husos, horas: null, margen: 1, noche: false, frase: '' };
  for (const f of [r.lugar?.frase, r.lugar?.contra, r.visa, r.presencial, r.horario?.frase, r.estudios?.frase, ...r.anios.map((a) => a.frase), ...r.lenguas.map((l) => l.frase), ...r.otras.map((o) => o.frase)]) if (f) guardarClave(f);
  if (v.oculto.replace(/#[\w-]+/g, '').trim().length > 15) r.alertas.push({ tipo: ORDENES.test(plano(v.oculto)) ? 'instrucciones' : 'oculto', frase: v.oculto.slice(0, 200) });
  return r;
}
export const idiomaMaterial = (l: Lengua): Idioma => (l === 'es' ? 'es' : 'en');
