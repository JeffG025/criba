import { apertura } from '../../comun/lugar.ts';
import { esTecnico } from '../../comun/puesto.ts';
import type { Modalidad, Sueldo } from '../../comun/tipos.ts';
import { anuncio, convertir, fecha, json, lista, sueldo, type Contexto, type Fuente } from './base.ts';

type Tablero = 'greenhouse' | 'lever' | 'ashby';
// Empresas con vacantes abiertas a México o LATAM, comprobadas el 23-dic-2026
export const EMPRESAS: Record<Tablero, [tablero: string, nombre: string][]> = {
  greenhouse: [['canonical', 'Canonical'], ['sezzle', 'Sezzle'], ['clara', 'Clara'], ['platacard', 'Plata'], ['coderoad', 'CodeRoad'], ['mongodb', 'MongoDB'], ['dropbox', 'Dropbox'], ['lyft', 'Lyft'], ['flex', 'Flex'],
    ['circleci', 'CircleCI'], ['datadog', 'Datadog'], ['stripe', 'Stripe'], ['wizeline', 'Wizeline'], ['vtex', 'VTEX'], ['cloudflare', 'Cloudflare'], ['incode', 'Incode'], ['elastic', 'Elastic'], ['twilio', 'Twilio'], ['binance', 'Binance']],
  lever: [['metabase', 'Metabase'], ['tryjeeves', 'Jeeves'], ['brightmachines', 'Bright Machines'], ['jobgether', 'Jobgether']],
  ashby: [['supabase', 'Supabase'], ['kraken.com', 'Kraken'], ['resend', 'Resend'], ['railway', 'Railway'], ['toku', 'Toku'], ['addi', 'Addi'], ['elevenlabs', 'ElevenLabs'], ['silver', 'Silver.dev'], ['harvey', 'Harvey'], ['belvo', 'Belvo']],
};
const SITIO: Record<Tablero, string> = { greenhouse: 'https://job-boards.greenhouse.io/', lever: 'https://jobs.lever.co/', ashby: 'https://jobs.ashbyhq.com/' };
const PLATAFORMA: Record<Tablero, string> = { greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby' };

export interface OfertaGh { id: number; title: string; absolute_url: string; location: { name: string } | null; content: string; first_published?: string; updated_at: string; offices?: { name: string }[]; departments?: { name: string }[] }
export function deGreenhouse(o: OfertaGh, empresa: string) {
  const lugar = o.location?.name ?? '';
  return anuncio({
    externo: String(o.id), titulo: o.title, empresa, html: o.content ?? '', url: o.absolute_url, lugares: lugar.split(/[;|]|\s\/\s/),
    modalidad: /remote|remoto|home based|worldwide|anywhere|global|latin america|latam/i.test(lugar) ? 'remoto' : /hybrid|h[ií]brid/i.test(`${lugar} ${o.title}`) ? 'hibrido' : 'sin-dato',
    etiquetas: (o.departments ?? []).map((d) => d.name), publicada: fecha(o.first_published ?? o.updated_at),
  });
}

export interface OfertaLv {
  id: string; text: string; hostedUrl: string; applyUrl: string; createdAt: number; workplaceType?: string; description: string; additional?: string; lists?: { text: string; content: string }[];
  categories?: { commitment?: string; department?: string; team?: string; location?: string; allLocations?: string[] }; salaryRange?: { min: number; max: number; currency: string; interval: string };
}
const MODALIDAD: Record<string, Modalidad> = { remote: 'remoto', hybrid: 'hibrido', 'on-site': 'presencial', onsite: 'presencial' };
const cadaCuanto = (s: string): Sueldo['periodo'] => (/hour/i.test(s) ? 'hora' : /month/i.test(s) ? 'mes' : /week/i.test(s) ? 'semana' : /day/i.test(s) ? 'dia' : 'anio');
export function deLever(o: OfertaLv, empresa: string) {
  const s = o.salaryRange;
  return anuncio({
    externo: o.id, titulo: o.text, empresa, url: o.hostedUrl, postular: o.applyUrl, modalidad: MODALIDAD[(o.workplaceType ?? '').toLowerCase()] ?? 'sin-dato',
    html: [o.description, ...(o.lists ?? []).map((l) => `<h3>${l.text}</h3><ul>${l.content}</ul>`), o.additional ?? ''].join('\n'), lugares: o.categories?.allLocations?.length ? o.categories.allLocations : [o.categories?.location ?? ''],
    sueldo: s ? sueldo(s.min, s.max, s.currency, cadaCuanto(s.interval)) : null, contrato: o.categories?.commitment ?? '', etiquetas: [o.categories?.department ?? '', o.categories?.team ?? ''], publicada: fecha(o.createdAt),
  });
}

export interface OfertaAsh {
  id: string; title: string; department?: string; team?: string; employmentType?: string; location: string; secondaryLocations?: { location: string }[]; publishedAt: string; isListed: boolean; isRemote: boolean | null; workplaceType?: string | null;
  jobUrl: string; applyUrl: string; descriptionHtml: string; compensation?: { summaryComponents?: { compensationType: string; interval: string; currencyCode: string | null; minValue: number | null; maxValue: number | null }[] };
}
export function deAshby(o: OfertaAsh, empresa: string) {
  const s = o.compensation?.summaryComponents?.find((x) => x.compensationType === 'Salary');
  return anuncio({
    externo: o.id, titulo: o.title, empresa, html: o.descriptionHtml, url: o.jobUrl, postular: o.applyUrl, lugares: [o.location, ...(o.secondaryLocations ?? []).map((x) => x.location)],
    modalidad: MODALIDAD[(o.workplaceType ?? '').toLowerCase().replace('onsite', 'on-site')] ?? (o.isRemote ? 'remoto' : 'sin-dato'), sueldo: s ? sueldo(s.minValue, s.maxValue, s.currencyCode, cadaCuanto(s.interval)) : null,
    contrato: (o.employmentType ?? '').replace(/([a-z])([A-Z])/g, '$1 $2'), etiquetas: [o.department ?? '', o.team ?? ''], publicada: fecha(o.publishedAt),
  });
}

const LEER: Record<Tablero, (c: Contexto, t: string, nombre: string, horas: number) => Promise<ReturnType<typeof anuncio>[]>> = {
  greenhouse: async (c, t, n, h) => convertir(lista<OfertaGh>((await json<{ jobs: OfertaGh[] }>(c, `https://boards-api.greenhouse.io/v1/boards/${t}/jobs?content=true`, h)).jobs).filter((o) => esTecnico(o.title)), (o) => deGreenhouse(o, n)),
  // Jobgether publica miles de otras empresas: solo se piden las de México
  lever: async (c, t, n, h) => convertir(lista<OfertaLv>(await json(c, `https://api.lever.co/v0/postings/${t}?mode=json${t === 'jobgether' ? '&location=Mexico' : ''}`, h)).filter((o) => esTecnico(o.text)), (o) => deLever(o, n)),
  ashby: async (c, t, n, h) => convertir(lista<OfertaAsh>((await json<{ jobs: OfertaAsh[] }>(c, `https://api.ashbyhq.com/posting-api/job-board/${t}?includeCompensation=true`, h)).jobs).filter((o) => o.isListed && esTecnico(o.title)), (o) => deAshby(o, n)),
};

export const empresas: Fuente[] = (Object.keys(EMPRESAS) as Tablero[]).flatMap((plataforma) => EMPRESAS[plataforma].map(([t, nombre]): Fuente => ({
  clave: `${plataforma}:${t}`, plataforma, nombre, sitio: SITIO[plataforma] + t, credito: `${nombre} (${PLATAFORMA[plataforma]})`, cada: 12, minimo: 2, completa: true,
  // De estas empresas solo interesan las que no cierran la puerta a México
  async traer(c) { return (await LEER[plataforma](c, t, nombre, this.minimo)).filter((a) => apertura(a.lugares, a.modalidad) !== 'no'); },
})));
