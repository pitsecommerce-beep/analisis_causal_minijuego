// Catálogo fijo de causas que el equipo vota al cierre de cada ciclo y cómo se respaldan con datos.
// Módulo puro compartido por cliente y servidor.

export const CAUSAS_A_VOTAR = 3;

// Claves de la solución del caso. Las secundarias son válidas pero no suman al diagnóstico.
export type ClaveCausa =
  | 'retrabajoIntentos' | 'cuelloCaptura' | 'errorCapturaPrincipal' | 'concentracionSucursales'
  | 'fugaAprobadosSinPlastico' | 'secuenciaTardiaBuro';

export type TipoCausa = 'raiz' | 'secundaria' | 'neutra' | 'espuria';

export interface CausaCatalogo {
  id: string;
  // Clave de la solución que respalda, si la hay
  clave: ClaveCausa | null;
  tipo: TipoCausa;
}

// El texto visible vive en i18n (votacion.causas.<id>), neutro para no revelar cuál es correcta
export const CATALOGO_CAUSAS: CausaCatalogo[] = [
  { id: 'retrabajo', clave: 'retrabajoIntentos', tipo: 'raiz' },
  { id: 'cuello_captura', clave: 'cuelloCaptura', tipo: 'raiz' },
  { id: 'cuello_crop', clave: null, tipo: 'espuria' },
  { id: 'error_captura', clave: 'errorCapturaPrincipal', tipo: 'raiz' },
  { id: 'concentracion', clave: 'concentracionSucursales', tipo: 'raiz' },
  { id: 'documentos', clave: null, tipo: 'neutra' },
  { id: 'plastico', clave: 'fugaAprobadosSinPlastico', tipo: 'secundaria' },
  { id: 'buro', clave: 'secuenciaTardiaBuro', tipo: 'secundaria' },
  { id: 'perfil', clave: null, tipo: 'espuria' },
  { id: 'scores', clave: null, tipo: 'espuria' },
];

export const causaPorId = (id: string) => CATALOGO_CAUSAS.find(c => c.id === id);

// Qué causas del catálogo respalda cada verificación de config/verificaciones.json
export const CAUSAS_POR_VERIFICACION: Record<string, string[]> = {
  retrabajo_intentos: ['retrabajo'],
  medianas_iguales: ['cuello_captura'],
  error_captura_frecuente: ['error_captura'],
  errores_captura_interfaz: ['error_captura'],
  concentracion_sucursales: ['concentracion'],
  quejas_reproceso_documental: ['documentos'],
  atorados_sin_plastico: ['plastico'],
  secuencia_buro: ['buro'],
  trabajo_perdido_buro: ['buro'],
};

export function respalda(verificacionId: string | null | undefined, causaId: string): boolean {
  return !!verificacionId && (CAUSAS_POR_VERIFICACION[verificacionId] ?? []).includes(causaId);
}

// Qué análisis registra cada verificación: herramienta usada y columnas que intervienen.
// `requiere`, si existe, exige además al menos una de esas columnas.
export interface ReglaVerificacion { columnas: string[]; herramientas: string[]; requiere?: string[] }

