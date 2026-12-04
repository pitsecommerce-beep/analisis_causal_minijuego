# Revisión de textos del participante

Lista de los textos que cambiaron en la revisión para usuario final. Todos los textos del participante viven ahora en `src/compartido/i18n/es.ts` y `en.ts`; esta lista indica qué cambió respecto a la versión anterior. Los textos nuevos de las herramientas están en las secciones `constructor`, `graficos`, `tablero`, `votacion`, `decisiones`, `resultados` y `ayuda` de esos archivos.

## Textos técnicos eliminados

| Antes | Ahora |
|---|---|
| `Días de captura en sucursal (calculado)` y demás columnas con `(calculado)` | Nombre sin paréntesis, con ícono ƒ y tooltip «Columna calculada a partir de los datos» |
| `Días de captura de la solicitud (cruce)` y demás columnas con `(cruce)` | `Días de captura de la solicitud`, `Errores de la solicitud`, `Estatus de la solicitud` |
| `Quejas del cliente (cruce con comentarios)` | `Quejas del cliente` |
| `(vacío)` | `Sin dato` |
| Insignias `Verificaciones: medianas_iguales, error_captura_frecuente…` en Datos | Eliminadas |
| «Ver detalles completos» con el desglose crudo de puntos en Resultados | Eliminado |
| Mensajes crudos del servidor (`Error del servidor (500)`, `err.message`) | Mensaje breve con acción: «No se pudieron cargar los datos. Intenta de nuevo.» y equivalentes por pantalla |
| `Partida`, `Jugador` como valores de respaldo | Eliminados |

## Nombres de columnas

| Antes | Ahora |
|---|---|
| Comentarios (columna de la base) | Bitácora del expediente |
| Envío a back office (CrOP) | Envío a CrOP |
| Recepción en back office (CrOP) | Recepción en CrOP |
| Categoría primaria | Categoría principal |
| (no se mostraba) ID del comentario | Folio |
| Errores en comentarios | Número de errores |
| Mes de inicio de captura | Mes de inicio |

Columnas calculadas nuevas: Días de envío a CrOP, Días en CrOP, Días hasta buró, Días totales del proceso, Errores de captura, Documentos incompletos, Documentos ilegibles, Otros errores (solo bases originales), Tiene reproceso, Rechazada por buró después de reproceso, Aprobada sin tarjeta enviada.

## Métricas y resultados (modo completo)

| Antes | Ahora |
|---|---|
| Ventana de captura (media) | Ventana de captura, media |
| Ciclo total (mediana) | Ciclo total, mediana |
| Quejas (índice) | Índice de quejas |
| Diagnóstico (causa raíz) | Diagnóstico de causa raíz |
| Criterio (evidencia) | Criterio con evidencia |
| Impacto (mejora KPIs) | Impacto en los KPIs |
| Método (hitos de Bohn) | Método de Bohn |
| Ramón Betancourt (Consejo) | Ramón Betancourt, Consejo |
| Resultado Final | Resultado final |
| de 1000 puntos | de 1,000 puntos |

## Decisiones

| Antes | Ahora |
|---|---|
| Confirmar 2 acción(es) | Confirmar 2 acciones / Confirmar 1 acción |
| Confirmar 2 accion(es) ($50) | Confirmar 2 acciones ($50) |
| 2 ciclo(s) | 2 ciclos / 1 ciclo |
| Ninguna (decisión sin causa ligada) | Ninguna, decisión sin causa ligada |
| Selecciona... | Selecciona una métrica |
| Métrica (actual: 18.9 dias) | Métrica, actual: 18.9 días |
| Valor prometido (actual: 18.9) | Valor prometido actual: 18.9 |
| Error de servidor por presupuesto | «No te alcanza el presupuesto para esas acciones.» |

## Espina de pescado, votación y pendientes

