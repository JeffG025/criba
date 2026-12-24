import type { Descarte, Evaluacion, Punto } from '../../comun/evaluar.ts';
import { plano } from '../../comun/texto.ts';
import type { Lado } from '../textos/es.ts';
import { t } from '../textos.ts';

interface Grupo { titulo: string; frase: string; notas: string[] }
// Junta en un renglón las habilidades que salen de la misma frase
function agrupar(puntos: Punto[], lado: Lado, puesto: string): Grupo[] {
  const r: (Grupo & { clave: string; nombres: string[] })[] = [];
  for (const p of puntos) {
    const junta = p.tema === 'habilidad' && lado !== 'dudoso';
    const clave = junta ? `${p.frase}|${p.opcional ?? ''}|${p.oculta ?? ''}` : '';
    const ya = junta ? r.find((g) => g.clave === clave) : undefined;
    const nombre = t.punto(p, lado);
    if (ya) { ya.nombres.push(nombre); ya.titulo = t.y(ya.nombres); continue; }
    r.push({ clave, nombres: [nombre], titulo: nombre, frase: p.frase, notas: [p.opcional && p.tema === 'habilidad' ? t.extras : '', p.oculta ? t.callada : ''].filter(Boolean) });
  }
  // La cita sobra si solo repite el nombre; si es el título basta decirlo
  const solo = (s: string) => plano(s).replace(/[^a-z0-9+#]+/g, '');
  return r.map((g) => (g.frase === puesto ? { ...g, frase: '', notas: [...g.notas, t.enTitulo] } : solo(g.frase) === solo(g.titulo) ? { ...g, frase: '' } : g));
}

function Columna({ puntos, lado, titulo, vacia, puesto }: { puntos: Punto[]; lado: Lado; titulo: string; vacia?: string; puesto: string }) {
  const orden = [...puntos].sort((a, b) => Number(Boolean(a.opcional)) - Number(Boolean(b.opcional)));
  const grupos = agrupar(orden, lado, puesto);
  if (!grupos.length && !vacia) return null;
  return (
    <section className={`lado lado-${lado}`}>
      <h3>{titulo}</h3>
      {grupos.length ? <ul>{grupos.map((g, i) => <li key={i}><b>{g.titulo}</b>{g.notas.length > 0 && <small> ({g.notas.join(', ')})</small>}{g.frase && <q>{g.frase}</q>}</li>)}</ul> : <p>{vacia}</p>}
    </section>
  );
}

export function Escenarios({ e }: { e: Evaluacion }) {
  const utiles = e.escenarios.filter((s, i) => i === 0 || s.tipo !== 'adaptar' || s.ids.length > 0);
  if (utiles.length < 2) return null;
  return (
    <section className="escenarios">
      <h3>{t.escenarios}</h3>
      <ol>{utiles.map((s, i) => <li key={s.tipo}><span>{t.escenario[s.tipo](s.ids, s.semanas)}</span><em className={`clase clase-${s.clase}`}>{t.claseCorta[s.clase]}</em>{i > 0 && s.clase === utiles[i - 1].clase && <small>{t.igualQue}</small>}</li>)}</ol>
    </section>
  );
}

export function Razones({ e, puesto }: { e: Evaluacion; puesto: string }) {
  const fuera = e.descartes.length > 0;
  return (
    <div className="razones">
      {e.alertas.length > 0 && <ul className="alertas">{e.alertas.map((a) => { const s = t.alerta[a.tipo]; return <li key={a.tipo}><b>{typeof s === 'function' ? s(a.dias ?? 0) : s}</b>{a.frase && <q>{a.frase}</q>}</li>; })}</ul>}
      {fuera && <Columna puntos={e.descartes as Descarte[]} lado="descarte" titulo={t.porQueNo} puesto={puesto} />}
      <div className="lados">
        <Columna puntos={e.falta} lado="falta" titulo={t.lados.falta} vacia={fuera ? undefined : t.nadaFalta} puesto={puesto} />
        <Columna puntos={e.dudoso} lado="dudoso" titulo={t.lados.dudoso} puesto={puesto} />
        <Columna puntos={e.cumple} lado="cumple" titulo={t.lados.cumple} puesto={puesto} />
      </div>
      {!fuera && <Escenarios e={e} />}
      {!fuera && <p className="nota">{t.claseNota}</p>}
    </div>
  );
}
