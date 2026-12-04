import { useState, useEffect, useRef } from 'react';
import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { CONFIG_POR_DEFECTO, configDeSesion, vincular } from '../../compartido/configuracion.js';
import type { Base, ConfigSesion, Idioma, Modo } from '../../compartido/configuracion.js';
import { useSondeo } from '../sondeo.js';
import { useUI } from '../componentes/ui/Notificaciones.js';
import { PiePagina } from '../componentes/ui/PiePagina.js';
import { VistaAcceso } from '../componentes/ui/VistaAcceso.js';
import { CampoContrasena } from '../componentes/ui/CampoContrasena.js';
import { LineaTiempo } from '../componentes/LineaTiempo.js';
import { TablerosProfesor } from '../componentes/TablerosProfesor.js';
import { useTitulo } from '../titulo.js';

const INTERVALO_REFRESCO = 4000;

const FASES_PARTIDA: Record<string, { texto: string; clase: string }> = {
  jugando: { texto: 'Jugando', clase: 'badge-info' },
  finalizada: { texto: 'Terminó', clase: 'badge-exito' },
};

const ETIQUETAS_ESTADO: Record<string, { texto: string; clase: string }> = {
  abierta: { texto: 'Abierta', clase: 'badge-info' },
  en_curso: { texto: 'En curso', clase: 'badge-exito' },
  finalizada: { texto: 'Finalizada', clase: 'badge-advertencia' },
};

function guardarSesionProfesor(token: string, refreshToken: string) {
  localStorage.setItem('token', token);
  localStorage.setItem('refreshToken', refreshToken);
  localStorage.setItem('tipoAuth', 'profesor');
}

function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const res = await api.profesor.login(email.trim(), password);
      guardarSesionProfesor(res.token, res.refreshToken);
      nav('/profesor/panel');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <VistaAcceso
      titulo="Inicia sesión"
      subtitulo="Accede al panel del profesor."
      pie={<>¿No tienes cuenta? <Link to="/profesor/registro" className="enlace">Regístrate aquí</Link></>}
    >
      <form className="acceso-formulario" onSubmit={submit}>
        <div>
          <label className="campo-label" htmlFor="email">Correo electrónico</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="nombre@ipade.mx" required autoFocus />
        </div>
        <div>
          <label className="campo-label" htmlFor="password">Contraseña</label>
          <CampoContrasena id="password" autoComplete="current-password" value={password}
            onChange={e => setPassword(e.target.value)} required />
        </div>

        {error && <div className="alerta-error" role="alert">{error}</div>}

        <button className="btn-primario" type="submit" disabled={cargando}>
          {cargando ? 'Ingresando...' : 'Iniciar sesión'}
        </button>
      </form>
    </VistaAcceso>
  );
}

