import type { Nivel } from '../../comun/tipos.ts';
import { esTecnico } from '../../comun/puesto.ts';
import { anuncio, convertir, fecha, json, lista, sueldo, type Fuente } from './base.ts';

interface Oferta {
  id: number; url: string; jobTitle: string; companyName: string; jobIndustry: string[]; jobType: string[]; jobGeo: string; jobLevelSlugs: string[]; jobDescription: string; pubDate: string; expiryDate: string | null;
  salaryMin?: number; salaryMax?: number; salaryCurrency?: string; salaryPeriod?: string;
}
const NIVEL: Record<string, Nivel> = { 'entry-level': 'junior', junior: 'junior', midweight: 'medio', senior: 'senior', director: 'lider' };
const PERIODO = { yearly: 'anio', monthly: 'mes', weekly: 'semana', daily: 'dia', hourly: 'hora' } as const;
const PAGINAS = 4;

export const jobicy: Fuente = {
  clave: 'jobicy', plataforma: 'jobicy', nombre: 'Jobicy', sitio: 'https://jobicy.com', credito: 'Jobicy', cada: 6, minimo: 1, completa: false,
  async traer(c) {
    const base = 'https://jobicy.com/api/jobs?count=100&geo=mexico,latam,anywhere';
    const vistas = new Map<number, Oferta>();
    for (let p = 0, cursor = ''; p < PAGINAS; p++) {
      const d = await json<{ jobs: Oferta[]; nextCursor: string | null }>(c, cursor ? `${base}&cursor=${encodeURIComponent(cursor)}` : base, this.minimo);
      for (const o of lista<Oferta>(d.jobs ?? [])) vistas.set(o.id, o);
      if (!d.nextCursor) break;
      cursor = d.nextCursor;
    }
    return convertir([...vistas.values()].filter((o) => esTecnico(o.jobTitle)), (o) => anuncio({
      externo: String(o.id), titulo: o.jobTitle, empresa: o.companyName, html: o.jobDescription, url: o.url, modalidad: 'remoto', lugares: (o.jobGeo ?? '').split(','),
      sueldo: sueldo(o.salaryMin, o.salaryMax, o.salaryCurrency, PERIODO[o.salaryPeriod as keyof typeof PERIODO] ?? 'anio'), niveles: (o.jobLevelSlugs ?? []).map((s) => NIVEL[s]).filter(Boolean),
      contrato: (o.jobType ?? []).join(', '), etiquetas: o.jobIndustry, publicada: fecha(o.pubDate), vence: fecha(o.expiryDate),
    }));
  },
};
