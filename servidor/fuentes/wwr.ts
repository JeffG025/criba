import { esTecnico } from '../../comun/puesto.ts';
import { decodificar } from '../../comun/texto.ts';
import { Falla } from '../../comun/falla.ts';
import { HORA } from '../red.ts';
import { anuncio, convertir, fecha, type Fuente } from './base.ts';

const CANALES = ['remote-programming-jobs', 'remote-full-stack-programming-jobs', 'remote-back-end-programming-jobs', 'remote-front-end-programming-jobs', 'remote-devops-sysadmin-jobs'];

export function leerRss(xml: string): Record<string, string>[] {
  if (!/<rss[\s>]/i.test(xml)) throw new Falla('forma');
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, i]) => Object.fromEntries([...i.matchAll(/<(\w+)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)].map(([, k, v]) => {
    const cd = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(v);
    return [k, cd ? cd[1] : decodificar(v).trim()];
  })));
}

export const wwr: Fuente = {
  clave: 'wwr', plataforma: 'wwr', nombre: 'We Work Remotely', sitio: 'https://weworkremotely.com', credito: 'We Work Remotely', cada: 6, minimo: 1, completa: false,
  async traer(c) {
    const vistas = new Map<string, Record<string, string>>();
    for (const canal of CANALES) for (const i of leerRss(await c.red.pedir(`https://weworkremotely.com/categories/${canal}.rss`, this.minimo * HORA))) vistas.set(i.guid ?? i.link, i);
    return convertir([...vistas.values()], (i) => {
      const corte = i.title.indexOf(': ');
      if (!esTecnico(i.title.slice(corte + 1))) return null;
      return anuncio({
        externo: i.guid ?? i.link, titulo: corte > 0 ? i.title.slice(corte + 2) : i.title, empresa: corte > 0 ? i.title.slice(0, corte) : '', html: i.description, url: i.link ?? i.guid,
        modalidad: 'remoto', lugares: (i.region ?? '').split(','), etiquetas: [i.category ?? ''], publicada: fecha(i.pubDate),
      });
    });
  },
};
