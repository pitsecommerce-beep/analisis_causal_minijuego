// Conversaciones vistas y respondidas en la Sala de Juntas (por pestaña)
export const CLAVE_MEMORIA_SALA = 'salaJuntas:v1';
// Lista de pendientes de versiones anteriores, que ya no existe
const CLAVE_PENDIENTES_ANTERIOR = 'pendientes:v1';

// Lo que el navegador recuerda de una partida no debe pasar a la siguiente participación
export function olvidarPartidaAnterior() {
  try {
    localStorage.removeItem(CLAVE_PENDIENTES_ANTERIOR);
    sessionStorage.removeItem(CLAVE_MEMORIA_SALA);
  } catch { /* sin almacenamiento */ }
}