Se eliminaron la espina de pescado, los 5 porqués, la Lista de Pendientes, El caso y la Vista del proceso. Sus secciones de texto (`espina`, `espinaUi`, `pendientesUi`, `caso`, `proceso`) ya no existen. El botón «Adjuntar a la espina» se quitó del constructor.

## Votación de cierre de ciclo (nueva)

Al cerrar cada ciclo el equipo elige hasta 3 causas de un catálogo fijo de 10 y liga a cada una un gráfico de su Tablero. El orden del catálogo cambia en cada partida. Textos en la sección `votacion`, incluidas las 10 causas en `votacion.causas`. El error «Elige un gráfico» aparece junto al campo.

## Inducción (modo completo)

Se redujo a 4 pasos: «Bienvenido(a)», «Las reglas», «Dónde trabajar» y «Cómo te evaluamos». El resto pasó a la ayuda contextual (botón `?`), con un texto por pestaña en la sección `ayuda`.

## Acceso y sala de espera

| Antes | Ahora |
|---|---|
| Tu nombre | Tu nombre o el de tu equipo |
| Sesión no encontrada | No encontramos esa sesión. Revisa el código con tu profesor. |
| Sesión llena | La sesión está llena. Avisa a tu profesor. |
| La sesión ya no acepta jugadores | Esta sesión ya no acepta participantes. |
| La sesión aún no ha sido iniciada por el profesor. Espera un momento y recarga. | Tu profesor aún no inicia la sesión. Espera un momento. |
| Mucho éxito, Director(a). | Mucho éxito. |

La página para unirse cambia al idioma de la sesión en cuanto el código es válido.

## Diálogos de asesores

R2 conserva exactamente los mismos textos (lo comprueba `tests/dialogos.test.ts`). En las bases originales cambian solo estas líneas:

| Asesor | R2 | Bases originales |
|---|---|---|
| Bernardo | …la captura tarda 11 días y el back office también 11 días, en mediana. / Si tardan lo mismo, el problema no está en mis sucursales sino en CrOP. | …en mediana, la captura tarda {X} días y el back office, {Y}. / Antes de culpar a mis sucursales, revisen también lo que pasa en CrOP. |
| Óscar | La mitad de los errores son de captura… | Casi la mitad de los errores son de captura… (según la base) |
| Silvia | El error de captura es, por mucho, el más frecuente. / …capacitación para las 18 sucursales. | El error de captura es el más frecuente. / …capacitación para todas las sucursales. |
| Diego (ambos) | Recomendaba checklist, buró y plástico | Recomienda checklist y capacitar a las 3 sucursales foco; buró y plástico son hallazgos secundarios |
| Diego | Hay 142 expedientes aprobados… / Tres sucursales, la 110, la 676 y la 728, generan el 40% de los errores. | Hay expedientes aprobados… / Dos sucursales, la 110 y la 676 (A) o la 336 y la 637 (B), son las que más errores generan. |

## Comentarios de clientes de R2

Se reescribieron 75 de los 90 textos para que no contradigan su evidencia y no se repitan plantillas. El detalle completo está en `scripts/comentarios/r2.ts`.

## Inducción del modo informativo

Se redujo a 3 pasos: «Bienvenidos», «Dónde trabajar» y «Lo que esperamos». El modo informativo abre en Datos. Textos en `onboardingInformativo`.

## Otros textos nuevos

- Resultados: desenlace, «Tus hallazgos clave» (con la etiqueta «Hallazgo adicional válido» para plástico y buró) y «Qué faltó». El desglose de puntos queda en un apartado plegable.
- Tablero: aviso «Deshacer» de 5 segundos al quitar un gráfico o una acción, y aviso cuando un cambio no se pudo guardar.
- Página no encontrada (404) y título de la pestaña del navegador por pantalla (sección `titulos`).
- Panel del profesor: nota de una línea bajo cada opción de configuración. La opción Base aparece deshabilitada en modo completo con el motivo en la nota.
- Separadores de punto medio y guiones largos reemplazados por comas o dos puntos en toda la interfaz.
