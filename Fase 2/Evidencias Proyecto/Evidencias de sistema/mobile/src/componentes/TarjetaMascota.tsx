import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, espacio, fuente } from '../tema';
import { ChipEstado } from './ChipEstado';

type Props = {
  nombre: string;
  especie: string;
  detalle: string; // "Perro · Mestizo · 4 años"
  foto?: string | null;
  extraviada: boolean;
  onPress: () => void;
};

// Ícono y colores de respaldo cuando la mascota no tiene foto
function estiloEspecie(especie: string) {
  const e = especie.toLowerCase();
  if (e.startsWith('perr')) return { icono: 'dog' as const, fondo: color.marcaMedia, tinta: color.marcaOscura };
  if (e.startsWith('gat')) return { icono: 'cat' as const, fondo: '#F3E3C8', tinta: '#7A5418' };
  return { icono: 'paw' as const, fondo: '#E3E8F0', tinta: '#33415C' };
}

export function TarjetaMascota({ nombre, especie, detalle, foto, extraviada, onPress }: Props) {
  const esp = estiloEspecie(especie);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${nombre}. ${detalle}${extraviada ? '. Extraviada' : ''}`}
      style={({ pressed }) => [
        estilos.tarjeta,
        extraviada && estilos.tarjetaExtraviada,
        pressed && estilos.presionada,
      ]}
    >
      <View style={[estilos.avatar, { backgroundColor: esp.fondo }]}>
        {foto ? (
          <Image source={{ uri: foto }} style={estilos.foto} />
        ) : (
          <MaterialCommunityIcons name={esp.icono} size={38} color={esp.tinta} />
        )}
      </View>

      <View style={estilos.info}>
        <Text style={estilos.nombre} numberOfLines={1}>
          {nombre}
        </Text>
        {detalle ? (
          <Text style={estilos.detalle} numberOfLines={1}>
            {detalle}
          </Text>
        ) : null}
        <View style={estilos.chips}>
          {extraviada ? (
            <ChipEstado texto="Extraviada" tipo="extraviado" />
          ) : (
            <ChipEstado texto="En casa" tipo="ok" />
          )}
        </View>
      </View>

      <MaterialCommunityIcons name="chevron-right" size={26} color={color.iconoSuave} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: color.tarjeta,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: color.borde,
    padding: 14,
    marginBottom: espacio.m,
  },
  // Extraviada: borde naranja de 2 px (el padding baja 1 para que la tarjeta no "salte")
  tarjetaExtraviada: { borderWidth: 2, borderColor: color.alerta, padding: 13 },
  presionada: { opacity: 0.85 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  foto: { width: 72, height: 72 },
  info: { flex: 1, gap: 4 },
  nombre: { fontFamily: fuente.titulo, fontSize: 20, color: color.texto },
  detalle: { fontFamily: fuente.texto, fontSize: 14, color: color.textoSuave },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
});