export const REGLAS_VERIFICACION: Record<string, ReglaVerificacion> = {
  retrabajo_intentos: { columnas: ['numTries', 'intentos'], requiere: ['diasTotales', 'ventanaCaptura', 'solicitudVentanaCaptura'], herramientas: ['dispersion', 'caja', 'tabla_dinamica'] },
  medianas_iguales: { columnas: ['ventanaCaptura', 'dateFirstInput', 'dateLastInput'], herramientas: ['histograma', 'carta_control', 'caja', 'pareto'] },
  errores_captura_interfaz: { columnas: ['comments', 'erroresCaptura'], herramientas: ['pareto', 'tabla_dinamica'] },
  trabajo_perdido_buro: { columnas: ['creditBureauRunDate', 'creditBureauResult', 'rechazoBuroTrasReproceso'], herramientas: ['pareto', 'tabla_dinamica', 'caja'] },
  error_captura_frecuente: { columnas: ['comments', 'erroresComentario', 'erroresCaptura'], herramientas: ['pareto', 'tabla_dinamica'] },
  atorados_sin_plastico: { columnas: ['lastStatus', 'datePlasticSent', 'aprobadaSinTarjeta'], herramientas: ['pareto', 'tabla_dinamica'] },
  concentracion_sucursales: { columnas: ['branchNum'], herramientas: ['pareto', 'tabla_dinamica', 'caja'] },
  secuencia_buro: { columnas: ['creditBureauRunDate', 'dateDocsSent', 'diasHastaBuro', 'rechazoBuroTrasReproceso'], herramientas: ['pareto', 'tabla_dinamica', 'histograma', 'caja'] },
  quejas_reproceso_documental: { columnas: ['categoriaPrimaria', 'categoriaQueja'], herramientas: ['pareto', 'tabla_dinamica'] },
};

export function cumpleRegla(regla: ReglaVerificacion, herramienta: string, columnas: string[]): boolean {
  return regla.herramientas.includes(herramienta)
    && columnas.some(c => regla.columnas.includes(c))
    && (!regla.requiere || columnas.some(c => regla.requiere!.includes(c)));
}

// Verificaciones que respalda un análisis (herramienta y columnas)
export function verificacionesDe(herramienta: string, columnas: string[]): string[] {
  return Object.entries(REGLAS_VERIFICACION).filter(([, r]) => cumpleRegla(r, herramienta, columnas)).map(([id]) => id);
}

// Acciones del simulador y la causa del catálogo que atacan. Las de causa raíz cuentan para el método.
export const CAUSAS_POR_ACCION: Record<number, { causas: string[]; raiz: boolean }> = {
  1: { causas: ['retrabajo', 'documentos', 'error_captura'], raiz: true },
  2: { causas: ['concentracion', 'error_captura', 'retrabajo'], raiz: true },
  3: { causas: ['error_captura'], raiz: false },
  4: { causas: ['buro'], raiz: false },
  5: { causas: ['plastico'], raiz: false },
  6: { causas: ['cuello_crop'], raiz: false },
  7: { causas: ['perfil'], raiz: false },
  8: { causas: ['scores'], raiz: false },
  9: { causas: ['cuello_captura'], raiz: false },
  10: { causas: ['cuello_captura', 'retrabajo'], raiz: false },
};

// Una acción está sustentada si alguna de sus causas quedó respaldada por una verificación registrada
export function accionSustentada(accionId: number, verificaciones: string[]): boolean {
  const causas = CAUSAS_POR_ACCION[accionId]?.causas ?? [];
  return verificaciones.some(v => causas.some(c => respalda(v, c)));
}

// ── Votación ──

export interface CausaVotada {
  causaId: string;
  // Gráfico del Tablero que la respalda
  graficoId: string | null;
  // Verificación del gráfico ligado al momento de votar (la valida el servidor)
  verificacionId: string | null;
}

export interface Votacion {
  ciclo: number;
  causas: CausaVotada[];
}

export interface GraficoRespaldo { id: string; verificacionId?: string | null }

// Limpia la votación que llega del navegador. Solo conserva la verificación del gráfico si el
// gráfico existe en el Tablero y su verificación fue registrada por el participante.
export function validarVotacion(
  entrada: unknown, graficos: GraficoRespaldo[], verificacionesJugador: string[],
): { ok: true; causas: CausaVotada[] } | { ok: false; error: string } {
  const crudas = Array.isArray(entrada) ? entrada : [];
  const vistas = new Set<string>();
  const causas: CausaVotada[] = [];
  for (const x of crudas) {
    const v = (x ?? {}) as Record<string, unknown>;
    const causaId = typeof v['causaId'] === 'string' ? v['causaId'] : '';
    if (!causaPorId(causaId) || vistas.has(causaId)) continue;
    vistas.add(causaId);
    const g = graficos.find(y => y.id === v['graficoId']);
    const verif = g?.verificacionId && verificacionesJugador.includes(g.verificacionId) ? g.verificacionId : null;
    causas.push({ causaId, graficoId: g?.id ?? null, verificacionId: verif });
  }
  if (causas.length === 0) return { ok: false, error: 'Elige al menos una causa.' };
  if (causas.length > CAUSAS_A_VOTAR) return { ok: false, error: `Elige como máximo ${CAUSAS_A_VOTAR} causas.` };
  return { ok: true, causas };
}

