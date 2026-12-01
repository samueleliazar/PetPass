// Sistema de diseño de PetPass: colores, espacios y estilos comunes a todas las pantallas.
// Si un color cambia aquí, cambia en toda la app.
export const colores = {
  primario: '#2E7D32',
  primarioClaro: '#E8F5E9',
  primarioOscuro: '#1B5E20',
  peligro: '#C62828',
  peligroClaro: '#FFEBEE',
  aviso: '#EF6C00',
  avisoClaro: '#FFF3E0',
  info: '#1565C0',
  fondo: '#F5F5F5',
  superficie: '#FFFFFF',
  texto: '#212121',
  textoSecundario: '#616161',
  textoTenue: '#9E9E9E',
  borde: '#E0E0E0',
};

// Espacios en múltiplos de 4 y 8
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };

export const radio = { s: 8, m: 12, l: 16, total: 999 };

export const texto = {
  titulo: { fontSize: 22, fontWeight: '700' as const, color: colores.texto },
  subtitulo: { fontSize: 17, fontWeight: '600' as const, color: colores.texto },
  cuerpo: { fontSize: 15, color: colores.texto },
  apoyo: { fontSize: 13, color: colores.textoSecundario },
};

// Sombra suave para tarjetas (Android usa elevation; iPhone, shadow*)
export const sombra = {
  elevation: 2,
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
};

export const tarjeta = {
  backgroundColor: colores.superficie,
  borderRadius: radio.m,
  padding: espacio.l,
  marginBottom: espacio.m,
  ...sombra,
};