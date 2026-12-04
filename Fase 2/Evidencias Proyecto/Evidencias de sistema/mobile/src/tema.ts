// Sistema de diseño "Pasaporte" de PetScope (ver guia-diseno-pasaporte.md en el proyecto).
// Si un valor cambia aquí, cambia en toda la app.
//
// Las pantallas nuevas usan: color, radio, espacio, fuente, tamano, sombraFlotante.
// Más abajo están los nombres antiguos (colores, texto, tarjeta) apuntando a los valores
// nuevos, para que las pantallas que aún no se rediseñan sigan funcionando.

// ───────────────────────── Paleta ─────────────────────────
export const color = {
  marca: '#2E7D32', // botones principales, encabezado pasaporte, íconos activos
  marcaOscura: '#1B5E20', // texto sobre verde suave
  marcaSuave: '#E8F5E9', // fondo de chips "Al día", pestaña activa
  marcaMedia: '#C8E6C9', // fondo de avatar, textos secundarios sobre verde
  alerta: '#C2410C', // SOLO alertas: alergias, extravío, vacunas por vencer
  alertaSuave: '#FFE9D6', // fondo de avisos de alerta
  alertaFondo: '#FFF4EC', // fondo de recuadro de alerta con borde
  alertaTexto: '#8A3B00', // texto sobre alertaSuave
  error: '#B3261E', // errores de formularios (no son alertas de salud)
  errorSuave: '#FDECEA',
  consulta: '#2B4C7E', // ícono de consultas en el historial
  consultaSuave: '#E3ECF7',
  fondo: '#FAF6EE', // fondo de todas las pantallas (papel)
  tarjeta: '#FFFFFF',
  borde: '#E8E1D3', // borde de tarjetas
  bordeCampo: '#DDD6C8', // borde de inputs
  separador: '#EFEAE0',
  segmento: '#EFE9DC', // fondo de pestañas segmentadas
  neutroSuave: '#EFEBE2', // chips neutros ("Sin medalla"), íconos de documentos
  neutroTexto: '#5C5A52',
  lineaTiempo: '#E2DBCC',
  texto: '#1F2A24',
  textoMedio: '#4A4943',
  textoSuave: '#6B6A60', // etiquetas, fechas (contraste ≥ 4.5 sobre el fondo)
  iconoSuave: '#9A968A', // chevrons y placeholders
  blanco: '#FFFFFF',
};

// Color de los textos de ejemplo dentro de los campos (placeholderTextColor)
export const colorPlaceholder = color.iconoSuave;

// ───────────────────────── Medidas ─────────────────────────
export const radio = {
  chico: 10,
  medio: 14,
  tarjeta: 18,
  grande: 22,
  pildora: 999,
  // nombres antiguos
  s: 10,
  m: 14,
  l: 18,
  total: 999,
};

// Margen lateral de pantalla = espacio.xl (20)
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 };

// ───────────────────────── Tipografía ─────────────────────────
// Nunito se carga en src/app/_layout.tsx. Con una fuente propia NO se usa fontWeight:
// cada grosor es su propia fuente.
export const fuente = {
  titulo: 'Nunito_800ExtraBold',
  negrita: 'Nunito_700Bold',
  seminegrita: 'Nunito_600SemiBold',
  texto: 'Nunito_500Medium',
};

export const tamano = { etiqueta: 12, chico: 13, cuerpo: 15, subtitulo: 16, titulo: 20, tituloGrande: 28 };

// ───────────────────────── Sombras ─────────────────────────
// Las tarjetas NO llevan sombra (llevan borde). Solo el botón flotante.
export const sombraFlotante = {
  shadowColor: '#2E7D32',
  shadowOpacity: 0.35,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 6,
};

// ─────────────── Nombres antiguos (compatibilidad) ───────────────
// Se irán reemplazando por `color` pantalla por pantalla. No agregar usos nuevos.
export const colores = {
  primario: color.marca,
  primarioClaro: color.marcaSuave,
  primarioOscuro: color.marcaOscura,
  peligro: color.error,
  peligroClaro: color.errorSuave,
  aviso: color.alerta,
  avisoClaro: color.alertaSuave,
  info: color.consulta,
  fondo: color.fondo,
  superficie: color.tarjeta,
  texto: color.texto,
  textoSecundario: color.textoSuave,
  textoTenue: color.iconoSuave,
  borde: color.borde,
};

export const texto = {
  titulo: { fontFamily: fuente.titulo, fontSize: 22, color: color.texto },
  subtitulo: { fontFamily: fuente.negrita, fontSize: 17, color: color.texto },
  cuerpo: { fontFamily: fuente.texto, fontSize: tamano.cuerpo, color: color.texto },
  apoyo: { fontFamily: fuente.texto, fontSize: tamano.chico, color: color.textoSuave },
  // Títulos de sección: "VACUNAS", "NOVIEMBRE 2026"
  seccion: {
    fontFamily: fuente.negrita,
    fontSize: tamano.chico,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: color.textoSuave,
  },
};

// Sombra suave antigua (la usan algunas pantallas aún no rediseñadas)
export const sombra = {
  elevation: 2,
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
};

// Tarjeta "Pasaporte": blanca, con borde y sin sombra
export const tarjeta = {
  backgroundColor: color.tarjeta,
  borderRadius: radio.tarjeta,
  borderWidth: 1,
  borderColor: color.borde,
  padding: 14,
  marginBottom: espacio.m,
};