function Registro() {
  const nav = useNavigate();
  const { avisar } = useUI();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setCargando(true);
    try {
      await api.profesor.registrar(email.trim(), password);
      const res = await api.profesor.login(email.trim(), password);
      guardarSesionProfesor(res.token, res.refreshToken);
      avisar('exito', 'Cuenta creada', 'Te damos la bienvenida al panel del profesor.');
      nav('/profesor/panel');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <VistaAcceso
      titulo="Crea tu cuenta"
      subtitulo="Registra tu correo para crear y administrar sesiones."
      pie={<>¿Ya tienes cuenta? <Link to="/profesor" className="enlace">Inicia sesión</Link></>}
    >
      <form className="acceso-formulario" onSubmit={submit}>
        <div>
          <label className="campo-label" htmlFor="email">Correo electrónico</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="nombre@ipade.mx" required autoFocus />
        </div>
        <div>
          <label className="campo-label" htmlFor="password">Contraseña</label>
          <CampoContrasena id="password" autoComplete="new-password" value={password}
            onChange={e => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" required minLength={6} />
        </div>
        <div>
          <label className="campo-label" htmlFor="confirmacion">Confirma tu contraseña</label>
          <CampoContrasena id="confirmacion" autoComplete="new-password" value={confirmacion}
            onChange={e => setConfirmacion(e.target.value)} required minLength={6} />
        </div>

        {error && <div className="alerta-error" role="alert">{error}</div>}

        <button className="btn-primario" type="submit" disabled={cargando}>
          {cargando ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>
    </VistaAcceso>
  );
}

function resumenConfig(sesion: Record<string, unknown>): string {
  const c = configDeSesion(sesion);
  const modo = c.modo === 'completo' ? 'Completo' : 'Informativo';
  const datos = c.version === 'extendida' ? 'base sintética' : `base ${c.base}`;
  return `${modo}, ${datos}, ${c.idioma === 'es' ? 'español' : 'inglés'}`;
}

function Panel() {
  const nav = useNavigate();
  const { avisar, confirmar } = useUI();
  const [sesiones, setSesiones] = useState<any[]>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [nombre, setNombre] = useState('');
  const [config, setConfig] = useState<ConfigSesion>(CONFIG_POR_DEFECTO);
  const [creando, setCreando] = useState(false);
  const [detalle, setDetalle] = useState<any>(null);
  const [modoExp, setModoExp] = useState(false);
  const [pctTrat, setPctTrat] = useState(50);
  const [resumenExp, setResumenExp] = useState<any>(null);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState(false);
  const [recientes, setRecientes] = useState<Set<string>>(new Set());
  const [mostrarOcultos, setMostrarOcultos] = useState(false);
  const [verTableros, setVerTableros] = useState(false);
  const detalleRef = useRef<any>(null);
  detalleRef.current = detalle;

  useEffect(() => {
    if (!localStorage.getItem('token') || localStorage.getItem('tipoAuth') !== 'profesor') {
      nav('/profesor');
      return;
    }
    cargarSesiones();
  }, []);

  async function cargarSesiones() {
    try {
      const data = await api.profesor.sesiones();
      setSesiones(data);
      setSeleccion(prev => new Set([...prev].filter(id => data.some((s: any) => s.id === id))));
    } catch (err: any) {
      avisar('error', 'No se pudieron cargar las sesiones', err.message);
    } finally {
      setCargandoLista(false);
    }
  }

  async function crearSesion(e: React.FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) return;
    setCreando(true);
    try {
      const sesion = await api.sesion.crear(limpio, config);
      setNombre('');
      await cargarSesiones();
      avisar('exito', 'Sesión creada', `Código de acceso: ${sesion.codigo}`);
    } catch (err: any) {
      avisar('error', 'No se pudo crear la sesión', err.message);
    } finally {
      setCreando(false);
    }
  }

  // Actualiza participantes en segundo plano sin tocar la configuración que se esté editando
  async function refrescarDetalle(id: string) {
    try {
      const data = await api.profesor.sesion(id);
      const actual = detalleRef.current;
      if (!actual || actual.sesion.id !== id) return;
      const previos = new Set(actual.jugadores.map((j: any) => j.id));
      const nuevos = data.jugadores.filter((j: any) => !previos.has(j.id));
      if (nuevos.length > 0) {
        avisar('info', nuevos.length === 1 ? `${nuevos[0].nombre} se unió` : `${nuevos.length} participantes se unieron`, data.sesion.nombre);
        const ids: string[] = nuevos.map((j: any) => j.id);
        setRecientes(r => new Set([...r, ...ids]));
        window.setTimeout(() => setRecientes(r => new Set([...r].filter(x => !ids.includes(x)))), 4000);
      }
      setDetalle({ ...actual, jugadores: data.jugadores, partidas: data.partidas });
      if (data.sesion.modo_experimento) {
        api.experimento.resumen(id).then(r => setResumenExp(r)).catch(() => {});
      }
    } catch { /* se reintenta en el siguiente intervalo */ }
  }

  const detalleId = detalle?.sesion?.id as string | undefined;
  // Una sesión finalizada ya no cambia, así que no se consulta
  const refrescar = !!detalleId && detalle?.sesion?.estado !== 'finalizada';
  useSondeo(() => { if (detalleId) refrescarDetalle(detalleId); }, INTERVALO_REFRESCO, refrescar);

  async function verDetalle(id: string) {
    try {
      const data = await api.profesor.sesion(id);
      setDetalle(data);
      setModoExp(data.sesion.modo_experimento ?? false);
      setPctTrat(data.sesion.pct_tratamiento ?? 50);
      if (data.sesion.modo_experimento) {
        api.experimento.resumen(id).then(r => setResumenExp(r)).catch(() => setResumenExp(null));
      } else {
        setResumenExp(null);
      }
    } catch (err: any) {
      avisar('error', 'No se pudo abrir la sesión', err.message);
    }
  }

  async function guardarExperimento() {
    if (!detalle) return;
    const ok = await confirmar({
      titulo: 'Guardar configuración del experimento',
      mensaje: modoExp
        ? `El modo experimento quedará activo con ${pctTrat}% de participantes en el grupo tratamiento. Los participantes que ya se unieron conservan su grupo.`
        : 'El modo experimento quedará desactivado para esta sesión.',
      textoConfirmar: 'Guardar',
      icono: 'guardar',
    });
    if (!ok) return;
    try {
      await api.experimento.configurar(detalle.sesion.id, modoExp, pctTrat);
      await verDetalle(detalle.sesion.id);
      avisar('exito', 'Configuración guardada');
    } catch (err: any) {
      avisar('error', 'No se pudo guardar la configuración', err.message);
    }
  }

  function exportarDatos(formato: string) {
    if (!detalle) return;
    const token = localStorage.getItem('token');
    const url = api.experimento.exportarUrl(detalle.sesion.id, formato);
    window.open(`${url}&token=${encodeURIComponent(token ?? '')}`, '_blank', 'noopener');
    avisar('info', `Exportando ${formato.toUpperCase()}`, 'La descarga se abrirá en una pestaña nueva.');
  }

  async function copiarCodigo(codigo: string) {
    try {
      await navigator.clipboard.writeText(codigo);
      avisar('exito', 'Código copiado', codigo);
    } catch {
      avisar('error', 'No se pudo copiar el código');
    }
  }

  async function iniciarSesion(s: any) {
    const ok = await confirmar({
      titulo: `Iniciar "${s.nombre}"`,
      mensaje: 'Los participantes podrán comenzar a jugar en cuanto la sesión inicie.',
      textoConfirmar: 'Iniciar sesión',
      tono: 'exito',
      icono: 'iniciar',
    });
    if (!ok) return;
    try {
      await api.profesor.iniciarSesion(s.id);
      await cargarSesiones();
      if (detalle?.sesion?.id === s.id) await verDetalle(s.id);
      avisar('exito', 'Sesión iniciada', s.nombre);
    } catch (err: any) {
      avisar('error', 'No se pudo iniciar la sesión', err.message);
    }
  }

  async function finalizarSesion(s: any) {
    const ok = await confirmar({
      titulo: `Finalizar "${s.nombre}"`,
      mensaje: 'Los participantes ya no podrán continuar sus partidas. Esta acción no se puede deshacer.',
      textoConfirmar: 'Finalizar sesión',
      tono: 'peligro',
      icono: 'finalizar',
    });
    if (!ok) return;
    try {
      await api.profesor.finalizarSesion(s.id);
      await cargarSesiones();
      if (detalle?.sesion?.id === s.id) await verDetalle(s.id);
      avisar('exito', 'Sesión finalizada', s.nombre);
    } catch (err: any) {
      avisar('error', 'No se pudo finalizar la sesión', err.message);
    }
  }

  async function eliminar(ids: string[]) {
    if (ids.length === 0) return;
    const nombres = sesiones.filter(s => ids.includes(s.id)).map(s => s.nombre);
    const ok = await confirmar({
      titulo: ids.length === 1 ? `Eliminar "${nombres[0]}"` : `Eliminar ${ids.length} sesiones`,
      mensaje: 'Se borrarán también los participantes, partidas y datos de telemetría asociados. Esta acción no se puede deshacer.',
      textoConfirmar: 'Eliminar',
      tono: 'peligro',
      icono: 'eliminar',
    });
    if (!ok) return;
    setOcupado(true);
    try {
      const res = ids.length === 1
        ? await api.profesor.eliminarSesion(ids[0]!)
        : await api.profesor.eliminarSesiones(ids);
      if (detalle && ids.includes(detalle.sesion.id)) {
        setDetalle(null);
        setResumenExp(null);
      }
      setSeleccion(prev => new Set([...prev].filter(id => !ids.includes(id))));
      await cargarSesiones();
      avisar('exito', res.eliminadas === 1 ? 'Sesión eliminada' : `${res.eliminadas} sesiones eliminadas`);
    } catch (err: any) {
      avisar('error', 'No se pudo eliminar', err.message);
    } finally {
      setOcupado(false);
    }
  }

  function alternarSeleccion(id: string) {
    setSeleccion(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function alternarTodas() {
    setSeleccion(prev => prev.size === sesiones.length ? new Set() : new Set(sesiones.map(s => s.id)));
  }

  async function cerrarSesion() {
    const ok = await confirmar({
      titulo: 'Cerrar sesión',
      mensaje: 'Tendrás que volver a ingresar tu correo y contraseña para acceder al panel.',
      textoConfirmar: 'Cerrar sesión',
      tono: 'advertencia',
      icono: 'salir',
    });
    if (!ok) return;
    localStorage.clear();
    nav('/');
  }

  const todasSeleccionadas = sesiones.length > 0 && seleccion.size === sesiones.length;
  const algunaSeleccionada = seleccion.size > 0 && !todasSeleccionadas;

  return (
    <div className="pagina" style={{ background: 'var(--color-fondo)' }}>
      <header style={{
        background: 'var(--color-primario)',
        color: '#fff',
        padding: '16px 0',
        boxShadow: '0 2px 8px rgba(15, 43, 74, 0.2)',
      }}>
        <div className="contenedor" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img src="/favicon.png" alt="IPADE" width={40} height={40} style={{ flexShrink: 0 }} />
            <div>
              <h1 style={{ fontSize: 20, fontWeight: 700 }}>Panel del Profesor</h1>
              <p style={{ fontSize: 12, opacity: 0.6 }}>Director de Operaciones, ETF Bank</p>
            </div>
          </div>
          <button
            onClick={cerrarSesion}
            style={{
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.2)',
              padding: '8px 16px',
              fontSize: 13,
            }}
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="contenedor pagina-contenido" style={{ paddingTop: 24, paddingBottom: 40, width: '100%' }}>
        <div className="grid-2">
          <div>
            <div className="tarjeta" style={{ marginBottom: 16 }}>
              <h3 style={{ marginBottom: 14, fontSize: 16, fontWeight: 600, color: 'var(--color-primario)' }}>
                Nueva sesión de juego
              </h3>
              <form onSubmit={crearSesion}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input value={nombre} onChange={e => setNombre(e.target.value)}
                    aria-label="Nombre de la sesión" maxLength={80}
                    placeholder="Ej. MBA Grupo A, Octubre" required />
                  <button className="btn-primario" type="submit" disabled={creando || !nombre.trim()} style={{ whiteSpace: 'nowrap' }}>
                    {creando ? 'Creando...' : 'Crear'}
                  </button>
                </div>
                <div className="config-sesion">
                  <div className="config-opcion">
                    <label htmlFor="config-modo">Modo</label>
                    <select id="config-modo" value={config.modo} aria-describedby="nota-modo" onChange={e => setConfig(c => vincular(c, { modo: e.target.value as Modo }))}>
                      <option value="completo">Modo completo: simulación por ciclos</option>
                      <option value="informativo">Modo informativo: caso original</option>
                    </select>
                    <p id="nota-modo" className="config-nota">
                      {config.modo === 'completo'
                        ? 'Base sintética de 1,500 solicitudes en 4 ciclos, unos 40 minutos. Los equipos deciden acciones, ven su efecto en los indicadores y reciben puntaje.'
                        : 'Las 103 solicitudes reales del caso, sin ciclos ni puntaje. Para analizar y preparar el A3.'}
                    </p>
                  </div>
                  <div className="config-opcion">
                    <label htmlFor="config-base">Base A o B</label>
                    <select id="config-base" value={config.base} disabled={config.modo === 'completo'} aria-describedby="nota-base"
                      onChange={e => setConfig(c => vincular(c, { base: e.target.value as Base }))}>
                      <option value="A">A</option>
                      <option value="B">B</option>
                    </select>
                    <p id="nota-base" className="config-nota">
                      {config.modo === 'completo'
                        ? 'No aplica al modo completo, que usa la base sintética.'
                        : 'Dos muestras distintas de 103 casos. Usa la B si el grupo ya conoce la A. Solo aplica al modo informativo.'}
                    </p>
                  </div>
                  <div className="config-opcion">
                    <label htmlFor="config-idioma">Idioma</label>
                    <select id="config-idioma" value={config.idioma} aria-describedby="nota-idioma" onChange={e => setConfig(c => vincular(c, { idioma: e.target.value as Idioma }))}>
                      <option value="es">Español</option>
                      <option value="en">Inglés</option>
                    </select>
                    <p id="nota-idioma" className="config-nota">Idioma de los textos y de los datos.</p>
                  </div>
                </div>
              </form>
            </div>

            <div className="tarjeta">
              <h3 style={{ marginBottom: 14, fontSize: 16, fontWeight: 600, color: 'var(--color-primario)' }}>
                Mis sesiones
                {sesiones.length > 0 && (
                  <span style={{ fontWeight: 500, color: 'var(--color-texto-terciario)', marginLeft: 8, fontSize: 14 }}>
                    ({sesiones.length})
                  </span>
                )}
              </h3>

              {cargandoLista && (
                <div style={{ padding: '20px 0', textAlign: 'center' }}>
                  <div className="spinner" />
                </div>
              )}

              {!cargandoLista && sesiones.length === 0 && (
                <p style={{ color: 'var(--color-texto-terciario)', fontSize: 14, padding: '12px 0' }}>
                  Aún no has creado sesiones. Crea la primera con el formulario de arriba.
                </p>
              )}

              {sesiones.length > 0 && (
                <div className="sesiones-barra">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 500 }}>
                    <input
                      type="checkbox"
                      className="casilla"
                      checked={todasSeleccionadas}
                      ref={el => { if (el) el.indeterminate = algunaSeleccionada; }}
                      onChange={alternarTodas}
                    />
                    {seleccion.size > 0 ? `${seleccion.size} seleccionada(s)` : 'Seleccionar todas'}
                  </label>
                  {seleccion.size > 0 && (
                    <button className="btn-peligro btn-sm" disabled={ocupado} onClick={() => eliminar([...seleccion])}>
                      Eliminar seleccionadas
                    </button>
                  )}
                </div>
              )}

              {sesiones.map(s => {
                const etiqueta = ETIQUETAS_ESTADO[s.estado] ?? { texto: s.estado, clase: 'badge-info' };
                const seleccionada = seleccion.has(s.id);
                const activa = detalle?.sesion?.id === s.id;
                return (
                  <div key={s.id} className={`sesion-fila ${seleccionada ? 'seleccionada' : ''} ${activa ? 'activa' : ''}`}>
                    <input
                      type="checkbox"
                      className="casilla"
                      checked={seleccionada}
                      onChange={() => alternarSeleccion(s.id)}
                      aria-label={`Seleccionar ${s.nombre}`}
                    />
                    <div className="sesion-fila-info">
                      <div className="sesion-fila-nombre" title={s.nombre}>{s.nombre}</div>
                      <div style={{ fontSize: 13, color: 'var(--color-texto-secundario)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span>Código: <strong style={{ letterSpacing: 1 }}>{s.codigo}</strong></span>
                        <span className={`badge ${etiqueta.clase}`}>{etiqueta.texto}</span>
                        <span style={{ color: 'var(--color-texto-terciario)' }}>{resumenConfig(s)}</span>
                      </div>
                    </div>
                    <div className="sesion-fila-acciones">
                      <button className="btn-fantasma btn-sm" onClick={() => verDetalle(s.id)}>
                        Ver
                      </button>
                      {s.estado === 'abierta' && (
                        <button className="btn-exito btn-sm" onClick={() => iniciarSesion(s)}>
                          Iniciar
                        </button>
                      )}
                      {s.estado === 'en_curso' && (
                        <button className="btn-peligro btn-sm" onClick={() => finalizarSesion(s)}>
                          Finalizar
                        </button>
                      )}
                      <button className="btn-peligro-sutil btn-sm" disabled={ocupado} onClick={() => eliminar([s.id])}
                        aria-label={`Eliminar ${s.nombre}`}>
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            {!detalle && sesiones.length > 0 && (
              <div className="tarjeta" style={{ textAlign: 'center', padding: '40px 24px', color: 'var(--color-texto-terciario)' }}>
                Selecciona "Ver" en una sesión para consultar participantes y configurar el experimento.
              </div>
            )}

            {detalle && (
              <div className="tarjeta">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <h3 style={{ marginBottom: 4, fontSize: 18, fontWeight: 700, color: 'var(--color-primario)', minWidth: 0, overflowWrap: 'anywhere' }}>
                    {detalle.sesion.nombre}
                  </h3>
                  <button className="btn-fantasma btn-sm" onClick={() => { setDetalle(null); setResumenExp(null); }}
                    aria-label="Cerrar detalle">
                    Cerrar
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
                  <p style={{ color: 'var(--color-texto-secundario)', fontSize: 14 }}>
                    Codigo: <strong style={{ fontSize: 22, letterSpacing: 3, color: 'var(--color-primario)' }}>{detalle.sesion.codigo}</strong>
                  </p>
                  <button className="btn-sutil btn-sm" onClick={() => copiarCodigo(detalle.sesion.codigo)}>
                    Copiar código
                  </button>
                  <span style={{ fontSize: 13, color: 'var(--color-texto-secundario)' }}>{resumenConfig(detalle.sesion)}</span>
                  <button className="btn-primario btn-sm" onClick={() => setVerTableros(true)} style={{ marginLeft: 'auto' }}>
                    Ver tableros de los equipos
                  </button>
                </div>
                {verTableros && <TablerosProfesor sesionId={detalle.sesion.id} onCerrar={() => setVerTableros(false)} />}

                {(() => {
                  const partidaDe = (id: string) => detalle.partidas.find((p: any) => p.jugador_id === id);
                  // Quien no tiene partida y ya no reporta actividad probablemente tuvo un error y no está jugando
                  const esActivo = (j: any) => !!partidaDe(j.id) || j.conectado !== false;
                  const activos = detalle.jugadores.filter(esActivo);
                  const ocultos = detalle.jugadores.filter((j: any) => !esActivo(j));
                  const filas = mostrarOcultos ? detalle.jugadores : activos;
                  return (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <h4 style={{ fontSize: 14, fontWeight: 600 }}>
                          Participantes ({activos.length})
                        </h4>
                        <span className="en-vivo"><span className="en-vivo-punto" aria-hidden="true" />En vivo</span>
                      </div>
                      {filas.length === 0
                        ? <p style={{ fontSize: 14, color: 'var(--color-texto-terciario)', padding: '8px 0' }}>Nadie se ha unido todavía</p>
                        : (
                          <div style={{ borderRadius: 'var(--radio)', overflow: 'auto', border: '1px solid var(--color-borde-sutil)' }}>
                            <table className="datos">
                              <thead>
                                <tr><th>Nombre</th><th>Conexión</th><th>Estado</th><th>Puntuación</th></tr>
                              </thead>
                              <tbody>
                                {filas.map((j: any) => {
                                  const partida = partidaDe(j.id);
                                  const fase = partida ? FASES_PARTIDA[partida.fase] ?? { texto: partida.fase, clase: 'badge-info' } : { texto: 'En espera', clase: 'badge-advertencia' };
                                  return (
                                    <tr key={j.id} className={`${recientes.has(j.id) ? 'fila-nueva' : ''} ${esActivo(j) ? '' : 'fila-inactiva'}`}>
                                      <td style={{ fontWeight: 500 }}>{j.nombre}</td>
                                      <td>
                                        {j.conectado == null
                                          ? <span style={{ color: 'var(--color-texto-terciario)' }}>-</span>
                                          : (
                                            <span className={`conexion ${j.conectado ? 'conexion-si' : 'conexion-no'}`}>
                                              <span className="conexion-punto" aria-hidden="true" />
                                              {j.conectado ? 'Conectado' : 'Sin conexión'}
                                            </span>
                                          )}
                                      </td>
                                      <td><span className={`badge ${fase.clase}`}>{fase.texto}</span></td>
                                      <td style={{ fontWeight: 600 }}>{partida?.puntuacion ?? '-'}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )
                      }
                      {ocultos.length > 0 && (
                        <p style={{ fontSize: 12, color: 'var(--color-texto-secundario)', marginTop: 8 }}>
                          {mostrarOcultos
                            ? `En gris, ${ocultos.length === 1 ? 'quien se desconectó' : 'quienes se desconectaron'} sin empezar a jugar. Pueden volver a unirse con el mismo nombre.`
                            : `${ocultos.length === 1 ? '1 participante se desconectó' : `${ocultos.length} participantes se desconectaron`} sin empezar a jugar y no ${ocultos.length === 1 ? 'aparece' : 'aparecen'} en la tabla. Pueden volver a unirse con el mismo nombre.`}{' '}
                          <button className="enlace" style={{ background: 'none', padding: 0, fontSize: 12 }} onClick={() => setMostrarOcultos(!mostrarOcultos)}>
                            {mostrarOcultos ? 'Ocultar' : 'Mostrar'}
                          </button>
                        </p>
                      )}
                    </>
                  );
                })()}

                <LineaTiempo sesionId={detalle.sesion.id} />

                <div style={{ marginTop: 24, borderTop: '1px solid var(--color-borde)', paddingTop: 20 }}>
                  <h4 style={{ marginBottom: 10, fontSize: 14, fontWeight: 600, color: 'var(--color-primario)' }}>
                    Modo Experimento
                  </h4>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, cursor: 'pointer' }}>
                    <input type="checkbox" className="casilla" checked={modoExp} onChange={e => setModoExp(e.target.checked)} />
                    <span style={{ fontSize: 14 }}>Activar modo experimento</span>
                  </label>
                  <p className="config-nota">Asigna al azar el porcentaje indicado de participantes a un asesor algorítmico. Solo para investigación; déjalo apagado en clase.</p>
                  {modoExp && (
                    <div style={{ marginBottom: 12 }}>
                      <label htmlFor="pct-trat" style={{ fontSize: 13, display: 'block', marginBottom: 6, color: 'var(--color-texto-secundario)' }}>
                        Grupo tratamiento: <strong>{pctTrat}%</strong>
                      </label>
                      <input id="pct-trat" type="range" min={0} max={100} value={pctTrat}
                        onChange={e => setPctTrat(Number(e.target.value))}
                        style={{ width: '100%', padding: 0, border: 'none', accentColor: 'var(--color-primario)' }} />
                    </div>
                  )}
                  <button className="btn-sutil btn-sm" onClick={guardarExperimento}
                    disabled={modoExp === (detalle.sesion.modo_experimento ?? false) && pctTrat === (detalle.sesion.pct_tratamiento ?? 50)}>
                    Guardar configuración
                  </button>
                </div>

                {modoExp && resumenExp && (
                  <div style={{ marginTop: 20, borderTop: '1px solid var(--color-borde)', paddingTop: 20 }}>
                    <h4 style={{ marginBottom: 10, fontSize: 14, fontWeight: 600, color: 'var(--color-primario)' }}>
                      Resumen del Experimento
                    </h4>
                    <div className="grid-3" style={{ gap: 10, marginBottom: 16 }}>
                      <div style={{ background: 'var(--color-superficie-alt)', borderRadius: 'var(--radio)', padding: 12, textAlign: 'center' }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-primario)' }}>{resumenExp.totalEventos}</div>
                        <div style={{ fontSize: 11, color: 'var(--color-texto-terciario)', marginTop: 2 }}>Eventos</div>
                      </div>
                      <div style={{ background: 'var(--color-superficie-alt)', borderRadius: 'var(--radio)', padding: 12, textAlign: 'center' }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-info)' }}>
                          {resumenExp.jugadores.filter((j: any) => j.grupo === 'control').length} / {resumenExp.jugadores.filter((j: any) => j.grupo === 'tratamiento').length}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--color-texto-terciario)', marginTop: 2 }}>Control / Trat.</div>
                      </div>
                      <div style={{ background: 'var(--color-superficie-alt)', borderRadius: 'var(--radio)', padding: 12, textAlign: 'center' }}>
                        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-exito)' }}>
                          {resumenExp.jugadores.filter((j: any) => j.consentimiento).length}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--color-texto-terciario)', marginTop: 2 }}>Consentimiento</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-fantasma btn-sm" onClick={() => exportarDatos('json')}>
                        Exportar JSON
                      </button>
                      <button className="btn-fantasma btn-sm" onClick={() => exportarDatos('csv')}>
                        Exportar CSV
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
      <PiePagina />
    </div>
  );
}

export function Profesor() {
  useTitulo('Panel del profesor');
  return (
    <Routes>
      <Route index element={<Login />} />
      <Route path="registro" element={<Registro />} />
      <Route path="panel" element={<Panel />} />
    </Routes>
  );
}
