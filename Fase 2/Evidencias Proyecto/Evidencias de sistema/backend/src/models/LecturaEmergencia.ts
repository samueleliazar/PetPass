import { Schema, model } from 'mongoose';

export const CANALES = ['NFC', 'QR'] as const;

// Ubicación que comparte quien escanea la medalla (solo si toca el botón y da permiso)
const ubicacionSchema = new Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
    precision_m: { type: Number, min: 0, default: null }, // margen de error en metros
    fecha: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const lecturaSchema = new Schema(
  {
    id_mascota: { type: Schema.Types.ObjectId, ref: 'Mascota', required: true },
    uuid_placa: { type: String, default: null }, // null si se usó el QR
    id_alerta: { type: Schema.Types.ObjectId, ref: 'AlertaExtravio', default: null },
    fecha_hora: { type: Date, required: true, default: Date.now },
    canal: { type: String, enum: CANALES, required: true },
    user_agent: { type: String, default: null, maxlength: 500 },
    ubicacion: { type: ubicacionSchema, default: null },
  },
  { versionKey: false }
);

// Para listar los escaneos de una mascota en orden, y los de cada extravío (HU36)
lecturaSchema.index({ id_mascota: 1, fecha_hora: -1 });
lecturaSchema.index({ id_alerta: 1 });

export const LecturaEmergencia = model('LecturaEmergencia', lecturaSchema);