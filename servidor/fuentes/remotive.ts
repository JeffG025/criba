import { anuncio, convertir, fecha, json, lista, type Fuente } from './base.ts';

interface Oferta { id: number; url: string; title: string; company_name: string; tags: string[]; job_type: string; publication_date: string; candidate_required_location: string; salary: string; description: string }

export const remotive: Fuente = {
  clave: 'remotive', plataforma: 'remotive', nombre: 'Remotive', sitio: 'https://remotive.com', credito: 'Remotive', cada: 8, minimo: 6, completa: true,
  async traer(c) {
    const d = await json<{ jobs: Oferta[] }>(c, 'https://remotive.com/api/remote-jobs?category=software-dev', this.minimo);
    return convertir(lista<Oferta>(d.jobs), (o) => anuncio({
      externo: String(o.id), titulo: o.title, empresa: o.company_name, html: o.description, url: o.url, modalidad: 'remoto', lugares: (o.candidate_required_location ?? '').split(','),
      sueldoTexto: o.salary ?? '', contrato: (o.job_type ?? '').replaceAll('_', ' '), etiquetas: o.tags, publicada: fecha(`${o.publication_date}Z`),
    }));
  },
};
