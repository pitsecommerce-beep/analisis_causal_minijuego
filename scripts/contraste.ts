// Verifica contraste AA de los pares de colores de la interfaz, leyendo los tokens de variables.css.
// Texto normal 4.5:1; texto de 18 px o más y bordes de controles 3:1.
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/cliente/estilos/variables.css', import.meta.url), 'utf8');
const raiz = css.slice(css.indexOf(':root'), css.indexOf('}'));
const tokens = Object.fromEntries([...raiz.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(m => [m[1]!, m[2]!]));

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

type Par = [primer: string, fondo: string, minimo: number, uso: string];
const TEXTO = 4.5, GRANDE = 3, CONTROL = 3;
const fondos = ['fondo', 'superficie', 'superficie-alt'];
const pares: Par[] = [
  ...fondos.flatMap(f => [
    ['color-texto', `color-${f}`, TEXTO, 'texto principal'] as Par,
    ['color-texto-secundario', `color-${f}`, TEXTO, 'etiquetas y ayudas'] as Par,
    ['color-texto-terciario', `color-${f}`, GRANDE, 'solo texto de 18 px o más / decorativo'] as Par,
    ['color-primario', `color-${f}`, TEXTO, 'enlaces, pestaña activa, botón terciario'] as Par,
    ['color-borde-control', `color-${f}`, CONTROL, 'borde de campos y botones secundarios'] as Par,
  ]),
  ['color-texto-secundario', 'color-fila-alterna', TEXTO, 'tabla, fila alterna'],
  ['color-texto', 'color-primario-suave', TEXTO, 'selección'],
  ['color-primario', 'color-primario-suave', TEXTO, 'chip activo, pestaña, tarjeta elegida'],
  ['color-primario', 'color-primario-suave-activo', TEXTO, 'botón terciario presionado'],
  ['color-sobre-primario', 'color-primario', TEXTO, 'botón principal'],
  ['color-sobre-primario', 'color-primario-hover', TEXTO, 'botón principal, hover'],
  ['color-sobre-primario', 'color-primario-activo', TEXTO, 'botón principal, presionado'],
  ['color-sobre-primario', 'color-tooltip', TEXTO, 'tooltip'],
  ['color-texto', 'color-superficie-presionada', TEXTO, 'botón secundario presionado'],
  ['color-marca', 'color-superficie', TEXTO, 'nombre del simulador'],
  ['color-acento-texto', 'color-superficie', TEXTO, 'texto dorado'],
  ['color-acento-texto', 'color-acento-suave', TEXTO, 'avisos del consejo'],
  ['color-acento', 'color-superficie', GRANDE, 'detalles dorados (no texto pequeño)'],
  ...(['exito', 'peligro', 'advertencia', 'info'] as const).flatMap(t => [
    [`color-${t}`, 'color-superficie', TEXTO, `${t} sobre blanco`] as Par,
    [`color-${t}`, `color-${t}-suave`, TEXTO, `${t} sobre su fondo suave`] as Par,
  ]),
  ['color-peligro', 'color-superficie', CONTROL, 'borde del botón de peligro'],
  ['color-primario', 'color-superficie', CONTROL, 'borde de foco y de campo activo'],
];

let fallas = 0;
for (const [a, b, min, uso] of pares) {
  const ca = tokens[a], cb = tokens[b];
  if (!ca || !cb) { console.log(`FALTA  ${a} / ${b}`); fallas++; continue; }
  const r = contraste(ca, cb);
  const ok = r >= min;
  if (!ok) fallas++;
  console.log(`${ok ? 'ok   ' : 'FALLA'}  ${r.toFixed(2).padStart(5)} (mín ${min})  ${a} sobre ${b}  [${uso}]`);
}
console.log(fallas ? `\n${fallas} pares por debajo de AA.` : '\nTodos los pares cumplen AA.');
process.exit(fallas ? 1 : 0);
