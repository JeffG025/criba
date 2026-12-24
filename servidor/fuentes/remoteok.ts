import { esTecnico } from '../../comun/puesto.ts';
import { anuncio, convertir, fecha, json, lista, sueldo, type Fuente } from './base.ts';

interface Oferta { id: string; epoch: number; company: string; position: string; tags: string[]; description: string; location: string; apply_url: string; url: string; salary_min: number; salary_max: number }

export const remoteok: Fuente = {
  clave: 'remoteok', plataforma: 'remoteok', nombre: 'Remote OK', sitio: 'https://remoteok.com', credito: 'Remote OK', cada: 6, minimo: 1, completa: false,
  async traer(c) {
    const d = lista<Oferta & { legal?: string }>(await json(c, 'https://remoteok.com/api', this.minimo));
    return convertir(d.filter((o) => !o.legal && esTecnico(o.position ?? '')), (o) => anuncio({
      externo: String(o.id), titulo: o.position, empresa: o.company, html: o.description, url: o.url, postular: o.url, modalidad: 'remoto', lugares: [o.location ?? ''],
      sueldo: sueldo(o.salary_min, o.salary_max, 'USD', 'anio'), etiquetas: o.tags, publicada: fecha(o.epoch),
    }));
  },
};
