import { Types } from 'mongoose';
import { LecturaEmergencia } from '../models/LecturaEmergencia';
import { Tutor } from '../models/Tutor';
import { enviarCorreo } from '../config/correo';
import { enviarPush } from './push';

// HU25: bots de vista previa (WhatsApp, Telegram, Facebook, etc.) y programas automáticos
const BOTS =
  /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|skype|linkedin|embedly|curl|wget|python-requests|headless/i;

export function esBot(userAgent?: string) {
  return !userAgent || BOTS.test(userAgent);
}

const MINUTOS_ENTRE_AVISOS = 2;

type DatosLectura = {
  id?: Types.ObjectId; // id del escaneo, lo genera la ficha para asociarle la ubicación
  idMascota: Types.ObjectId;
  idTutor: Types.ObjectId;
  nombreMascota: string;
  uuidPlaca: string | null;
  idAlerta: Types.ObjectId | null;
  canal: 'NFC' | 'QR';
  userAgent?: string;
};

export async function registrarLectura(d: DatosLectura) {
  // Los bots no cuentan como escaneo: no se guardan ni avisan
  if (esBot(d.userAgent)) return;

  // ¿Hubo otro escaneo hace poco? (se revisa ANTES de guardar el nuevo)
  const desde = new Date(Date.now() - MINUTOS_ENTRE_AVISOS * 60 * 1000);
  const huboReciente = await LecturaEmergencia.exists({
    id_mascota: d.idMascota,
    fecha_hora: { $gte: desde },
  });

  await LecturaEmergencia.create({
    ...(d.id ? { _id: d.id } : {}),
    id_mascota: d.idMascota,
    uuid_placa: d.uuidPlaca,
    id_alerta: d.idAlerta,
    canal: d.canal,
    user_agent: d.userAgent?.slice(0, 500) ?? null,
  });

  if (huboReciente) return; // ya se avisó hace menos de 10 minutos

  const tutor = await Tutor.findById(d.idTutor).select('email nombre_completo').lean();
  if (!tutor) return;

  const hora = new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' });
  const extra = d.idAlerta
    ? '<p><b>Tu mascota está reportada como extraviada: alguien podría haberla encontrado.</b></p>'
    : '';

    // HU25: aviso por push (Android)
  await enviarPush(d.idTutor, {
    titulo: `🐾 Escanearon la medalla de ${d.nombreMascota}`,
    cuerpo: d.idAlerta
      ? '¡Está reportada como extraviada! Alguien podría haberla encontrado.'
      : `Alguien abrió su ficha de emergencia (por ${d.canal}).`,
    datos: { idMascota: String(d.idMascota) },
  });

  // HU25: aviso por correo (si falla, que quede en los logs)
  try {
    await enviarCorreo(
      tutor.email,
      `🐾 Escanearon la medalla de ${d.nombreMascota}`,
      `<p>Hola ${tutor.nombre_completo}:</p>
       <p>Alguien escaneó la medalla de <b>${d.nombreMascota}</b> el ${hora} (por ${d.canal}).</p>
       ${extra}
       <p>Si tienes tu teléfono visible en la ficha, es posible que te llamen pronto.</p>`
    );
  } catch (e) {
    console.error('Error al enviar el correo de escaneo:', e);
  }
}

// Recta final: quien escaneó la medalla comparte su ubicación con el tutor.
// Solo se acepta una vez por escaneo, de esa misma mascota y dentro de los 30 minutos siguientes.
const MINUTOS_PARA_UBICACION = 30;

type DatosUbicacion = {
  idLectura: string;
  idMascota: Types.ObjectId;
  idTutor: Types.ObjectId;
  nombreMascota: string;
  lat: number;
  lng: number;
  precision: number | null;
};

export async function guardarUbicacion(d: DatosUbicacion) {
  const desde = new Date(Date.now() - MINUTOS_PARA_UBICACION * 60 * 1000);
  const lectura = await LecturaEmergencia.findOneAndUpdate(
    { _id: d.idLectura, id_mascota: d.idMascota, fecha_hora: { $gte: desde }, ubicacion: null },
    { $set: { ubicacion: { lat: d.lat, lng: d.lng, precision_m: d.precision, fecha: new Date() } } },
    { new: true }
  );
  if (!lectura) return false; // no existe, es de otra mascota, expiró o ya tenía ubicación

  const mapa = `https://www.google.com/maps?q=${d.lat},${d.lng}`;

  await enviarPush(d.idTutor, {
    titulo: `📍 Compartieron la ubicación de ${d.nombreMascota}`,
    cuerpo: 'Quien encontró a tu mascota te envió dónde está. Toca para ver el mapa.',
    datos: { idMascota: String(d.idMascota), mapa },
  });

  const tutor = await Tutor.findById(d.idTutor).select('email nombre_completo').lean();
  if (tutor) {
    try {
      await enviarCorreo(
        tutor.email,
        `📍 Ubicación de ${d.nombreMascota}`,
        `<p>Hola ${tutor.nombre_completo}:</p>
         <p>La persona que escaneó la medalla de <b>${d.nombreMascota}</b> compartió su ubicación${
           d.precision ? ` (margen de unos ${d.precision} m)` : ''
         }.</p>
         <p><a href="${mapa}">Ver la ubicación en Google Maps</a></p>`
      );
    } catch (e) {
      console.error('Error al enviar el correo de ubicación:', e);
    }
  }
  return true;
}