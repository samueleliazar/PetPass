import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, fuente, radio } from '../tema';

type Variante = 'principal' | 'contorno' | 'alerta' | 'alertaContorno';

type Props = {
  texto: string;
  onPress: () => void;
  variante?: Variante;
  icono?: ComponentProps<typeof MaterialCommunityIcons>['name'];
  cargando?: boolean;
  desactivado?: boolean;
  estilo?: StyleProp<ViewStyle>;
};

// Colores de cada variante (guía Pasaporte, sección 3)
const VARIANTES: Record<Variante, { fondo: string; borde: string; texto: string }> = {
  principal: { fondo: color.marca, borde: color.marca, texto: color.blanco },
  contorno: { fondo: color.tarjeta, borde: color.marca, texto: color.marca },
  alerta: { fondo: color.alerta, borde: color.alerta, texto: color.blanco },
  alertaContorno: { fondo: color.tarjeta, borde: color.alerta, texto: color.alerta },
};

// Botón en forma de píldora, alto 54
export function Boton({ texto, onPress, variante = 'principal', icono, cargando, desactivado, estilo }: Props) {
  const v = VARIANTES[variante];
  const apagado = !!desactivado || !!cargando;

  return (
    <Pressable
      onPress={onPress}
      disabled={apagado}
      accessibilityRole="button"
      accessibilityState={{ disabled: apagado, busy: !!cargando }}
      style={({ pressed }) => [
        estilos.base,
        { backgroundColor: v.fondo, borderColor: v.borde },
        pressed && !apagado && estilos.presionado,
        apagado && estilos.apagado,
        estilo,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={v.texto} />
      ) : (
        <View style={estilos.fila}>
          {icono ? <MaterialCommunityIcons name={icono} size={20} color={v.texto} /> : null}
          <Text style={[estilos.texto, { color: v.texto }]}>{texto}</Text>
        </View>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    height: 54,
    borderRadius: radio.pildora,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  texto: { fontFamily: fuente.titulo, fontSize: 17 },
  presionado: { opacity: 0.85 },
  apagado: { opacity: 0.5 },
});