import { describe, it, expect } from 'vitest';
import {
  CATALOGO_CAUSAS, CAUSAS_A_VOTAR, validarVotacion, causasVotadas, verificacionDeSpec, accionSustentada, ordenCatalogo,
} from '../src/compartido/causas.js';
import { normalizarTablero } from '../src/compartido/tablero.js';
import { evaluarDiagnostico } from '../src/servidor/puntuacion/evaluacion.js';
import { fraccionSucursalesCorrectas, SUCURSALES_FOCO } from '../src/servidor/motor/acciones.js';
import config from '../config/simulador.json' with { type: 'json' };
import verificaciones from '../config/verificaciones.json' with { type: 'json' };
import verdad from '../datos/R2_verdad_oculta.json' with { type: 'json' };

const dispersion = { tipo: 'dispersion', variable: 'numTries', variableY: 'diasTotales', medida: 'conteo', estrato: '', filtros: [] };
const histograma = { tipo: 'histograma', variable: 'ventanaCaptura', medida: 'conteo', estrato: '', filtros: [] };

describe('Catálogo de causas', () => {
  it('tiene las 10 causas del caso y toda verificación usada existe en config', () => {
    expect(CATALOGO_CAUSAS).toHaveLength(10);
    expect(CATALOGO_CAUSAS.filter(c => c.tipo === 'raiz').map(c => c.clave).sort())
      .toEqual(['concentracionSucursales', 'cuelloCaptura', 'errorCapturaPrincipal', 'retrabajoIntentos']);
    expect(CATALOGO_CAUSAS.filter(c => c.tipo === 'espuria').map(c => c.id).sort()).toEqual(['cuello_crop', 'perfil', 'scores']);
    expect(Object.keys(verificaciones)).toContain('retrabajo_intentos');
  });

  it('baraja el catálogo de forma estable por partida', () => {
    expect(ordenCatalogo(7).map(c => c.id)).toEqual(ordenCatalogo(7).map(c => c.id));
    expect(ordenCatalogo(7).map(c => c.id).sort()).toEqual(CATALOGO_CAUSAS.map(c => c.id).sort());
  });

  it('deriva la verificación del gráfico de su especificación y de lo registrado', () => {
    expect(verificacionDeSpec(dispersion, ['retrabajo_intentos'])).toBe('retrabajo_intentos');
    expect(verificacionDeSpec(dispersion, [])).toBeNull();
    // Intentos sin una variable de tiempo no prueba el retrabajo
    expect(verificacionDeSpec({ ...dispersion, variableY: 'age' }, ['retrabajo_intentos'])).toBeNull();
    const t = normalizarTablero({ graficos: [{ id: 'g1', spec: histograma }, { id: 'g2', spec: dispersion, verificacionId: 'inventada' }] }, ['medianas_iguales']);
    expect(t.graficos.map(g => g.verificacionId)).toEqual(['medianas_iguales', null]);
    // Sin verificaciones (modo informativo o profesor) no se marca nada
    expect(normalizarTablero({ graficos: [{ id: 'g1', spec: histograma }] }).graficos[0]!.verificacionId).toBeUndefined();
  });

  it('valida la votación: hasta 3 causas del catálogo y gráficos del propio tablero', () => {
    const graficos = [{ id: 'g1', verificacionId: 'medianas_iguales' }, { id: 'g2', verificacionId: 'atorados_sin_plastico' }];
    expect(validarVotacion([], graficos, []).ok).toBe(false);
    expect(validarVotacion(['a', 'b', 'c', 'd'].map(() => ({ causaId: 'x' })), graficos, []).ok).toBe(false);
    const cuatro = ['retrabajo', 'cuello_captura', 'error_captura', 'concentracion'].map(causaId => ({ causaId }));
    expect(validarVotacion(cuatro, graficos, []).ok).toBe(false);
    expect(CAUSAS_A_VOTAR).toBe(3);
    const r = validarVotacion([{ causaId: 'cuello_captura', graficoId: 'g1' }, { causaId: 'plastico', graficoId: 'g2' }, { causaId: 'cuello_captura' }], graficos, ['medianas_iguales']);
    expect(r.ok && r.causas).toEqual([
      { causaId: 'cuello_captura', graficoId: 'g1', verificacionId: 'medianas_iguales' },
      // la verificación del gráfico no la registró el participante
      { causaId: 'plastico', graficoId: 'g2', verificacionId: null },
    ]);
  });

  it('el diagnóstico suma las 4 causas raíz verificadas a lo largo de los ciclos', () => {
    const causas = causasVotadas([
      { ciclo: 1, causas: [
        { causaId: 'retrabajo', graficoId: 'a', verificacionId: 'retrabajo_intentos' },
        { causaId: 'cuello_captura', graficoId: 'b', verificacionId: 'medianas_iguales' },
        { causaId: 'error_captura', graficoId: null, verificacionId: null },
      ] },
      { ciclo: 2, causas: [
        { causaId: 'error_captura', graficoId: 'c', verificacionId: 'error_captura_frecuente' },
        { causaId: 'concentracion', graficoId: 'd', verificacionId: 'concentracion_sucursales' },
      ] },
    ]);
    const r = evaluarDiagnostico(causas, config.puntuacion.diagnostico);
    expect(r.puntos).toBe(300);
  });

  it('las causas espurias penalizan, las secundarias son hallazgos válidos sin puntos y sin gráfico no suma', () => {
    const causas = causasVotadas([{ ciclo: 1, causas: [
      { causaId: 'cuello_captura', graficoId: 'b', verificacionId: 'medianas_iguales' },
      { causaId: 'plastico', graficoId: 'p', verificacionId: 'atorados_sin_plastico' },
      { causaId: 'cuello_crop', graficoId: null, verificacionId: null },
    ] }, { ciclo: 2, causas: [{ causaId: 'retrabajo', graficoId: null, verificacionId: null }] }]);
    const r = evaluarDiagnostico(causas, config.puntuacion.diagnostico);
    expect(r.puntos).toBe(80 - 40);
    expect(r.causas.find(c => c.id === 'plastico')).toMatchObject({ tipo: 'secundaria', verificada: true, puntos: 0 });
    expect(r.causas.find(c => c.id === 'retrabajo')).toMatchObject({ verificada: false, puntos: 0 });
  });

  it('una acción está sustentada si la causa que ataca tiene una verificación registrada', () => {
    expect(accionSustentada(2, ['concentracion_sucursales'])).toBe(true);
    expect(accionSustentada(6, ['medianas_iguales', 'concentracion_sucursales'])).toBe(false);
    expect(accionSustentada(5, ['atorados_sin_plastico'])).toBe(true);
  });

  it('la capacitación focalizada usa las sucursales de la verdad oculta', () => {
    expect(SUCURSALES_FOCO).toEqual(verdad.sucursales_foco);
    expect(fraccionSucursalesCorrectas(verdad.sucursales_foco)).toBe(1);
    expect(fraccionSucursalesCorrectas([verdad.sucursales_foco[0]!, 214, 243])).toBeCloseTo(1 / 3);
    // Solo cuentan las primeras 3 sucursales nombradas
    expect(fraccionSucursalesCorrectas([214, 243, 631, ...verdad.sucursales_foco])).toBe(0);
  });
});
