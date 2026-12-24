import { esTecnico } from '../../comun/puesto.ts';
import { anuncio, convertir, fecha, json, lista, type Fuente } from './base.ts';

interface Oferta { slug: string; company_name: string; title: string; description: string; remote: boolean; url: string; tags: string[]; job_types: string[]; location: string; created_at: number }
const PAGINAS = 3;

export const arbeitnow: Fuente = {
  clave: 'arbeitnow', plataforma: 'arbeitnow', nombre: 'Arbeitnow', sitio: 'https://www.arbeitnow.com', credito: 'Arbeitnow', cada: 12, minimo: 2, completa: false,
  async traer(c) {
    const vistas = new Map<string, Oferta>();
    for (let p = 1; p <= PAGINAS; p++) {
      const d = await json<{ data: Oferta[]; links: { next: string | null } }>(c, `https://www.arbeitnow.com/api/job-board-api?page=${p}`, this.minimo);
      for (const o of lista<Oferta>(d.data)) if (o.remote && esTecnico(o.title)) vistas.set(o.slug, o);
      if (!d.links?.next) break;
    }
    return convertir([...vistas.values()], (o) => anuncio({
      externo: o.slug, titulo: o.title, empresa: o.company_name, html: o.description, url: o.url, modalidad: 'remoto', lugares: [o.location ?? ''], contrato: (o.job_types ?? []).join(', '), etiquetas: o.tags, publicada: fecha(o.created_at),
    }));
  },
};
