import { plano } from './texto.ts';

const pegado = (s: string) => plano(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Búsquedas ya armadas para los sitios que la app no recorre: remoto, México, última semana
export const BUSQUEDAS: { id: string; nombre: string; url: (q: string) => string }[] = [
  { id: 'linkedin', nombre: 'LinkedIn', url: (q) => `https://www.linkedin.com/jobs/search/?${new URLSearchParams({ keywords: q, location: 'Mexico', f_WT: '2', f_E: '1,2,3', f_TPR: 'r604800', sortBy: 'DD' })}` },
  { id: 'indeed', nombre: 'Indeed', url: (q) => `https://mx.indeed.com/jobs?${new URLSearchParams({ q: `${q} remoto`, fromage: '7', sort: 'date' })}` },
  { id: 'occ', nombre: 'OCC', url: (q) => `https://www.occ.com.mx/empleos/de-${pegado(q)}/tipo-home-office-remoto/` },
  { id: 'computrabajo', nombre: 'Computrabajo', url: (q) => `https://mx.computrabajo.com/trabajo-de-${pegado(q)}-en-remoto` },
];
export const PUESTOS = ['desarrollador java', 'desarrollador react', 'desarrollador full stack', 'desarrollador node', 'programador junior'];
