import { useState, useEffect, useRef } from 'react';
import { api } from '../api.js';
import { useUI } from './ui/Notificaciones.js';
import { VotacionCiclo } from './VotacionCiclo.js';
import { AvisoBetancourt } from './Betancourt.js';
import { useSesion } from '../i18n.js';
import { localeActual } from '../analisis.js';
import type { Votacion } from '../../compartido/causas.js';

interface Props {
  estado: any;
  onEstadoCambio: (estado: any) => void;
  sucursales: number[];
  onIrAnalisis: () => void;
}

const MAX_SUCURSALES = 3;

// Decisiones del ciclo dentro de la Sala de Juntas: acciones, compromiso y cierre con la votación de causas
export function TabDecisiones({ estado, onEstadoCambio, sucursales, onIrAnalisis }: Props) {
  const { t } = useSesion();
  const nombreMetrica = (id: string) => t(`metricas.${id}`);
  const unidad = (u?: string) => (u === 'dias' ? t('decisiones.dias') : u ?? '');
  const { avisar, avisarDeshacer, confirmar } = useUI();
  const [acciones, setAcciones] = useState<any[]>([]);
  const [metricas, setMetricas] = useState<any[]>([]);
  const [seleccionadas, setSeleccionadas] = useState<number[]>([]);
  const [sucursalesPorAccion, setSucursalesPorAccion] = useState<Record<number, number[]>>({});
  const [metricaComp, setMetricaComp] = useState('');
  const [valorComp, setValorComp] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [procesando, setProcesando] = useState<'acciones' | 'compromiso' | 'avanzar' | null>(null);
  const [compromisoDeclarado, setCompromisoDeclarado] = useState(false);
  const [votando, setVotando] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([api.config.acciones(), api.config.metricas()])
      .then(([a, m]) => { setAcciones(a); setMetricas(m); })
      .catch(() => setError(t('comun.errorCarga')));
  }, []);

  const ciclo = estado?.cicloActual ?? 1;
  const yaElegidas: number[] = (estado?.accionesElegidas ?? []).map((a: any) => a.accionId);
  const presupuesto = estado?.presupuestoDisponible ?? 0;
  const kpis = estado?.kpis;
  const ultimoResultado = (estado?.resultadosCiclo ?? []).at(-1);
  const costoSeleccion = seleccionadas.reduce((s, id) => s + (acciones.find(x => x.id === id)?.costo ?? 0), 0);
  const nombreAccion = (id: number) => acciones.find(x => x.id === id)?.nombre ?? t('decisiones.accion', { n: id });

  function toggleAccion(id: number) {
    if (yaElegidas.includes(id) || procesando) return;
    if (!seleccionadas.includes(id)) { setSeleccionadas(prev => [...prev, id]); return; }
    // Quitar no pide confirmación: se avisa con la opción de deshacer
    const previas = sucursalesPorAccion[id];
    setSeleccionadas(prev => prev.filter(x => x !== id));
    setErrores(e => ({ ...e, [`suc-${id}`]: '' }));
    avisarDeshacer(t('decisiones.quitada', { nombre: nombreAccion(id) }), () => {
      setSeleccionadas(prev => (prev.includes(id) ? prev : [...prev, id]));
      if (previas) setSucursalesPorAccion(s => ({ ...s, [id]: previas }));
    });
  }

  function alternarSucursal(accionId: number, s: number) {
    setErrores(e => ({ ...e, [`suc-${accionId}`]: '' }));
    setSucursalesPorAccion(prev => {
      const actuales = prev[accionId] ?? [];
      const nuevas = actuales.includes(s) ? actuales.filter(x => x !== s) : actuales.length < MAX_SUCURSALES ? [...actuales, s] : actuales;
      return { ...prev, [accionId]: nuevas };
    });
  }

  async function confirmarAcciones() {
    if (seleccionadas.length === 0 || procesando) return;
    const faltan = seleccionadas.filter(id => acciones.find(a => a.id === id)?.requiereSucursales && !(sucursalesPorAccion[id]?.length));
    if (faltan.length) {
      setErrores(e => ({ ...e, ...Object.fromEntries(faltan.map(id => [`suc-${id}`, t('decisiones.faltanSucursales', { n: MAX_SUCURSALES })])) }));
      return;
    }
    const ok = await confirmar({
      titulo: seleccionadas.length === 1 ? t('decisiones.confirmarTitulo1') : t('decisiones.confirmarTitulo', { n: seleccionadas.length }),
      mensaje: (
        <>
          <ul style={{ margin: '0 0 8px 16px' }}>{seleccionadas.map(id => <li key={id}>{nombreAccion(id)}</li>)}</ul>
          {t('decisiones.confirmarMensaje', { costo: costoSeleccion })}
        </>
      ),
      textoConfirmar: t('decisiones.confirmarAcciones'),
      tono: 'advertencia',
      icono: 'acciones',
    });
    if (!ok) return;
    setError('');
    setProcesando('acciones');
    try {
      const res = await api.partida.acciones(seleccionadas.map(id => (sucursalesPorAccion[id]?.length ? { accionId: id, sucursales: sucursalesPorAccion[id] } : { accionId: id })));
      onEstadoCambio(res);
      setSeleccionadas([]);
      setSucursalesPorAccion({});
      if (res?.avisos?.length) setAvisos(res.avisos);
      avisar('exito', t('decisiones.confirmadas'), t('decisiones.presupuestoRestante', { n: res?.presupuestoDisponible ?? presupuesto - costoSeleccion }));
    } catch (err: any) {
      setError(String(err?.message ?? '').startsWith('Presupuesto insuficiente') ? t('decisiones.sinPresupuesto') : t('decisiones.error'));
    }
    setProcesando(null);
  }

  async function declararCompromiso() {
    if (procesando) return;
    if (!metricaComp) { setErrores(e => ({ ...e, metrica: t('decisiones.faltaMetrica') })); return; }
    const valor = Number(valorComp.replace(',', '.'));
    if (valorComp.trim() === '' || !Number.isFinite(valor)) { setErrores(e => ({ ...e, valor: t('decisiones.valorInvalido') })); return; }
    setError('');
    setProcesando('compromiso');
    try {
      await api.partida.compromiso(metricaComp, valor);
      setCompromisoDeclarado(true);
    } catch {
      setError(t('decisiones.error'));
    }
    setProcesando(null);
  }

  // Cerrar el ciclo: primero se votan las causas y enseguida avanza
  async function avanzar(_votaciones: Votacion[]) {
    setVotando(false);
    setProcesando('avanzar');
    setError('');
    try {
      const res = await api.partida.avanzar();
      onEstadoCambio(res.estado);
      setCompromisoDeclarado(false);
      setMetricaComp('');
      setValorComp('');
      setSeleccionadas([]);
    } catch {
      setError(t('decisiones.error'));
    }
    setProcesando(null);
  }

  const metricaActual = metricas.find(m => m.id === metricaComp);
  const valorActual = metricaComp && kpis ? kpis[metricaComp] : null;
  const hayPendientes = seleccionadas.length > 0;

  return (
    <section className="decisiones" aria-labelledby="decisiones-titulo">
      <header className="decisiones-cabecera">
        <h2 id="decisiones-titulo" className="seccion-titulo"><span className="seccion-numero">{ciclo}</span>{t('decisiones.titulo', { n: ciclo })}</h2>
        <p className="datos-nota">{t('decisiones.ayuda')}</p>
      </header>

      {ultimoResultado && <ResultadoCiclo r={ultimoResultado} metricas={metricas} nombre={nombreMetrica} unidad={unidad} />}

      <div className="grid-2">
        <div>
          <div className="decisiones-subtitulo">
            <h3>{t('decisiones.disponibles')}</h3>
            <span className="presupuesto">
              <strong>${presupuesto}</strong>
              {costoSeleccion > 0 && <span className="presupuesto-gasto"> (-${costoSeleccion})</span>}
            </span>
          </div>

          {acciones.length === 0 && !error && <div className="esq-lista">{Array.from({ length: 5 }, (_, i) => <div key={i} className="esq-linea esq-alta" />)}</div>}
          <div className="acciones-lista">
            {acciones.map(a => {
              const yaElegida = yaElegidas.includes(a.id);
              const sel = seleccionadas.includes(a.id);
              const noAlcanza = !yaElegida && !sel && a.costo > presupuesto - costoSeleccion;
              const errSuc = errores[`suc-${a.id}`];
              return (
                <div key={a.id} className={`accion-card ${sel ? 'seleccionada' : ''} ${yaElegida || noAlcanza ? 'deshabilitada' : ''}`}>
                  <button type="button" className="accion-card-boton" role="checkbox" aria-checked={sel || yaElegida}
                    disabled={yaElegida || noAlcanza || !!procesando} onClick={() => toggleAccion(a.id)}>
                    <span className="accion-card-texto">
                      <span className="accion-nombre">{a.nombre}</span>
                      <span className="accion-descripcion">{a.descripcion}</span>
                    </span>
                    <span className="accion-costo">
                      <strong>${a.costo}</strong>
                      <span>{yaElegida ? t('decisiones.yaElegida') : a.demora === 0 ? t('decisiones.inmediata') : a.demora === 1 ? t('decisiones.unCiclo') : t('decisiones.ciclos', { n: a.demora })}</span>
                    </span>
                  </button>
                  {sel && a.requiereSucursales && (
                    <fieldset className="accion-sucursales" aria-describedby={errSuc ? `suc-err-${a.id}` : undefined}>
                      <legend className="campo-label">{t('decisiones.sucursales', { n: MAX_SUCURSALES })}</legend>
                      <div className="chips">
                        {sucursales.map(s => {
                          const activa = (sucursalesPorAccion[a.id] ?? []).includes(s);
                          return (
                            <button key={s} type="button" className={`chip ${activa ? 'activo' : ''}`} aria-pressed={activa}
                              disabled={!activa && (sucursalesPorAccion[a.id]?.length ?? 0) >= MAX_SUCURSALES}
                              onClick={() => alternarSucursal(a.id, s)}>{s}</button>
                          );
                        })}
                      </div>
                      {errSuc && <p id={`suc-err-${a.id}`} className="campo-error">{errSuc}</p>}
                    </fieldset>
                  )}
                </div>
              );
            })}
          </div>
          {hayPendientes && (
            <button className="btn-primario btn-bloque" onClick={confirmarAcciones} disabled={!!procesando || costoSeleccion > presupuesto} aria-busy={procesando === 'acciones'}>
              {procesando === 'acciones' ? t('comun.enviando')
                : seleccionadas.length === 1 ? t('decisiones.confirmar1', { costo: costoSeleccion }) : t('decisiones.confirmarN', { n: seleccionadas.length, costo: costoSeleccion })}
            </button>
          )}
        </div>

        <div>
          <div className="decisiones-subtitulo"><h3>{t('decisiones.compromisoTitulo')}</h3></div>
          <p className="datos-nota">{t('decisiones.compromisoAyuda')}</p>

          {compromisoDeclarado ? (
            <div className="tarjeta compromiso-declarado">
              <strong>{t('decisiones.compromisoDeclarado')}</strong>
              <p>{nombreMetrica(metricaComp)}: <strong className="cifra">{valorComp} {unidad(metricaActual?.unidad)}</strong></p>
            </div>
          ) : (
            <form className="tarjeta" onSubmit={e => { e.preventDefault(); declararCompromiso(); }} noValidate>
              <div className="campo">
                <label className="campo-label" htmlFor="metrica-comp">{t('decisiones.metrica')}</label>
                <select id="metrica-comp" value={metricaComp} aria-invalid={!!errores['metrica']} aria-describedby={errores['metrica'] ? 'metrica-error' : undefined}
                  onChange={e => {
                    setMetricaComp(e.target.value);
                    setErrores(x => ({ ...x, metrica: '', valor: '' }));
                    if (kpis && e.target.value) setValorComp(String(kpis[e.target.value] ?? ''));
                  }}>
                  <option value="">{t('decisiones.selecciona')}</option>
                  {metricas.map(m => <option key={m.id} value={m.id}>{nombreMetrica(m.id)}</option>)}
                </select>
                {errores['metrica'] && <p id="metrica-error" className="campo-error">{errores['metrica']}</p>}
              </div>
              {metricaComp && valorActual != null && (
                <div className="campo">
                  <label className="campo-label" htmlFor="valor-comp">{t('decisiones.valorPrometido')}</label>
                  <input id="valor-comp" type="number" step="0.1" inputMode="decimal" value={valorComp}
                    aria-invalid={!!errores['valor']} aria-describedby={errores['valor'] ? 'valor-error' : 'valor-actual'}
                    onChange={e => { setValorComp(e.target.value); setErrores(x => ({ ...x, valor: '' })); }} />
                  <p id="valor-actual" className="campo-ayuda">{t('decisiones.actual', { n: `${formato(valorActual)} ${unidad(metricaActual?.unidad)}`.trim() })}</p>
                  {errores['valor'] && <p id="valor-error" className="campo-error">{errores['valor']}</p>}
                </div>
              )}
              <button type="submit" className={hayPendientes ? 'btn-fantasma btn-bloque' : 'btn-primario btn-bloque'} disabled={!!procesando} aria-busy={procesando === 'compromiso'}>
                {procesando === 'compromiso' ? t('comun.enviando') : t('decisiones.declarar')}
              </button>
            </form>
          )}

          {compromisoDeclarado && (
            <>
              {hayPendientes && <p className="campo-ayuda">{t('decisiones.avanzarDescartar')}</p>}
              <button className={hayPendientes ? 'btn-fantasma btn-bloque' : 'btn-primario btn-bloque'} onClick={() => setVotando(true)} disabled={!!procesando} aria-busy={procesando === 'avanzar'}>
                {procesando === 'avanzar' ? t('decisiones.cerrando') : t(ciclo >= 4 ? 'decisiones.cerrarUltimo' : 'decisiones.avanzar')}
              </button>
            </>
          )}
          {avisos.length > 0 && <AvisoBetancourt avisos={avisos} onCerrar={() => setAvisos([])} />}
        </div>
      </div>

      {votando && (
        <VotacionCiclo ciclo={ciclo} semilla={estado?.semilla ?? 1} votaciones={estado?.votaciones ?? []}
          onCancelar={() => setVotando(false)} onVotado={avanzar}
          onIrAnalisis={() => { setVotando(false); onIrAnalisis(); }} />
      )}

      {error && <div className="alerta-error" role="alert">{error}</div>}
    </section>
  );
}

