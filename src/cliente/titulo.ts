import { useEffect } from 'react';

const MARCA = 'ETF Bank';

// Título de la pestaña del navegador según la pantalla
export function useTitulo(titulo: string | null | undefined) {
  useEffect(() => {
    document.title = titulo ? `${titulo} | ${MARCA}` : `${MARCA} | IPADE`;
  }, [titulo]);
}
