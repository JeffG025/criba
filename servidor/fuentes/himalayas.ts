import type { Nivel } from '../../comun/tipos.ts';
import { esTecnico } from '../../comun/puesto.ts';
import { anuncio, convertir, fecha, json, lista, sueldo, type Fuente } from './base.ts';

interface Oferta {
  title: string; companyName: string; employmentType: string; minSalary: number | null; maxSalary: number | null; salaryPeriod: string; seniority: string[]; currency: string;
  locationRestrictions: string[]; timezoneRestrictions: number[]; categories: string[]; description: string; pubDate: number; expiryDate: number; applicationLink: string; guid: string;
}
const PERIODO = { annual: 'anio', yearly: 'anio', monthly: 'mes', weekly: 'semana', daily: 'dia', hourly: 'hora' } as const;
const NIVEL: Record<string, Nivel> = { 'Entry-level': 'junior', 'Mid-level': 'medio', Senior: 'senior', Manager: 'lider', Director: 'lider', Executive: 'lider' };
const PAGINAS = 3;

export const himalayas: Fuente = {
  clave: 'himalayas', plataforma: 'himalayas', nombre: 'Himalayas', sitio: 'https://himalayas.app', credito: 'Himalayas', cada: 6, minimo: 1, completa: false,
  async traer(c) {
    const vistas = new Map<string, Oferta>();
    for (const q of c.terminos) {
      for (let p = 1; p <= PAGINAS; p++) {
        const d = await json<{ jobs: Oferta[]; totalCount: number }>(c, `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&country=Mexico&sort=recent&page=${p}`, this.minimo);
        for (const o of lista<Oferta>(d.jobs)) vistas.set(o.guid, o);
        if (p * 20 >= d.totalCount) break;
      }
    }
    return convertir([...vistas.values()].filter((o) => esTecnico(o.title)), (o) => anuncio({
      externo: o.guid, titulo: o.title, empresa: o.companyName, html: o.description, url: o.guid, postular: o.applicationLink, modalidad: 'remoto',
      lugares: o.locationRestrictions?.length ? o.locationRestrictions : ['Worldwide'], husos: o.timezoneRestrictions ?? [],
      sueldo: sueldo(o.minSalary, o.maxSalary, o.currency, PERIODO[o.salaryPeriod as keyof typeof PERIODO] ?? 'anio'),
      niveles: (o.seniority ?? []).map((s) => NIVEL[s]).filter(Boolean), contrato: o.employmentType ?? '', etiquetas: (o.categories ?? []).map((x) => x.replaceAll('-', ' ')), publicada: fecha(o.pubDate), vence: fecha(o.expiryDate),
    }));
  },
};
