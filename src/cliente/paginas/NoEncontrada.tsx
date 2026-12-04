import { Link } from 'react-router-dom';
import { useSesion } from '../i18n.js';
import { useTitulo } from '../titulo.js';
import { PiePagina } from '../componentes/ui/PiePagina.js';

// Página 404 propia: explica qué pasó y ofrece una sola salida
export function NoEncontrada() {
  const { t } = useSesion();
  useTitulo(t('titulos.noEncontrada'));
  return (
    <div className="pagina">
      <main className="pagina-contenido no-encontrada">
        <img src="/favicon.png" alt="ETF Bank" width={48} height={48} />
        <p className="seccion-numero" aria-hidden="true">404</p>
        <h1>{t('noEncontrada.titulo')}</h1>
        <p className="datos-nota">{t('noEncontrada.texto')}</p>
        <Link to="/" className="btn-primario">{t('noEncontrada.volver')}</Link>
      </main>
      <PiePagina />
    </div>
  );
}
