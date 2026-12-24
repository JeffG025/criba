import { getDocumentProxy } from 'unpdf';
import { Falla } from './falla.ts';
import type { Linea } from './leerCv.ts';

interface Trozo { x: number; y: number; ancho: number; alto: number; letra: string; texto: string }

// Reconstruye los renglones del PDF: un hueco grande se vuelve tabulador y un renglón partido se une con el siguiente
export async function lineasDePdf(datos: Uint8Array): Promise<Linea[]> {
  const pdf = await getDocumentProxy(datos).catch(() => { throw new Falla('pdf', 400); });
  const salida: Linea[] = [];
  // Dónde empiezan las segundas columnas ya vistas, para reconocerlas aunque el hueco sea chico
  const columnas = new Set<number>();
  for (let n = 1; n <= Math.min(pdf.numPages, 10); n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const trozos = items.flatMap((i): Trozo[] => ('str' in i && i.str.trim() ? [{ x: i.transform[4], y: i.transform[5], ancho: i.width, alto: i.height, letra: i.fontName, texto: i.str }] : []));
    const renglones: Trozo[][] = [];
    for (const t of trozos) {
      const r = renglones.at(-1);
      const mismo = r && Math.abs(r[0].y - t.y) < Math.max(2, t.alto * 0.3);
      // Algunos programas dibujan primero el valor y luego la etiqueta de su izquierda
      if (mismo && t.x >= r.at(-1)!.x) r.push(t); else if (mismo && t.x + t.ancho <= r[0].x) r.unshift(t); else renglones.push([t]);
    }
    const derecha = Math.max(0, ...trozos.map((t) => t.x + t.ancho));
    let previo: { x: number; fin: number; y: number; letra: string; alto: number } | null = null;
    for (const r of renglones) {
      let texto = '';
      r.forEach((t, i) => {
        const p = r[i - 1];
        const hueco = p ? t.x - (p.x + p.ancho) : 0;
        const enColumna = i === 1 && p.letra !== t.letra && [...columnas].some((x) => Math.abs(x - t.x) < 1.5);
        if (i === 1 && hueco > t.alto * 1.6 && t.x < derecha * 0.5) columnas.add(t.x);
        texto += (hueco > t.alto * 1.6 || (enColumna && hueco > t.alto * 0.12) ? '\t' : hueco > t.alto * 0.12 && !/\s$/.test(texto) && !/^\s/.test(t.texto) ? ' ' : '') + t.texto;
      });
      const u = r.at(-1)!;
      const primera = (r[0].ancho / r[0].texto.length) * (r[0].texto.trimStart().split(/\s/)[0].length + 1);
      const sigue = previo && Math.abs(previo.x - r[0].x) < 2 && previo.letra === r[0].letra && previo.fin + primera > derecha - 2 && previo.y - r[0].y < r[0].alto * 2.2 && !/^\s*[•▪●◦\-–]/.test(texto);
      if (sigue) salida.at(-1)!.texto += (/[a-z]-$/.test(salida.at(-1)!.texto) ? '' : ' ') + texto.trim();
      else salida.push({ texto: texto.trim(), x: Math.round(r[0].x), alto: r[0].alto, letra: r[0].letra, hueco: previo ? previo.y - r[0].y : 0 });
      const columna = r.findLast((t, i) => i > 0 && texto.includes('\t') && t.x - (r[i - 1].x + r[i - 1].ancho) > t.alto * 1.6);
      previo = { x: columna?.x ?? r[0].x, fin: u.x + u.ancho, y: r[0].y, letra: u.letra, alto: r[0].alto };
    }
  }
  if (salida.reduce((s, l) => s + l.texto.length, 0) < 120) throw new Falla('pdf-imagen', 422);
  return salida;
}
