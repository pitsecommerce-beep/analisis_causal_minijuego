import { useSesion } from '../i18n.js';
import { useState } from 'react';
import { Icono } from './ui/Iconos.js';
import { api } from '../api.js';

export function AsesorAlgoritmico() {
  const [recomendacion, setRecomendacion] = useState<any>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const { t } = useSesion();

  async function consultar() {
    setCargando(true);
    setError('');
    try {
      const rec = await api.experimento.recomendacion();
      setRecomendacion(rec);
    } catch (err: any) {
      setError(t('ui.asesorAlgoritmico.error'));
      void err;
    }
    setCargando(false);
  }

  return (
    <div className="tarjeta" style={{
      marginBottom: 'var(--esp-6)',
      background: 'var(--color-acento-suave)',
      border: '1px solid var(--color-borde-sutil)',
      borderLeft: '3px solid var(--color-acento)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div className="icono-insignia icono-insignia-acento icono-insignia-sm">
          <Icono nombre="asesor" tamano={18} />
        </div>
        <div>
          <strong style={{ color: 'var(--color-acento-texto)', fontSize: 'var(--texto-control)' }}>{t('ui.asesorAlgoritmico.titulo')}</strong>
          <p style={{ fontSize: 'var(--texto-apoyo)', color: 'var(--color-texto-secundario)' }}>{t('ui.asesorAlgoritmico.subtitulo')}</p>
        </div>
      </div>

      {!recomendacion && (
        <button className="btn-fantasma" onClick={consultar} disabled={cargando} aria-busy={cargando}>
          {cargando ? t('ui.asesorAlgoritmico.analizando') : t('ui.asesorAlgoritmico.pedir')}
        </button>
      )}

      {error && (
        <div className="alerta-error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </div>
      )}

      {recomendacion && (
        <div style={{
          marginTop: 12,
          padding: 16,
          background: 'var(--color-superficie)',
          borderRadius: 'var(--radio)',
          border: '1px solid var(--color-borde-sutil)',
        }}>
          <p style={{ fontSize: 'var(--texto-control)', marginBottom: 12, lineHeight: 1.6 }}>{recomendacion.explicacion}</p>
          <div style={{ display: 'flex', gap: 20, fontSize: 'var(--texto-apoyo)', color: 'var(--color-texto-secundario)' }}>
            <span>{t('ui.asesorAlgoritmico.metrica')}: <strong style={{ color: 'var(--color-texto)' }}>{t(`metricas.${recomendacion.metricaPrioritaria}`)}</strong></span>
            <span>{t('ui.asesorAlgoritmico.confianza')}: <strong style={{ color: 'var(--color-texto)' }}>{Math.round(recomendacion.confianza * 100)}%</strong></span>
          </div>
          <button className="btn-fantasma" style={{ marginTop: 12, fontSize: 'var(--texto-apoyo)', padding: '6px 12px' }}
            onClick={() => { setRecomendacion(null); }}>
            {t('ui.asesorAlgoritmico.pedir')}
          </button>
        </div>
      )}
    </div>
  );
}
