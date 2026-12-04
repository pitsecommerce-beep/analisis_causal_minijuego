import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { CAUSAS_A_VOTAR, ordenCatalogo, ultimaVotacion } from '../../compartido/causas.js';
import type { Votacion } from '../../compartido/causas.js';
import { useSesion } from '../i18n.js';
import { cargarTablero, guardarAhora, useTablero } from '../tablero.js';

interface Props {
  ciclo: number;
  semilla: number;
  votaciones: Votacion[];
  onCancelar: () => void;
  onVotado: (votaciones: Votacion[]) => void;
  onIrAnalisis: () => void;
}

// Cierre de ciclo: el equipo elige hasta 3 causas del catálogo y liga a cada una un gráfico de su Tablero
export function VotacionCiclo({ ciclo, semilla, votaciones, onCancelar, onVotado, onIrAnalisis }: Props) {
  const { t } = useSesion();
  const { tablero, cargado } = useTablero();
  useEffect(() => { cargarTablero(); }, []);
  const catalogo = ordenCatalogo(semilla);
  const previa = votaciones.find(v => v.ciclo === ciclo) ?? ultimaVotacion(votaciones);
  const idsGraficos = new Set(tablero.graficos.map(g => g.id));
  const [elegidas, setElegidas] = useState<Record<string, string>>(() =>
    Object.fromEntries((previa?.causas ?? []).map(c => [c.causaId, c.graficoId ?? ''])));
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const n = Object.keys(elegidas).length;

  useEffect(() => {
    const onTecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !enviando) onCancelar(); };
    window.addEventListener('keydown', onTecla);
    return () => window.removeEventListener('keydown', onTecla);
  }, [enviando, onCancelar]);

  function alternar(id: string) {
    setError('');
    setElegidas(e => {
      if (id in e) { const { [id]: _, ...resto } = e; return resto; }
      return Object.keys(e).length < CAUSAS_A_VOTAR ? { ...e, [id]: '' } : e;
    });
  }

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    const faltan = Object.fromEntries(Object.entries(elegidas)
      .filter(([, g]) => !g || !idsGraficos.has(g)).map(([c]) => [c, t('votacion.faltaGrafico')]));
    setErrores(faltan);
    if (n === 0) { setError(t('votacion.faltaCausa')); return; }
    if (Object.keys(faltan).length) return;
    setError('');
    setEnviando(true);
    try {
      await guardarAhora();
      const r = await api.partida.votar(Object.entries(elegidas).map(([causaId, graficoId]) => ({ causaId, graficoId })));
      onVotado(r.votaciones);
    } catch {
      setError(t('votacion.error'));
      setEnviando(false);
    }
  }

  const sinGraficos = cargado && tablero.graficos.length === 0;

  return (
    <div className="modal-fondo" onMouseDown={e => { if (e.target === e.currentTarget && !enviando) onCancelar(); }}>
      <form className="modal votacion" role="dialog" aria-modal="true" aria-labelledby="votacion-titulo" onSubmit={enviar} noValidate>
        <h3 id="votacion-titulo" className="modal-titulo">{t('votacion.titulo', { n: ciclo })}</h3>
        {sinGraficos ? (
          <>
            <p className="modal-mensaje">{t('votacion.vacia')}</p>
            <div className="modal-acciones">
              <button type="button" className="btn-fantasma" onClick={onCancelar}>{t('comun.cancelar')}</button>
              <button type="button" className="btn-primario" onClick={onIrAnalisis}>{t('votacion.irAnalisis')}</button>
            </div>
          </>
        ) : (
          <>
            <p className="modal-mensaje">{t('votacion.instrucciones', { n: CAUSAS_A_VOTAR })}</p>
            <p className="votacion-contador" aria-live="polite">{t('votacion.contador', { n, max: CAUSAS_A_VOTAR })}</p>
            <ul className="votacion-causas">
              {catalogo.map(c => {
                const sel = c.id in elegidas;
                const idError = `voto-error-${c.id}`;
                return (
                  <li key={c.id} className={sel ? 'elegida' : ''}>
                    <label>
                      <input type="checkbox" className="casilla" checked={sel} onChange={() => alternar(c.id)}
                        disabled={enviando || (!sel && n >= CAUSAS_A_VOTAR)} />
                      <span>{t(`votacion.causas.${c.id}`)}</span>
                    </label>
                    {sel && (
                      <div className="votacion-respaldo">
                        <label className="campo-label" htmlFor={`voto-${c.id}`}>{t('votacion.grafico')}</label>
                        <select id={`voto-${c.id}`} value={elegidas[c.id]} disabled={enviando}
                          aria-invalid={!!errores[c.id]} aria-describedby={errores[c.id] ? idError : undefined}
                          onChange={e => { const v = e.target.value; setElegidas(x => ({ ...x, [c.id]: v })); setErrores(x => ({ ...x, [c.id]: '' })); }}>
                          <option value="">{t('votacion.eligeGrafico')}</option>
                          {tablero.graficos.map(g => <option key={g.id} value={g.id}>{g.titulo || t('tablero.sinTitulo')}</option>)}
                        </select>
                        {errores[c.id] && <p id={idError} className="campo-error">{errores[c.id]}</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {error && <div className="alerta-error" role="alert">{error}</div>}
            <div className="modal-acciones">
              <button type="button" className="btn-fantasma" onClick={onCancelar} disabled={enviando}>{t('comun.cancelar')}</button>
              <button type="submit" className="btn-primario" disabled={enviando || n === 0} aria-busy={enviando}>
                {t(enviando ? 'votacion.guardando' : 'votacion.guardar')}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
