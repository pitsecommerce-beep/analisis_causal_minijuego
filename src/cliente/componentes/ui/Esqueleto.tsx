import { useSesion } from '../../i18n.js';

type Forma = 'tabla' | 'analisis' | 'tablero' | 'resultados';

// Esqueleto de carga: muestra la forma de la pantalla mientras llegan los datos
export function Esqueleto({ forma }: { forma: Forma }) {
  const { t } = useSesion();
  const barras = (n: number, clase = 'esq-linea') => Array.from({ length: n }, (_, i) => <div key={i} className={clase} />);
  return (
    <div className={`esqueleto esqueleto-${forma}`} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t('comun.cargando')}</span>
      {forma === 'tabla' && (
        <>
          <div className="esq-fila">{barras(3, 'esq-boton')}</div>
          <div className="tarjeta">{barras(10)}</div>
        </>
      )}
      {forma === 'analisis' && (
        <div className="esq-dos">
          <div className="tarjeta">{barras(6)}</div>
          <div className="tarjeta"><div className="esq-bloque" /></div>
        </div>
      )}
      {forma === 'tablero' && (
        <>
          <div className="tarjeta">{barras(3)}</div>
          <div className="esq-dos"><div className="tarjeta"><div className="esq-bloque" /></div><div className="tarjeta"><div className="esq-bloque" /></div></div>
        </>
      )}
      {forma === 'resultados' && (
        <>
          <div className="tarjeta"><div className="esq-titular" />{barras(2)}</div>
          <div className="tarjeta">{barras(6)}</div>
        </>
      )}
    </div>
  );
}