export const verificada = (c: CausaVotada) => respalda(c.verificacionId, c.causaId);

export function ultimaVotacion(votaciones: Votacion[]): Votacion | null {
  return votaciones.reduce<Votacion | null>((u, v) => (!u || v.ciclo >= u.ciclo ? v : u), null);
}

export interface CausaEvaluable { id: string; tipo: TipoCausa; clave: ClaveCausa | null; verificada: boolean }

// Todas las causas votadas en la partida, una vez cada una. Si se votó en varios ciclos,
// cuenta la versión verificada si alguna lo estuvo.
export function causasVotadas(votaciones: Votacion[]): CausaEvaluable[] {
  const porId = new Map<string, CausaEvaluable>();
  for (const v of [...votaciones].sort((a, b) => a.ciclo - b.ciclo)) {
    for (const c of v.causas) {
      const cat = causaPorId(c.causaId);
      if (!cat) continue;
      const previa = porId.get(cat.id);
      porId.set(cat.id, { id: cat.id, tipo: cat.tipo, clave: cat.clave, verificada: (previa?.verificada ?? false) || verificada(c) });
    }
  }
  return [...porId.values()];
}

// Orden aleatorio estable por partida
export function ordenCatalogo(semilla: number): CausaCatalogo[] {
  let s = (Math.abs(Math.floor(semilla)) % 2147483646) + 1;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lista = [...CATALOGO_CAUSAS];
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
  }
  return lista;
}

// ── Verificación de un gráfico guardado ──
// Se deriva de su especificación, así el servidor no depende de lo que diga el navegador.

export interface SpecMinima {
  tipo?: unknown; variable?: unknown; variableY?: unknown; medida?: unknown; campoMedida?: unknown; estrato?: unknown;
  filtros?: unknown;
}

const CAMPO_EVENTOS = 'comments';

export function herramientaDeTipo(tipo: string): string {
  switch (tipo) {
    case 'pareto': case 'pareto_eventos': case 'pareto_etapas': case 'pareto_comparativo': return 'pareto';
    case 'corrida': return 'diagrama_corrida';
    case 'control': return 'carta_control';
    case 'pivote': return 'tabla_dinamica';
    default: return tipo;
  }
}

export function columnasDeSpec(spec: SpecMinima): string[] {
  const txt = (v: unknown) => (typeof v === 'string' ? v : '');
  const tipo = txt(spec.tipo);
  const medida = txt(spec.medida);
  const variable = tipo === 'pareto_eventos' ? CAMPO_EVENTOS : tipo === 'pareto_etapas' ? 'ventanaCaptura' : txt(spec.variable);
  const filtros = Array.isArray(spec.filtros) ? spec.filtros.map(f => txt((f as Record<string, unknown>)?.['campo'])) : [];
  const campoMedida = medida && medida !== 'conteo' && medida !== 'porcentaje' ? txt(spec.campoMedida) : '';
  return [...new Set([variable, txt(spec.variableY), campoMedida, txt(spec.estrato), ...filtros].filter(Boolean))];
}

// Primera verificación registrada por el participante que respalda el gráfico
export function verificacionDeSpec(spec: SpecMinima, registradas: string[]): string | null {
  const herramienta = herramientaDeTipo(typeof spec.tipo === 'string' ? spec.tipo : '');
  return verificacionesDe(herramienta, columnasDeSpec(spec)).find(id => registradas.includes(id)) ?? null;
}
