import type { Modalidad, Nivel } from '../../comun/tipos.ts';
import { anuncio, convertir, fecha, json, lista, sueldo, type Fuente } from './base.ts';

interface Rel { data: { id: string; attributes?: { name?: string } }[] }
export interface OfertaGob {
  id: string;
  attributes: {
    title: string; description_headline?: string; description: string; projects: string; functions_headline?: string; functions: string; benefits_headline?: string; benefits: string; desirable_headline?: string; desirable: string;
    remote: boolean; remote_modality: string; countries: string[]; min_salary: number | null; max_salary: number | null; published_at: number; applications_count: number | null;
    location_regions: Rel; tags: Rel; seniority: { data: { id: string } | null }; company: { data: { attributes?: { name: string; country: string } } };
  };
  links: { public_url: string };
}
const CATEGORIAS = ['programming', 'mobile-developer', 'machine-learning-ai', 'data-science-analytics', 'sysadmin-devops-qa'];
const NIVEL: Record<string, Nivel> = { 1: 'practicas', 2: 'junior', 3: 'medio', 4: 'senior', 5: 'lider' };
const MODALIDAD: Record<string, Modalidad> = { fully_remote: 'remoto', remote_local: 'remoto', temporarily_remote: 'remoto', hybrid: 'hibrido', no_remote: 'presencial' };
export const EXPANDIR = `expand=${encodeURIComponent('["company","tags","location_regions"]')}`;

export function deGob(o: OfertaGob) {
  const a = o.attributes;
  const parte = (t: string | undefined, html: string) => (html ? `${t ? `<h3>${t}</h3>` : ''}${html}` : '');
  const regiones = a.location_regions?.data?.map((r) => r.attributes?.name ?? '').filter(Boolean) ?? [];
  const paises = (a.countries ?? []).filter((x) => x !== 'Remote');
  const mundial = a.remote_modality === 'fully_remote';
  const lugares = mundial ? ['Todo el mundo'] : [...paises, ...regiones];
  return anuncio({
    externo: o.id, titulo: a.title, empresa: a.company?.data?.attributes?.name ?? '', url: o.links.public_url,
    html: [parte('', a.projects), parte(a.functions_headline, a.functions), parte(a.description_headline, a.description), parte(a.desirable_headline, a.desirable), parte(a.benefits_headline, a.benefits)].join('\n'),
    modalidad: MODALIDAD[a.remote_modality] ?? 'sin-dato', lugares, lugarIncompleto: a.remote_modality === 'remote_local' && !lugares.length, paisEmpresa: a.company?.data?.attributes?.country ?? '',
    sueldo: sueldo(a.min_salary, a.max_salary, 'USD', 'mes'), niveles: [NIVEL[a.seniority?.data?.id ?? '']].filter(Boolean), etiquetas: a.tags?.data?.map((t) => t.attributes?.name ?? '') ?? [],
    postulantes: a.applications_count ?? null, publicada: fecha(a.published_at),
  });
}

export const getonboard: Fuente = {
  clave: 'getonboard', plataforma: 'getonboard', nombre: 'Get on Board', sitio: 'https://www.getonbrd.com', credito: 'Get on Board', cada: 6, minimo: 1, completa: true,
  async traer(c) {
    const vistas = new Map<string, OfertaGob>();
    for (const cat of CATEGORIAS) {
      for (let p = 1, ultima = 1; p <= Math.min(ultima, 10); p++) {
        const d = await json<{ data: OfertaGob[]; meta: { total_pages: number } }>(c, `https://www.getonbrd.com/api/v0/categories/${cat}/jobs?per_page=100&page=${p}&${EXPANDIR}`, this.minimo);
        for (const o of lista<OfertaGob>(d.data)) vistas.set(o.id, o);
        ultima = d.meta?.total_pages ?? 1;
      }
    }
    return convertir([...vistas.values()], deGob);
  },
};