const formato = (v: unknown) => (typeof v === 'number' ? v.toLocaleString(localeActual(), { maximumFractionDigits: 1 }) : String(v ?? ''));

// KPIs del ciclo que acaba de cerrar: de dónde a dónde se movió cada valor
function ResultadoCiclo({ r, metricas, nombre, unidad }: { r: any; metricas: any[]; nombre: (id: string) => string; unidad: (u?: string) => string }) {
  const { t } = useSesion();
  return (
    <div className="tarjeta resultado-ciclo" aria-live="polite">
      <h3 className="decisiones-subtitulo-texto">{t('decisiones.resultadoCiclo', { n: r.ciclo })}</h3>
      {r.vidaPerdida && r.motivoVidaPerdida && <p className="alerta-advertencia">{r.motivoVidaPerdida}</p>}
      <dl className="kpi-cambios">
        {metricas.map(m => {
          const antes = r.kpisAntes?.[m.id];
          const despues = r.kpisDespues?.[m.id];
          if (typeof antes !== 'number' || typeof despues !== 'number') return null;
          // En todas las métricas bajar es mejorar, salvo la conversión
          const mejor = m.id === 'conversionPct' ? despues > antes : despues < antes;
          const estadoCambio = despues === antes ? 'igual' : mejor ? 'mejora' : 'empeora';
          return (
            <div key={m.id} className={`kpi-cambio ${estadoCambio}`}>
              <dt>{nombre(m.id)}</dt>
              <dd className="kpi-valor">
                <span className="kpi-antes">{formato(antes)}</span>
                <span aria-hidden="true"> → </span>
                <span className="sr-only">{t('decisiones.a')}</span>
                <NumeroAnimado desde={antes} hasta={despues} /> <span className="kpi-unidad">{unidad(m.unidad)}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

// Anima el número del valor anterior al nuevo; sin animación si se pidió reducir movimiento
function NumeroAnimado({ desde, hasta }: { desde: number; hasta: number }) {
  const [valor, setValor] = useState(desde);
  const frame = useRef(0);
  useEffect(() => {
    const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducir || desde === hasta) { setValor(hasta); return; }
    const inicio = performance.now();
    const duracion = 700;
    const paso = (ahora: number) => {
      const p = Math.min(1, (ahora - inicio) / duracion);
      const suave = 1 - (1 - p) ** 3;
      setValor(desde + (hasta - desde) * suave);
      if (p < 1) frame.current = requestAnimationFrame(paso);
    };
    frame.current = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(frame.current);
  }, [desde, hasta]);
  return <strong className="kpi-despues">{formato(Math.round(valor * 10) / 10)}</strong>;
}
