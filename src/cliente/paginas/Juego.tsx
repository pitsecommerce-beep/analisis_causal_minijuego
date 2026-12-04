import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, EVENTO_SESION_FINALIZADA } from '../api.js';
import { useSondeo } from '../sondeo.js';
import { TabDatos } from '../componentes/TabDatos.js';
import { ConstructorGraficos } from '../componentes/ConstructorGraficos.js';
import { TabTablero } from '../componentes/TabTablero.js';
import { accionesTablero } from '../tablero.js';
import { useDatos } from '../datos.js';
import { useSesion } from '../i18n.js';
import { TabAsesores } from '../componentes/TabAsesores.js';
import { TabDecisiones } from '../componentes/TabDecisiones.js';
import { Consentimiento } from '../componentes/Consentimiento.js';
import { AsesorAlgoritmico } from '../componentes/AsesorAlgoritmico.js';
import { useUI } from '../componentes/ui/Notificaciones.js';
import { Icono } from '../componentes/ui/Iconos.js';
import type { NombreIcono } from '../componentes/ui/Iconos.js';
import { PiePagina } from '../componentes/ui/PiePagina.js';
import { SalaEspera } from '../componentes/SalaEspera.js';
import { Onboarding } from '../componentes/Onboarding.js';
import { AyudaContextual } from '../componentes/AyudaContextual.js';
import { Esqueleto } from '../componentes/ui/Esqueleto.js';
import { registrarEvento } from '../eventos.js';
import { useTitulo } from '../titulo.js';
import type { PasoRecorrido } from '../componentes/Onboarding.js';
import { DICCIONARIOS } from '../../compartido/i18n/index.js';

export type Vista = 'datos' | 'analisis' | 'tablero' | 'asesores';

const INTERVALO_ESPERA = 4000;
const INTERVALO_LATIDO = 15000;
const CLAVE_ONBOARDING = 'onboardingVisto';

function leerModo(): string {
  try { return JSON.parse(localStorage.getItem('configSesion') ?? '{}').modo ?? 'completo'; } catch { return 'completo'; }
}

function onboardingVisto(): boolean {
  try { return localStorage.getItem(CLAVE_ONBOARDING) === '1'; } catch { return false; }
}

// Las mismas pestañas en los dos modos; en el informativo la Sala de Juntas es de solo lectura
const TABS: { id: Vista; icono: NombreIcono }[] = [
  { id: 'datos', icono: 'tabla' },
  { id: 'analisis', icono: 'grafica' },
  { id: 'tablero', icono: 'tablero' },
  { id: 'asesores', icono: 'mensajes' },
];
const VISTAS_ANCHAS: Vista[] = ['datos', 'analisis', 'tablero'];

