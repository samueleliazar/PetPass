import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, fuente, radio } from '../tema';

// Aviso naranja de salud (alergias, condiciones críticas)
export function AlertaSalud({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <View
      style={estilos.caja}
      accessible
      accessibilityLabel={`Importante para su salud. ${titulo}. ${detalle ?? ''}`}
    >
      <MaterialCommunityIcons name="alert-outline" size={24} color={color.alertaTexto} />
      <View style={{ flex: 1 }}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.alertaSuave,
    borderRadius: radio.medio,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  titulo: { fontFamily: fuente.titulo, fontSize: 14, lineHeight: 19, color: color.alertaTexto },
  detalle: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 19, color: color.alertaTexto },
});