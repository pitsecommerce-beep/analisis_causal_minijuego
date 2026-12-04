import { useEffect, useRef } from 'react';
import { useSesion } from '../i18n.js';
import { DICCIONARIOS } from '../../compartido/i18n/index.js';
import { Icono } from './ui/Iconos.js';
import type { Vista } from '../paginas/Juego.js';

interface Props {
  vista: Vista;
  informativo: boolean;
  onCerrar: () => void;
  onRepetirBienvenida: () => void;
}

// Ayuda de la pestaña abierta: lo que antes explicaba el recorrido, ahora a demanda
export function AyudaContextual({ vista, informativo, onCerrar, onRepetirBienvenida }: Props) {
  const { t, config } = useSesion();
  const textos = DICCIONARIOS[config.idioma].ayuda[informativo ? 'informativo' : 'completo'][vista];
  const cerrarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cerrarRef.current?.focus({ preventScroll: true });
    const onTecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', onTecla);
    return () => window.removeEventListener('keydown', onTecla);
  }, [onCerrar]);

  return (
    <div className="modal-fondo" onMouseDown={e => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal ayuda" role="dialog" aria-modal="true" aria-labelledby="ayuda-titulo">
        <div className="ayuda-cabecera">
          <h3 id="ayuda-titulo" className="modal-titulo">{textos.titulo}</h3>
          <button ref={cerrarRef} className="btn-icono" onClick={onCerrar} aria-label={t('ui.cerrar')}><Icono nombre="cerrar" tamano={18} /></button>
        </div>
        <ul className="ayuda-lista">
          {textos.puntos.map((p: string) => <li key={p}>{p}</li>)}
        </ul>
        <div className="modal-acciones">
          <button className="btn-fantasma" onClick={onRepetirBienvenida}>{t('ayuda.repetir')}</button>
        </div>
      </div>
    </div>
  );
}
