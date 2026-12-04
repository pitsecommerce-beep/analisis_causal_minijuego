import { useEffect, useState } from 'react';
import { api } from '../api.js';
import type { LineaParticipante } from '../api.js';
import { HITOS } from '../../compartido/metodo.js';
import type { Evento, Hito } from '../../compartido/metodo.js';

const HERRAMIENTAS: Record<string, string> = {
  histograma: 'Histograma', pareto: 'Pareto', diagrama_corrida: 'Corrida', carta_control: 'Gráfica de control',
  dispersion: 'Dispersión', tabla_dinamica: 'Pivote', filtro: 'Filtro', contar: 'Conteo', sumar: 'Suma', estadisticas: 'Estadísticas',
};
const VISTAS: Record<string, string> = {
  datos: 'la pestaña Datos', analisis: 'Análisis', tablero: 'el Tablero', asesores: 'la Sala de Juntas', decisiones: 'las decisiones de la Sala de Juntas',
  solicitudes: 'la hoja de solicitudes', comentarios: 'los comentarios de clientes',
};
const NOMBRE_HITO: Record<Hito, string> = { percibir: 'Percibir', definir: 'Definir', hipotesis: 'Hipótesis', probar: 'Probar', estratificar: 'Estratificar' };

function describir(e: Evento): string {
  const d = e.datos;
  switch (e.tipo) {
    case 'analisis': {
      const partes = [`${HERRAMIENTAS[d.herramienta] ?? d.herramienta} de ${d.columnaNombre ?? d.columna}`];
      if (d.hoja === 'comentarios') partes.push('en comentarios');
      if (d.estrato) partes.push(`estratificado por ${d.estrato.nombre ?? d.estrato.campo} ${d.estrato.valor}`);
      if (d.filtro) partes.push(`filtro "${d.filtro.valor}" en ${d.filtro.columna}`);
      return partes.join(', ');
    }
    case 'vista': return `Abrió ${VISTAS[d.vista] ?? d.vista}`;
    case 'acciones': return `Eligió acciones: ${(d.acciones ?? []).map((a: any) => `#${a.accionId} ${a.verificada ? 'con datos que la respaldan' : 'sin datos que la respalden'}`).join('; ')}`;
    case 'votacion': return `Votó ${(d.causas ?? []).length} ${(d.causas ?? []).length === 1 ? 'causa' : 'causas'}`;
    case 'aviso': return `Betancourt señaló: ${d.texto}`;
    default: return e.tipo;
  }
}

// Línea de tiempo del método de cada participante: qué hizo, en qué ciclo y a qué hora
export function LineaTiempo({ sesionId }: { sesionId: string }) {
  const [lineas, setLineas] = useState<LineaParticipante[] | null>(null);
  const [elegido, setElegido] = useState('');
  const [error, setError] = useState('');

  async function cargar() {
    setError('');
    try {
      const l = await api.profesor.lineaTiempo(sesionId);
      setLineas(l);
      if (!l.some(x => x.id === elegido)) setElegido(l.find(x => x.eventos.length > 0)?.id ?? l[0]?.id ?? '');
    } catch (err: any) {
      setError(err.message);
    }
  }

  useEffect(() => { setLineas(null); cargar(); }, [sesionId]);

  const linea = lineas?.find(l => l.id === elegido);

  return (
    <div style={{ marginTop: 24, borderTop: '1px solid var(--color-borde)', paddingTop: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        <h4 style={{ fontSize: 'var(--texto-control)', fontWeight: 600, color: 'var(--color-texto)', margin: 0 }}>Línea de tiempo del método</h4>
        <div style={{ display: 'flex', gap: 8 }}>
          {lineas && lineas.length > 0 && (
            <select value={elegido} onChange={e => setElegido(e.target.value)} style={{ width: 'auto', padding: '6px 10px', fontSize: 'var(--texto-apoyo)' }} aria-label="Participante">
              {lineas.map(l => <option key={l.id} value={l.id}>{l.nombre} ({l.eventos.length})</option>)}
            </select>
          )}
          <button className="btn-fantasma btn-sm" onClick={cargar}>Actualizar</button>
        </div>
      </div>
      {error && <div className="alerta-error" role="alert">{error}</div>}
      {lineas && lineas.length === 0 && <p style={{ fontSize: 'var(--texto-control)', color: 'var(--color-texto-secundario)' }}>Nadie se ha unido todavía.</p>}
      {linea && (
        <>
          <div className="linea-hitos">
            {(Object.keys(HITOS) as Hito[]).map(h => (
              <span key={h} className={`badge ${linea.hitos[h] ? 'badge-exito' : 'badge-advertencia'}`} title={HITOS[h]}>
                {linea.hitos[h] ? '✓' : '✗'} {NOMBRE_HITO[h]}
              </span>
            ))}
          </div>
          {linea.eventos.length === 0
            ? <p style={{ fontSize: 'var(--texto-control)', color: 'var(--color-texto-secundario)' }}>Sin actividad registrada.</p>
            : (
              <ol className="linea-tiempo">
                {linea.eventos.map((e, i) => (
                  <li key={i} className={`linea-evento tipo-${e.tipo}`}>
                    <span className="linea-hora">{new Date(e.momento).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    <span className="linea-ciclo">C{e.datos.ciclo ?? '-'}</span>
                    <span className="linea-texto">{describir(e)}</span>
                  </li>
                ))}
              </ol>
            )}
        </>
      )}
    </div>
  );
}
