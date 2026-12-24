export type Codigo = 'peticion' | 'no-existe' | 'larga' | 'servidor' | 'texto-corto' | 'falta-titulo' | 'enlace' | 'enlace-sin-lectura' | 'enlace-cerrada'
  | 'pdf' | 'pdf-imagen' | 'sin-perfil' | 'ia-sin-clave' | 'ia-clave' | 'ia-permiso' | 'ia-cuota' | 'ia-dia' | 'ia-forma' | 'red' | 'tardo' | 'limite' | 'rechazo' | 'caida' | 'forma' | 'vacia' | 'sin-servidor';

// Los errores viajan como código y la pantalla los muestra en su idioma
export class Falla extends Error {
  codigo: Codigo;
  estado: number;
  dato: string;
  constructor(codigo: Codigo, estado = 502, dato = '') {
    super(dato ? `${codigo}: ${dato}` : codigo);
    this.codigo = codigo;
    this.estado = estado;
    this.dato = dato;
  }
}