export function Juego() {
  const nav = useNavigate();
  const { confirmar, avisar } = useUI();
  const [estado, setEstado] = useState<any>(null);
  // El simulador recibe al participante en la Sala de Juntas, con su equipo
  const [vista, setVista] = useState<Vista>(() => (leerModo() === 'informativo' ? 'datos' : 'asesores'));
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [herramientasUsadas, setHerramientasUsadas] = useState<string[]>([]);
  const [infoExp, setInfoExp] = useState<{ modoExperimento: boolean; grupo: string | null; consentimiento: boolean } | null>(null);
  const [mostrarConsentimiento, setMostrarConsentimiento] = useState(false);
  const [esperando, setEsperando] = useState(false);
  const [sesionFinalizada, setSesionFinalizada] = useState(false);
  const [mostrarAyuda, setMostrarAyuda] = useState(false);
  const { fijarConfig, config, t: tr } = useSesion();
  const informativo = config.modo === 'informativo';
  const { datos, error: errorDatos, reintentar: reintentarDatos } = useDatos();
  const [mostrarOnboarding, setMostrarOnboarding] = useState(false);
  const inicioRef = useRef(Date.now());

  const nombreJugador = localStorage.getItem('nombreJugador') ?? '';
  const sesionNombre = localStorage.getItem('sesionNombre') ?? '';

  useEffect(() => {
    if (!localStorage.getItem('token') || localStorage.getItem('tipoAuth') !== 'jugador') {
      nav('/unirse');
      return;
    }
    cargarExperimentoYPartida();
  }, []);

  async function cargarExperimentoYPartida() {
    setCargando(true);
    try {
      const info = await api.experimento.info();
      setInfoExp(info);
      if (info.config) {
        fijarConfig(info.config);
        if (info.config.modo === 'informativo') setVista('datos');
      }

      if (info.modoExperimento && !info.consentimiento) {
        setMostrarConsentimiento(true);
        setCargando(false);
        return;
      }

      await comprobarSesion();
    } catch {
      await comprobarSesion();
    }
  }

  // Consulta el estado de la sesión: espera si aún no inicia, entra al juego si ya está en curso
  async function comprobarSesion() {
    try {
      const { sesionEstado } = await api.jugador.latido();
      if (sesionEstado === 'abierta') {
        setEsperando(true);
        setCargando(false);
        return;
      }
      if (sesionEstado === 'finalizada') {
        // Si ya tenía partida, se muestra el cierre con su avance; si no, la sesión no está disponible
        try {
          setEstado(await api.partida.iniciar());
          setSesionFinalizada(true);
        } catch {
          setError(tr('juego.sesionTerminada'));
        }
        setCargando(false);
        return;
      }
    } catch { /* si falla, se intenta iniciar directamente */ }
    setEsperando(false);
    await iniciar();
  }

  useSondeo(async () => {
    try {
      const { sesionEstado } = await api.jugador.latido();
      if (sesionEstado !== 'abierta') {
        setEsperando(false);
        if (sesionEstado === 'en_curso') {
          avisar('exito', tr('juego.sesionComenzo'), tr('juego.exito'));
          await iniciar();
        } else {
          setError(tr('juego.sesionTerminada'));
        }
      }
    } catch { /* reintenta en el siguiente intervalo */ }
  }, INTERVALO_ESPERA, esperando);

  // Latido durante la partida para que el profesor vea a la persona como conectada
  useSondeo(() => {
    api.jugador.latido()
      .then(({ sesionEstado }) => { if (sesionEstado === 'finalizada') setSesionFinalizada(true); })
      .catch(() => {});
  }, INTERVALO_LATIDO, !!estado && !sesionFinalizada);

  useEffect(() => {
    const alFinalizar = () => setSesionFinalizada(true);
    window.addEventListener(EVENTO_SESION_FINALIZADA, alFinalizar);
    return () => window.removeEventListener(EVENTO_SESION_FINALIZADA, alFinalizar);
  }, []);

  // Recorrido breve de Ramón Betancourt: el profesor ya dio el contexto del caso
  const ob = DICCIONARIOS[config.idioma].onboarding;
  const obi = DICCIONARIOS[config.idioma].onboardingInformativo;
  const pasosRecorrido: PasoRecorrido[] = informativo ? [
    { ...obi.bienvenida, alEntrar: () => setVista('datos') },
    { objetivo: 'pestanas', ...obi.donde },
    { ...obi.esperamos, animo: 'feliz' },
  ] : [
    { ...ob.bienvenida, alEntrar: () => setVista('asesores') },
    { objetivo: 'indicadores', ...ob.reglas },
    { objetivo: 'pestanas', ...ob.donde },
    { ...ob.evaluacion, animo: 'feliz' },
  ];

  function terminarOnboarding() {
    try { localStorage.setItem(CLAVE_ONBOARDING, '1'); } catch { /* sin almacenamiento */ }
    setMostrarOnboarding(false);
    // Al terminar la inducción se vuelve al inicio: Datos en modo informativo, la Sala de Juntas en el completo
    setVista(informativo ? 'datos' : 'asesores');
  }

  async function iniciar() {
    setCargando(true);
    try {
      const res = await api.partida.iniciar();
      setEstado(res);
      if (!onboardingVisto()) setMostrarOnboarding(true);
      telemetria('partida_iniciada', { ciclo: res.cicloActual });
    } catch (err: any) {
      setError(String(err?.message ?? '').includes('aún no ha iniciado') ? tr('juego.sesionNoIniciada') : tr('juego.errorInicio'));
    }
    setCargando(false);
  }

  function telemetria(tipo: string, datos?: Record<string, unknown>) {
    if (!infoExp?.modoExperimento) return;
    api.telemetria.registrar(tipo, datos).catch(() => {});
  }

  const recargarEstado = useCallback(async () => {
    try {
      const res = await api.partida.estado();
      setEstado(res);
    } catch { /* ignore */ }
  }, []);

  function onEstadoCambio(nuevoEstado: any) {
    setEstado(nuevoEstado);
    telemetria('estado_cambio', { ciclo: nuevoEstado?.cicloActual, vidas: nuevoEstado?.vidas });
    if (nuevoEstado?.terminada || nuevoEstado?.fase === 'finalizada') {
      telemetria('partida_finalizada', {
        duracionSegundos: Math.round((Date.now() - inicioRef.current) / 1000),
        herramientasUsadas,
      });
      localStorage.setItem('herramientasUsadas', JSON.stringify(herramientasUsadas));
      nav('/resultados');
      return;
    }
    // Cada ciclo nuevo arranca en la Sala de Juntas, donde el equipo reacciona a lo ocurrido
    if ((nuevoEstado?.cicloActual ?? 0) > (estado?.cicloActual ?? 0)) onCambioVista('asesores');
  }

  function onCredibilidadCambio(cred: number) {
    setEstado((prev: any) => prev ? { ...prev, credibilidad: cred } : prev);
    telemetria('credibilidad_cambio', { credibilidad: cred });
  }

  function onHerramientaUsada(h: string) {
    setHerramientasUsadas(prev => {
      const next = prev.includes(h) ? prev : [...prev, h];
      localStorage.setItem('herramientasUsadas', JSON.stringify(next));
      return next;
    });
    telemetria('herramienta_usada', { herramienta: h });
  }

  function onCambioVista(v: Vista) {
    setVista(v);
    registrarEvento('vista', { vista: v });
    telemetria('cambio_vista', { vista: v });
  }

  function onConsentimientoCompletado() {
    setMostrarConsentimiento(false);
    api.experimento.info().then(info => setInfoExp(info)).catch(() => {});
    comprobarSesion();
  }

  async function salir() {
    const ok = await confirmar({
      titulo: tr('juego.salirTitulo'),
      mensaje: tr('juego.salirMensaje'),
      textoConfirmar: tr('juego.salir'),
      tono: 'advertencia',
      icono: 'salir',
    });
    if (!ok) return;
    // Libera el nombre para poder volver a entrar de inmediato; si falla, se libera solo al minuto y medio
    await api.jugador.salir().catch(() => {});
    localStorage.clear();
    nav('/unirse');
  }

  useTitulo(esperando ? tr('titulos.espera') : estado ? tr(`juego.tabs.${vista}`) : tr('titulos.juego'));

  if (mostrarConsentimiento) {
    return <Consentimiento onAceptado={onConsentimientoCompletado} />;
  }

  if (esperando) {
    return <SalaEspera nombre={nombreJugador} sesion={sesionNombre} />;
  }

  if (cargando) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-superficie)' }}>
        <div style={{ textAlign: 'center' }}>
          <img src="/favicon.png" alt="" width={48} height={48} style={{ marginBottom: 24 }} />
          <div className="esq-linea" style={{ width: 160, margin: '0 auto 12px' }} />
          <p role="status" style={{ fontSize: 'var(--texto-apoyo)', color: 'var(--color-texto-secundario)' }}>{tr('juego.cargando')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="tarjeta" style={{ maxWidth: 480, textAlign: 'center' }}>
          <div className="icono-insignia icono-insignia-advertencia icono-insignia-lg" style={{ marginBottom: 16 }}>
            <Icono nombre="reloj" tamano={26} grosor={1.8} />
          </div>
          <h3 style={{ color: 'var(--color-texto)', marginBottom: 8 }}>{tr('juego.noDisponible')}</h3>
          <p style={{ color: 'var(--color-texto-secundario)', marginBottom: 20, fontSize: 'var(--texto-control)', lineHeight: 1.6 }}>{error}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button className="btn-primario" onClick={() => { setError(''); setCargando(true); comprobarSesion(); }}>
              {tr('juego.reintentar')}
            </button>
            <button className="btn-fantasma" onClick={() => nav('/unirse')}>
              {tr('juego.volver')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!estado) return null;

  if (sesionFinalizada) {
    return <CierreSesion informativo={informativo} estado={estado} onResultados={() => nav('/resultados')} onSalir={async () => { await api.jugador.salir().catch(() => {}); localStorage.clear(); nav('/unirse'); }} />;
  }

  const ciclo = estado.cicloActual ?? 1;
  const vidas = estado.vidas ?? 3;
  const credibilidad = estado.credibilidad ?? 50;
  const presupuesto = estado.presupuestoDisponible ?? 0;
  const esTratamiento = infoExp?.grupo === 'tratamiento';
  const nivelCred = credibilidad >= 60 ? 'alta' : credibilidad >= 30 ? 'media' : 'baja';
  const ancha = VISTAS_ANCHAS.includes(vista);
  const sucursales = datos ? [...new Set(datos.solicitudes.map(s => Number(s['branchNum'])).filter(Number.isFinite))].sort((a, b) => a - b) : [];

  return (
    <div className="pagina" style={{ background: 'var(--color-fondo)' }}>
      <header className="barra-estado">
        <div className={`contenedor barra-estado-fila ${ancha ? 'contenedor-ancho' : ''}`}>
          <div className="barra-estado-item">
            <span className="barra-estado-label">{tr(informativo ? 'juego.equipo' : 'juego.director')}</span>
            <span className="barra-estado-valor">{nombreJugador}</span>
          </div>
          <div className="barra-estado-item ocultar-movil">
            <span className="barra-estado-label">{tr('juego.sesion')}</span>
            <span className="barra-estado-valor">{sesionNombre}</span>
          </div>
          {informativo ? <div style={{ marginLeft: 'auto' }} /> : (
            <div className="barra-indicadores" data-tour="indicadores">
              <div className="barra-estado-item">
                <span className="barra-estado-label">{tr('juego.ciclo')}</span>
                <span className="barra-estado-valor">{ciclo} / 4</span>
              </div>
              <div className="barra-estado-item">
                <span className="barra-estado-label">{tr('juego.vidas')}</span>
                <span className="barra-estado-valor vidas" aria-label={tr('juego.vidasDe', { n: vidas })}>
                  {Array.from({ length: 3 }, (_, i) => (
                    <span key={i} className={i < vidas ? 'vida' : 'vida perdida'} aria-hidden="true">
                      <Icono nombre="corazon" tamano={16} relleno={i < vidas} grosor={i < vidas ? 0 : 2} />
                    </span>
                  ))}
                </span>
              </div>
              <div className="barra-estado-item">
                <span className="barra-estado-label">{tr('juego.credibilidad')}</span>
                <span className={`barra-estado-valor credibilidad-${nivelCred}`}>{credibilidad}%</span>
              </div>
              <div className="barra-estado-item">
                <span className="barra-estado-label">{tr('juego.presupuesto')}</span>
                <span className="barra-estado-valor">${presupuesto}</span>
              </div>
            </div>
          )}
          <div className="barra-estado-acciones">
            <button className="barra-boton" onClick={() => setMostrarAyuda(true)} data-tour="ayuda"
              aria-label={tr('juego.ayudaAria')} title={tr('juego.ayudaAria')}>
              <Icono nombre="pregunta" tamano={18} />
            </button>
            <button className="barra-boton" onClick={salir}>{tr('juego.salir')}</button>
          </div>
        </div>
      </header>

      <main className={`contenedor ${ancha ? 'contenedor-ancho' : ''}`} style={{ flex: 1, paddingTop: 'var(--esp-5)', paddingBottom: 'var(--esp-10)', width: '100%' }}>
        <nav className="pestanas" data-tour="pestanas" aria-label={tr('juego.pestanasAria')}>
          {TABS.map(t => (
            <button key={t.id} className="pestana" onClick={() => onCambioVista(t.id)} aria-current={vista === t.id ? 'page' : undefined}>
              <Icono nombre={t.icono} tamano={18} />
              {tr(`juego.tabs.${t.id}`)}
            </button>
          ))}
        </nav>

        <div key={vista} className="transicion-contenido">
        {(vista === 'datos' || vista === 'analisis' || vista === 'tablero') && !datos && <CargaDatos vista={vista} error={errorDatos} onReintentar={reintentarDatos} />}
        {vista === 'datos' && datos && <TabDatos datos={datos} />}
        {vista === 'analisis' && datos && <ConstructorGraficos datos={datos} conVerificaciones={!informativo} onAnalisis={onHerramientaUsada} onAgregarTablero={accionesTablero.agregar} />}
        {vista === 'tablero' && datos && <TabTablero datos={datos} nombreEquipo={nombreJugador} onIrAnalisis={() => onCambioVista('analisis')} />}
        {vista === 'asesores' && (
          <>
            <TabAsesores
              onCredibilidadCambio={onCredibilidadCambio}
              onRecargar={recargarEstado}
              onAbrirLaptop={() => onCambioVista('datos')}
              soloLectura={informativo}
            />
            {!informativo && (
              <>
                {esTratamiento && <AsesorAlgoritmico />}
                <TabDecisiones estado={estado} onEstadoCambio={onEstadoCambio} sucursales={sucursales} onIrAnalisis={() => onCambioVista('analisis')} />
              </>
            )}
          </>
        )}
        </div>
      </main>
      <PiePagina />
      {mostrarAyuda && <AyudaContextual vista={vista} informativo={informativo} onCerrar={() => setMostrarAyuda(false)}
        onRepetirBienvenida={() => { setMostrarAyuda(false); setMostrarOnboarding(true); }} />}
      {mostrarOnboarding && <Onboarding pasos={pasosRecorrido} onTerminar={terminarOnboarding} />}
    </div>
  );
}

