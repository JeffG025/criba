import { spawn } from 'node:child_process';
import { join } from 'node:path';

// Levanta el servidor y Vite juntos; si uno se cierra, se cierra el otro
const raiz = join(import.meta.dirname, '..');
const hijos = [
  ['--disable-warning=ExperimentalWarning', '--env-file-if-exists=.env', '--watch', 'servidor/index.ts'],
  ['node_modules/vite/bin/vite.js', '--port', '5200', '--strictPort'],
].map((args) => spawn(process.execPath, args, { cwd: raiz, stdio: 'inherit' }));
const cerrar = () => { hijos.forEach((h) => h.kill()); process.exit(); };
hijos.forEach((h) => h.on('exit', cerrar));
process.on('SIGINT', cerrar);
process.on('SIGTERM', cerrar);
