// Copia en JS de los tokens de variables.css para lo que no puede leer CSS:
// atributos de SVG que se exportan a PNG y el lienzo de la Sala de Juntas.
// Si cambias un color aquí, cámbialo también en variables.css.
export const TOKENS = {
  superficie: '#FFFFFF',
  superficieAlt: '#EEF1F5',
  filaAlterna: '#F9FAFC',
  borde: '#DDE2EA',
  bordeSutil: '#E9ECF1',
  texto: '#1F2733',
  textoSecundario: '#5D6979',
  textoTerciario: '#808A98',
  primario: '#24446B',
  acento: '#B08A59',
  acentoTexto: '#7F6138',
  pixelAmbar: '#F2C14E',
};

// Series de gráficos: grises azulados; el primario y el dorado solo para la serie que destaca
export const SERIES = {
  barra: '#9AA6B5',
  destacada: TOKENS.primario,
  acento: TOKENS.acento,
  grupos: [TOKENS.primario, TOKENS.acento, '#7A8CA3', '#B9C3CF'],
  // Escala de un solo tono para el formato condicional (rgb del primario)
  escalaRgb: '36, 68, 107',
};
