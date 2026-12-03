import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, espacio, fuente } from '../tema';
import { ChipEstado } from './ChipEstado';

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  tipo: string; // tipo_registro: Vacuna, Tratamiento, Receta, Peso, Control
  titulo: string;
  detalle?: string;
  fecha: string; // "12 nov"
  leidoDelCarnet?: boolean; // registros hechos con el OCR
  proximaDosis?: string; // "12 feb"
  ultima?: boolean; // la última fila no lleva la línea de tiempo hacia abajo
  onVerOriginal?: () => void; // abre la foto del carnet (HU13)
};

// Ícono y colores por tipo (guía Pasaporte, sección 4.5)
const TIPOS: Record<string, { icono: NombreIcono; fondo: string; tinta: string }> = {
  Vacuna: { icono: 'needle', fondo: color.marcaSuave, tinta: color.marca },
  Tratamiento: { icono: 'pill', fondo: color.alertaSuave, tinta: color.alerta },
  Receta: { icono: 'clipboard-text-outline', fondo: color.alertaSuave, tinta: color.alerta },
  Control: { icono: 'stethoscope', fondo: color.consultaSuave, tinta: color.consulta },
  Peso: { icono: 'scale-bathroom', fondo: color.consultaSuave, tinta: color.consulta },
};
const OTRO = { icono: 'file-document-outline' as NombreIcono, fondo: color.neutroSuave, tinta: color.neutroTexto };

export function FilaHistorial({ tipo, titulo, detalle, fecha, leidoDelCarnet, proximaDosis, ultima, onVerOriginal }: Props) {
  const t = TIPOS[tipo] ?? OTRO;

  return (
    <View style={estilos.fila}>
      {/* Columna izquierda: ícono + línea de tiempo */}
      <View style={estilos.columna}>
        <View style={[estilos.icono, { backgroundColor: t.fondo }]}>
          <MaterialCommunityIcons name={t.icono} size={22} color={t.tinta} />
        </View>
        {!ultima ? <View style={estilos.linea} /> : null}
      </View>

      {/* Tarjeta */}
      <View style={estilos.tarjeta} accessible accessibilityLabel={`${tipo}: ${titulo}, ${fecha}. ${detalle ?? ''}`}>
        <View style={estilos.cabecera}>
          <Text style={estilos.titulo} numberOfLines={2}>
            {titulo}
          </Text>
          <Text style={estilos.fecha}>{fecha}</Text>
        </View>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}

        {leidoDelCarnet || proximaDosis ? (
          <View style={estilos.chips}>
            {leidoDelCarnet ? <ChipEstado texto="Leído del carnet" tipo="ok" /> : null}
            {proximaDosis ? <ChipEstado texto={`Próxima dosis ${proximaDosis}`} tipo="aviso" /> : null}
          </View>
        ) : null}

        {onVerOriginal ? (
          <Pressable onPress={onVerOriginal} hitSlop={8} style={estilos.original} accessibilityRole="button">
            <MaterialCommunityIcons name="file-document-outline" size={16} color={color.marca} />
            <Text style={estilos.originalTexto}>Ver original</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 12 },
  columna: { alignItems: 'center' },
  icono: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  linea: { flex: 1, width: 2, backgroundColor: color.lineaTiempo, marginVertical: 4 },
  tarjeta: {
    flex: 1,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: espacio.m,
  },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio.s },
  titulo: { flex: 1, fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  fecha: { fontFamily: fuente.negrita, fontSize: 13, color: color.textoSuave },
  detalle: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 19, color: color.textoMedio, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  original: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: espacio.s, alignSelf: 'flex-start' },
  originalTexto: { fontFamily: fuente.negrita, fontSize: 14, color: color.marca },
});