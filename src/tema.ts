import { useEffect, useState } from 'react';

export type Tema = 'claro' | 'oscuro';
const CLAVE = 'criba-tema';
const sistema = matchMedia('(prefers-color-scheme: dark)');

const elegido = (): Tema | null => {
  try { const t = localStorage.getItem(CLAVE); return t === 'claro' || t === 'oscuro' ? t : null; } catch { return null; }
};

// Sigue al sistema hasta que la persona elige un tema
export function useTema(): [Tema, () => void] {
  const [tema, setTema] = useState<Tema>(() => elegido() ?? (sistema.matches ? 'oscuro' : 'claro'));
  useEffect(() => {
    const seguir = () => { if (!elegido()) setTema(sistema.matches ? 'oscuro' : 'claro'); };
    sistema.addEventListener('change', seguir);
    return () => sistema.removeEventListener('change', seguir);
  }, []);
  const alternar = () => {
    const t = tema === 'claro' ? 'oscuro' : 'claro';
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem(CLAVE, t); } catch { /* sin permiso: dura hasta cerrar */ }
    setTema(t);
  };
  // Se aplica antes de pintar para que no parpadee
  if (document.documentElement.dataset.tema !== tema) document.documentElement.dataset.tema = tema;
  return [tema, alternar];
}
