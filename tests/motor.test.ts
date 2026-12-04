import { describe, it, expect } from 'vitest';
import { crearPartida, elegirAcciones, declararCompromiso, procesarCiclo } from '../src/servidor/motor/ciclos.js';
import { evaluarPartida, determinarDesenlace } from '../src/servidor/puntuacion/evaluacion.js';
import { HITOS } from '../src/compartido/metodo.js';
import type { Hito } from '../src/compartido/metodo.js';

// Método observado con los primeros n hitos cumplidos
function metodo(n: number, capacitoSinEstratificar = false) {
  const ids = Object.keys(HITOS) as Hito[];
  return { hitos: Object.fromEntries(ids.map((h, i) => [h, i < n])) as Record<Hito, boolean>, capacitoSinEstratificar };
}
import type { KPIs } from '../src/servidor/motor/kpis.js';
import config from '../config/simulador.json' with { type: 'json' };
import verdad from '../datos/R2_verdad_oculta.json' with { type: 'json' };
import { causasVotadas } from '../src/compartido/causas.js';

const kpisBase: KPIs = { ...config.kpisIniciales };

function jugarPartida(opts: {
  accionesCiclo1: number[];
  accionesCiclo2?: number[];
  sucursales?: number[];
}): ReturnType<typeof crearPartida> {
  const partida = crearPartida(kpisBase, 20260825);

  for (let ciclo = 1; ciclo <= 4; ciclo++) {
    let acciones: { accionId: number; cicloElegido: number; sucursalesNombradas?: number[] | undefined }[] = [];

    if (ciclo === 1) {
      acciones = opts.accionesCiclo1.map((id) => ({
        accionId: id,
        cicloElegido: ciclo,
        sucursalesNombradas: opts.sucursales,
      }));
    } else if (ciclo === 2 && opts.accionesCiclo2) {
      acciones = opts.accionesCiclo2.map((id) => ({
        accionId: id,
        cicloElegido: ciclo,
      }));
    }

    if (acciones.length > 0) {
      elegirAcciones(partida, acciones, config.acciones);
    }

    const meta = partida.kpis.ventanaCapturaMedia;
    declararCompromiso(partida, 'ventanaCapturaMedia', meta);
    procesarCiclo(partida, config.acciones, config.eventos);

    if (partida.terminada) break;
  }

  return partida;
}

// Causas votadas con su gráfico de respaldo: la clave es la causa del catálogo, el valor la verificación del gráfico
function votadas(...ciclos: Record<string, string | null>[]) {
  return causasVotadas(ciclos.map((c, i) => ({
    ciclo: i + 1,
    causas: Object.entries(c).map(([causaId, verificacionId]) => ({ causaId, graficoId: verificacionId ? `g-${causaId}` : null, verificacionId })),
  })));
}
const HERRAMIENTAS = ['histograma', 'pareto', 'dispersion', 'tabla_dinamica', 'carta_control'];
const FOCO = verdad.sucursales_foco;

describe('Desenlaces', () => {
  it('Reconversión: las 4 causas reales con gráficos y las acciones 1 y 2 en las sucursales de foco', () => {
    const partida = jugarPartida({ accionesCiclo1: [1, 2], sucursales: FOCO });
    const desglose = evaluarPartida(
      partida, kpisBase,
      votadas(
        { retrabajo: 'retrabajo_intentos', cuello_captura: 'medianas_iguales', error_captura: 'error_captura_frecuente' },
        { concentracion: 'concentracion_sucursales', retrabajo: 'retrabajo_intentos' },
      ),
      6, 2, 0, HERRAMIENTAS, metodo(5), config.puntuacion,
    );
    expect(desglose.diagnostico).toBe(300);
    expect(determinarDesenlace(desglose.total, partida.destituido, config.desenlaces).id).toBe('reconversion');
  });

  it('Capacitar en otras sucursales tiene efecto proporcional', () => {
    const foco = jugarPartida({ accionesCiclo1: [2], sucursales: FOCO });
    const una = jugarPartida({ accionesCiclo1: [2], sucursales: [FOCO[0]!, 214, 243] });
    const ninguna = jugarPartida({ accionesCiclo1: [2], sucursales: [214, 243, 631] });
    expect(foco.kpis.erroresCaptura).toBeLessThan(una.kpis.erroresCaptura);
    expect(una.kpis.erroresCaptura).toBeLessThan(ninguna.kpis.erroresCaptura);
    expect(ninguna.kpis.erroresCaptura).toBe(kpisBase.erroresCaptura);
  });

  it('Quien vota CrOP y capacita a las 18 no supera Sobreviviste, aun con buen método', () => {
    const partida = jugarPartida({ accionesCiclo1: [3] });
    const desglose = evaluarPartida(
      partida, kpisBase,
      votadas({ cuello_crop: null, error_captura: 'error_captura_frecuente', cuello_captura: 'medianas_iguales' }),
      6, 2, 0, HERRAMIENTAS, metodo(5, true), config.puntuacion,
    );
    expect(desglose.total).toBeLessThan(650);
    expect(['sobreviviste', 'en_la_mira', 'destituido']).toContain(determinarDesenlace(desglose.total, partida.destituido, config.desenlaces).id);
  });

  it('Los hallazgos secundarios (plástico y buró) no suman al diagnóstico', () => {
    const partida = jugarPartida({ accionesCiclo1: [4, 5] });
    const desglose = evaluarPartida(
      partida, kpisBase,
      votadas({ plastico: 'atorados_sin_plastico', buro: 'secuencia_buro' }),
      2, 0, 0, HERRAMIENTAS, metodo(3), config.puntuacion,
    );
    expect(desglose.diagnostico).toBe(0);
    expect(desglose.causas.every(c => c.tipo === 'secundaria' && c.puntos === 0)).toBe(true);
    expect(determinarDesenlace(desglose.total, partida.destituido, config.desenlaces).id).not.toBe('reconversion');
  });

  it('Destituido: no toma acciones y promete imposibles', () => {
    const partida = crearPartida(kpisBase, 20260825);

    for (let ciclo = 1; ciclo <= 4; ciclo++) {
      declararCompromiso(partida, 'ventanaCapturaMedia', -100);
      procesarCiclo(partida, config.acciones, config.eventos);
      if (partida.terminada) break;
    }

    const desenlace = determinarDesenlace(0, partida.destituido, config.desenlaces);
    expect(partida.destituido).toBe(true);
    expect(desenlace.id).toBe('destituido');
  });

  it('El motor respeta los 4 ciclos', () => {
    const partida = jugarPartida({ accionesCiclo1: [1, 2], sucursales: FOCO });
    expect(partida.resultadosCiclo.length).toBe(4);
    expect(partida.terminada).toBe(true);
  });
});
