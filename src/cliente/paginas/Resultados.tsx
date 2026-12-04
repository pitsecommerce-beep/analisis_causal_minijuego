import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useUI } from '../componentes/ui/Notificaciones.js';
import { Esqueleto } from '../componentes/ui/Esqueleto.js';
import { PiePagina } from '../componentes/ui/PiePagina.js';
import { RamonMedioCuerpo } from '../componentes/Betancourt.js';
import { CATALOGO_CAUSAS } from '../../compartido/causas.js';
import { HITOS } from '../../compartido/metodo.js';
import type { Hito } from '../../compartido/metodo.js';
import { useSesion } from '../i18n.js';
import { useTitulo } from '../titulo.js';

type Tono = 'exito' | 'primario' | 'advertencia' | 'peligro';
const TONO_DESENLACE: Record<string, Tono> = {
  reconversion: 'exito', buen_trabajo: 'primario', sobreviviste: 'advertencia', en_la_mira: 'peligro', destituido: 'peligro',
};
const DIMENSIONES = [
  { id: 'diagnostico', max: 300 }, { id: 'criterio', max: 250 }, { id: 'impacto', max: 250 },
  { id: 'metodo', max: 150 }, { id: 'compromisos', max: 50 }, { id: 'penalizaciones', max: 0 },
] as const;

interface CausaResultado { id: string; tipo: string; verificada: boolean; puntos: number }

// Cierre de la experiencia: desenlace, tres hallazgos clave del equipo y qué faltó, en ese orden.
// Las causas ya se votaron al cerrar cada ciclo, así que la evaluación se pide al llegar.
export function Resultados() {
  const { t } = useSesion();
  const nav = useNavigate();
  const { confirmar } = useUI();
  const [resultado, setResultado] = useState<any>(null);
  const [error, setError] = useState(false);
  useTitulo(t('titulos.resultados'));

  const evaluar = useCallback(async () => {
    setError(false);
    try {
      setResultado(await api.partida.cierre());
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    if (!localStorage.getItem('token')) { nav('/unirse'); return; }
    evaluar();
  }, []);

  async function salir() {
    const ok = await confirmar({ titulo: t('juego.salirTitulo'), mensaje: t('resultados.salirMensaje'), textoConfirmar: t('juego.salir'), icono: 'salir' });
    if (!ok) return;
    localStorage.clear();
    nav('/unirse');
  }

  if (!resultado) {
    return (
      <div className="pagina">
        <main className="pagina-contenido resultados">
          {error ? (
            <div className="alerta-error" role="alert">
              {t('resultados.errorCierre')}
              <button className="btn-fantasma btn-sm" onClick={evaluar}>{t('comun.reintentar')}</button>
            </div>
          ) : (
            <>
              <p className="datos-nota" role="status">{t('resultados.evaluando')}</p>
              <Esqueleto forma="resultados" />
            </>
          )}
        </main>
        <PiePagina />
      </div>
    );
  }

  const { desglose, desenlace, ramonCierre } = resultado;
  const tono = TONO_DESENLACE[desenlace.id] ?? 'primario';
  const causas: CausaResultado[] = desglose.causas ?? [];
  const hallazgos = [...causas.filter(c => c.tipo === 'raiz' && c.verificada), ...causas.filter(c => c.tipo === 'secundaria' && c.verificada)].slice(0, 3);
  const respaldadas = new Set(causas.filter(c => c.verificada).map(c => c.id));
  const raicesFaltantes = CATALOGO_CAUSAS.filter(c => c.tipo === 'raiz' && !respaldadas.has(c.id));
  const espurias = causas.filter(c => c.tipo === 'espuria');
  const hitosFaltantes = (Object.keys(HITOS) as Hito[]).filter(h => desglose.hitos && !desglose.hitos[h]);
  const nadaFalto = raicesFaltantes.length === 0 && espurias.length === 0 && hitosFaltantes.length === 0;

  return (
    <div className="pagina">
      <main className="pagina-contenido resultados">
        <section className={`tarjeta desenlace desenlace-${tono}`} aria-labelledby="desenlace-titulo">
          <p className="desenlace-etiqueta">{t('resultados.final')}</p>
          <h1 id="desenlace-titulo">{t(`resultados.desenlaces.${desenlace.id}`)}</h1>
          <p className="desenlace-puntos"><strong>{desglose.total}</strong> <span>{t('resultados.dePuntos')}</span></p>
        </section>

        {ramonCierre && (
          <section className="tarjeta ramon-cierre">
            <RamonMedioCuerpo animo={tono === 'exito' ? 'feliz' : tono === 'peligro' ? 'enojado' : 'neutral'} />
            <div>
              <strong className="ramon-nombre">{t('resultados.ramon')}</strong>
              {ramonCierre.lineas.map((l: string, i: number) => <p key={i}>{l}</p>)}
            </div>
          </section>
        )}

        <section className="tarjeta" aria-labelledby="hallazgos-titulo">
          <h2 id="hallazgos-titulo" className="seccion-titulo"><span className="seccion-numero">1</span>{t('resultados.hallazgosTitulo')}</h2>
          {hallazgos.length === 0 ? <p className="datos-nota">{t('resultados.sinHallazgos')}</p> : (
            <ol className="hallazgos">
              {hallazgos.map(c => (
                <li key={c.id}>
                  <span>{t(`votacion.causas.${c.id}`)}</span>
                  <span className="hallazgo-tipo">{t(c.tipo === 'raiz' ? 'resultados.hallazgoRaiz' : 'resultados.hallazgoAdicional')}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="tarjeta" aria-labelledby="falto-titulo">
          <h2 id="falto-titulo" className="seccion-titulo"><span className="seccion-numero">2</span>{t('resultados.faltoTitulo')}</h2>
          {nadaFalto ? <p className="datos-nota">{t('resultados.nadaFalto')}</p> : (
            <ul className="falto">
              {raicesFaltantes.map(c => <li key={c.id}><span className="falto-tipo">{t('resultados.faltoCausa')}</span>{t(`votacion.causas.${c.id}`)}</li>)}
              {espurias.map(c => <li key={c.id}><span className="falto-tipo">{t('resultados.faltoEspuria')}</span>{t(`votacion.causas.${c.id}`)}</li>)}
              {hitosFaltantes.map(h => <li key={h}><span className="falto-tipo">{t('resultados.faltoMetodo')}</span>{t(`resultados.hitos.${h}`)}</li>)}
            </ul>
          )}
        </section>

        <details className="tarjeta desglose">
          <summary>{t('resultados.desglose')}</summary>
          <dl>
            {DIMENSIONES.map(({ id, max }) => {
              const valor = desglose[id] as number;
              return (
                <div key={id} className="desglose-fila">
                  <dt>{t(`resultados.dimensiones.${id}`)}</dt>
                  <dd className={id === 'penalizaciones' && valor < 0 ? 'negativo' : ''}>{valor}{max > 0 && <span className="desglose-max"> / {max}</span>}</dd>
                  {max > 0 && <div className="barra-resultado" aria-hidden="true"><div className="barra-resultado-relleno" style={{ width: `${Math.min(100, Math.max(0, (valor / max) * 100))}%` }} /></div>}
                </div>
              );
            })}
          </dl>
        </details>

        <button className="btn-primario btn-bloque" onClick={salir}>{t('resultados.salir')}</button>
      </main>
      <PiePagina />
    </div>
  );
}
