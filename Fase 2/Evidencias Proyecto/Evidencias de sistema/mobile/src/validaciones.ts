// Reglas de validación comunes a todos los formularios.
// Cada función devuelve el mensaje de error, o '' si el dato es válido.
import { aTexto } from './componentes/CampoFecha';

export const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Celular chileno: +56 9 seguido de 8 dígitos
export const FORMATO_CELULAR = /^\+569\d{8}$/;

const hoy = () => aTexto(new Date()); // "AAAA-MM-DD" de hoy, en hora local

// Quita espacios y guiones: "+56 9 1234-5678" → "+56912345678"
export function limpiarTelefono(t: string) {
  return t.replace(/[\s-]/g, '');
}

export function validarCorreo(v: string) {
  if (!v.trim()) return 'Escribe tu correo';
  return FORMATO_CORREO.test(v.trim()) ? '' : 'Ingresa un correo válido (ejemplo: nombre@correo.cl)';
}

export function validarTelefono(v: string, opcional = false) {
  const t = limpiarTelefono(v);
  if (!t) return opcional ? '' : 'Escribe tu teléfono';
  return FORMATO_CELULAR.test(t) ? '' : 'Debe tener 8 dígitos después de +56 9 (ejemplo: +56912345678)';
}

export function validarClave(v: string, minimo = 8) {
  return v.length >= minimo ? '' : `La contraseña debe tener al menos ${minimo} caracteres`;
}

export function validarNombre(v: string, que = 'el nombre', maximo = 40) {
  const t = v.trim();
  if (!t) return `Escribe ${que}`;
  return t.length <= maximo ? '' : `Máximo ${maximo} caracteres`;
}

// Peso en kg: acepta coma o punto (8,5 u 8.5)
export function validarPeso(v: string, opcional = true) {
  const t = v.trim().replace(',', '.');
  if (!t) return opcional ? '' : 'Escribe el peso';
  const n = Number(t);
  return Number.isFinite(n) && n > 0 && n < 150 ? '' : 'Ingresa un peso entre 0,1 y 150 kg';
}

export function pesoANumero(v: string): number | null {
  const t = v.trim().replace(',', '.');
  return t ? Number(t) : null;
}

// Fechas en formato "AAAA-MM-DD" (como las entrega CampoFecha)
export function validarFechaPasada(v: string, que = 'la fecha', opcional = false) {
  if (!v) return opcional ? '' : `Elige ${que}`;
  return v.slice(0, 10) <= hoy() ? '' : 'No puede ser una fecha futura';
}

export function validarFechaNacimiento(v: string) {
  const error = validarFechaPasada(v, 'la fecha de nacimiento');
  if (error) return error;
  const limite = new Date();
  limite.setFullYear(limite.getFullYear() - 30);
  return v.slice(0, 10) >= aTexto(limite) ? '' : 'Revisa el año: no puede tener más de 30 años';
}

export function validarFechaFutura(v: string, que = 'la fecha', opcional = false) {
  if (!v) return opcional ? '' : `Elige ${que}`;
  return v.slice(0, 10) >= hoy() ? '' : 'Debe ser hoy o una fecha futura';
}

// Por ejemplo: la próxima dosis debe ser después de la fecha en que se aplicó
export function validarPosterior(v: string, base: string, mensaje: string) {
  if (!v || !base) return '';
  return v.slice(0, 10) > base.slice(0, 10) ? '' : mensaje;
}