function CargaDatos({ vista, error, onReintentar }: { vista: Vista; error: boolean; onReintentar: () => void }) {
  const { t } = useSesion();
  if (error) {
    return (
      <div className="alerta-error" role="alert" style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between' }}>
        {t('comun.errorCarga')}
        <button className="btn-fantasma btn-sm" onClick={onReintentar}>{t('comun.reintentar')}</button>
      </div>
    );
  }
  return <Esqueleto forma={vista === 'analisis' ? 'analisis' : vista === 'tablero' ? 'tablero' : 'tabla'} />;
}

// Pantalla que reemplaza al juego cuando el profesor finaliza la sesión
function CierreSesion({ estado, onResultados, onSalir, informativo }: { estado: any; onResultados: () => void; onSalir: () => void; informativo: boolean }) {
  const { t } = useSesion();
  // En modo informativo no hay evaluación ni ciclos que mostrar
  const yaEvaluada = !informativo && estado.fase === 'finalizada';
  const completoCiclos = !informativo && !!estado.terminada;
  const datos = [
    { etiqueta: t('juego.cicloAlcanzado'), valor: `${estado.cicloActual ?? 1} / 4` },
    { etiqueta: t('juego.vidas'), valor: String(estado.vidas ?? 0) },
    { etiqueta: t('juego.credibilidad'), valor: `${estado.credibilidad ?? 0}%` },
    { etiqueta: t('juego.presupuestoRestante'), valor: `$${estado.presupuestoDisponible ?? 0}` },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'var(--color-fondo)' }}>
      <div className="tarjeta" style={{ maxWidth: 480, width: '100%', textAlign: 'center' }}>
        <div className="icono-insignia icono-insignia-advertencia icono-insignia-lg" style={{ marginBottom: 16 }}>
          <Icono nombre="finalizar" tamano={26} grosor={1.8} />
        </div>
        <h3 style={{ color: 'var(--color-texto)', marginBottom: 8 }}>{t('juego.cierreTitulo')}</h3>
        <p style={{ color: 'var(--color-texto-secundario)', marginBottom: 20, fontSize: 'var(--texto-control)', lineHeight: 1.6 }}>
          {yaEvaluada
            ? t('juego.cierreEvaluada')
            : completoCiclos
              ? t('juego.cierreCompleto')
              : informativo ? t('juego.cierreInformativo') : t('juego.cierreJuego')}
        </p>
        {!informativo && !yaEvaluada && !completoCiclos && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20, textAlign: 'left' }}>
            {datos.map(d => (
              <div key={d.etiqueta} style={{ padding: '10px 12px', borderRadius: 'var(--radio)', background: 'var(--color-fondo)' }}>
                <div style={{ fontSize: 'var(--texto-apoyo)', color: 'var(--color-texto-secundario)' }}>{d.etiqueta}</div>
                <div style={{ fontSize: 'var(--texto-subtitulo)', fontWeight: 700, color: 'var(--color-texto)' }}>{d.valor}</div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          {(yaEvaluada || completoCiclos) && (
            <button className="btn-primario" onClick={onResultados}>
              {yaEvaluada ? t('juego.verResultados') : t('juego.declararCausas')}
            </button>
          )}
          <button className="btn-fantasma" onClick={onSalir}>{t('juego.salir')}</button>
        </div>
      </div>
    </div>
  );
}
