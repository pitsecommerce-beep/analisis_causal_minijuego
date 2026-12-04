import type { ReactNode } from 'react';
import { Icono } from '../componentes/ui/Iconos.js';
import { useTitulo } from '../titulo.js';

// Página interna de muestra de componentes (solo en desarrollo). Cada columna es un estado;
// el script de capturas fuerza :hover, :focus-visible y :active sobre los elementos con data-forzar.
const ESTADOS = ['reposo', 'hover', 'foco', 'presionado', 'deshabilitado'] as const;
type Estado = typeof ESTADOS[number];

function Fila({ nombre, render }: { nombre: string; render: (estado: Estado) => ReactNode }) {
  return (
    <tr>
      <th scope="row">{nombre}</th>
      {ESTADOS.map(e => <td key={e} data-estado={e}>{render(e)}</td>)}
    </tr>
  );
}

const f = (e: Estado) => ({ 'data-forzar': e === 'reposo' || e === 'deshabilitado' ? undefined : e, disabled: e === 'deshabilitado' });

export function Muestras() {
  useTitulo('Muestras');
  return (
    <div className="pagina">
      <main className="contenedor pagina-contenido muestras">
        <h1>Muestras de componentes</h1>
        <p className="datos-nota">Estados de reposo, hover, foco con teclado, presionado y deshabilitado.</p>
        <div className="tarjeta muestras-tabla">
          <table>
            <thead><tr><th />{ESTADOS.map(e => <th key={e} scope="col">{e}</th>)}</tr></thead>
            <tbody>
              <Fila nombre="Principal" render={e => <button className="btn-primario" {...f(e)}>Confirmar</button>} />
              <Fila nombre="Secundario" render={e => <button className="btn-fantasma" {...f(e)}>Cancelar</button>} />
              <Fila nombre="Terciario" render={e => <button className="btn-sutil" {...f(e)}>Ver más</button>} />
              <Fila nombre="Peligro" render={e => <button className="btn-peligro" {...f(e)}>Eliminar</button>} />
              <Fila nombre="Con ícono" render={e => <button className="btn-fantasma" {...f(e)}><Icono nombre="descargar" tamano={16} />Descargar</button>} />
              <Fila nombre="Solo ícono" render={e => <button className="btn-icono" aria-label="Proyectar" title="Proyectar" {...f(e)}><Icono nombre="proyectar" tamano={16} /></button>} />
              <Fila nombre="Cargando" render={e => e === 'reposo' ? <button className="btn-primario" aria-busy disabled>Guardando</button> : null} />
              <Fila nombre="Pestaña" render={e => <nav className="pestanas muestras-pestanas"><button className="pestana" {...f(e)}><Icono nombre="tabla" tamano={18} />Datos</button><button className="pestana" aria-current="page">Análisis</button></nav>} />
              <Fila nombre="Campo" render={e => <input placeholder="Nombre" aria-label="Nombre" {...f(e)} />} />
              <Fila nombre="Selector" render={e => <select aria-label="Métrica" {...f(e)}><option>Conversión</option></select>} />
              <Fila nombre="Campo con error" render={e => e === 'reposo' ? <div><input aria-invalid="true" aria-label="Valor" defaultValue="abc" /><p className="campo-error">Escribe un número.</p></div> : null} />
              <Fila nombre="Chip" render={e => <span className="chips"><button className="chip" {...f(e)}>110</button><button className="chip activo" aria-pressed>275</button></span>} />
              <Fila nombre="Tarjeta interactiva" render={e => (
                <div className={`accion-card ${e === 'deshabilitado' ? 'deshabilitada' : ''}`} data-forzar-tarjeta={e === 'hover' ? 'hover' : undefined}>
                  <button className="accion-card-boton" {...f(e)}><span className="accion-card-texto"><span className="accion-nombre">Checklist</span><span className="accion-descripcion">Valida documentos</span></span><span className="accion-costo"><strong>$15</strong><span>1 ciclo</span></span></button>
                </div>)} />
              <Fila nombre="Enlace" render={e => e === 'deshabilitado' ? null : <a className="enlace" href="#muestras" {...f(e)} >Regístrate aquí</a>} />
            </tbody>
          </table>
        </div>
        <div className="tarjeta" style={{ marginTop: 'var(--esp-6)', padding: 0, overflow: 'hidden' }}>
          <table className="datos">
            <thead><tr><th>Solicitud</th><th>Sucursal</th><th>Días</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>453</td><td>18</td></tr>
              <tr data-forzar-fila="hover"><td>2 (hover)</td><td>631</td><td>22</td></tr>
              <tr className="seleccionada"><td>3 (seleccionada)</td><td>243</td><td>9</td></tr>
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
