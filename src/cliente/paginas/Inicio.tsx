import { useNavigate } from 'react-router-dom';
import { PiePagina } from '../componentes/ui/PiePagina.js';
import { useTitulo } from '../titulo.js';

export function Inicio() {
  const nav = useNavigate();
  useTitulo(null);

  return (
    <div className="pagina inicio">
      <main className="inicio-contenido">
        <div className="inicio-tarjeta tarjeta">
          <img className="inicio-logo" src="/favicon.png" alt="IPADE" width={56} height={56} />
          <h1 className="inicio-titulo">Director de Operaciones</h1>
          <p className="inicio-marca">ETF Bank</p>
          <p className="inicio-sub">Simulador de Análisis Causal</p>
          <div className="inicio-acciones">
            <button className="btn-primario btn-bloque" onClick={() => nav('/unirse')}>
              Entrar como Participante
            </button>
            <button className="btn-fantasma btn-bloque" onClick={() => nav('/profesor')}>
              Panel del Profesor
            </button>
          </div>
        </div>
      </main>
      <PiePagina />
    </div>
  );
}
