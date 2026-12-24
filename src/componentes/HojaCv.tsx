import { Fragment } from 'react';
import { resaltado, type Adaptado } from '../../comun/adaptar.ts';
import type { Bloque } from '../../comun/perfil.ts';
import { t } from '../textos.ts';

// La hoja que se imprime: el mismo CV, con lo que pide la vacante resaltado
export function HojaCv({ a }: { a: Adaptado }) {
  const { cv } = a;
  const partes = t.cvPartes[cv.idioma];
  const ids = new Set(a.resaltar);
  const con = (s: string) => resaltado(s, ids).map((x, i) => (x.fuerte ? <strong key={i}>{x.texto}</strong> : <Fragment key={i}>{x.texto}</Fragment>));
  const bloques = (titulo: string, l: Bloque[], marcar = true) => l.length > 0 && (
    <section>
      <h2>{titulo}</h2>
      {l.map((b, i) => <div key={i} className="cv-bloque">
        {b.titulo && <h3><span>{b.titulo}</span>{b.lado && <small>{b.lado}</small>}</h3>}
        {b.sub && <p className="cv-sub">{b.sub}</p>}
        {b.puntos.length > 0 && <ul>{b.puntos.map((p, j) => <li key={j}>{marcar ? con(p) : p}</li>)}</ul>}
      </div>)}
    </section>
  );
  return (
    <article className="cv-hoja" lang={cv.idioma}>
      <header><h1>{cv.nombre}</h1>{cv.titular && <p className="cv-titular">{cv.titular}</p>}<p>{cv.contacto}</p></header>
      {cv.resumen && <section><h2>{partes.resumen}</h2><p>{con(cv.resumen)}</p></section>}
      {cv.habilidades.length > 0 && <section><h2>{partes.habilidades}</h2><dl>{cv.habilidades.map((h, i) => <div key={i}>{h.grupo && <dt>{h.grupo}</dt>}<dd>{con(h.texto)}</dd></div>)}</dl></section>}
      {bloques(partes.experiencia, cv.experiencia)}
      {bloques(partes.proyectos, cv.proyectos)}
      {bloques(partes.estudios, cv.estudios, false)}
      {bloques(partes.otros, cv.otros, false)}
    </article>
  );
}
