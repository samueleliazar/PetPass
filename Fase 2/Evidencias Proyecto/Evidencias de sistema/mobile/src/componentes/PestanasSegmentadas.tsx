import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, fuente, radio } from '../tema';

type Props<T extends string> = {
  opciones: { valor: T; texto: string }[];
  activa: T;
  onCambiar: (valor: T) => void;
};

// Pestañas en forma de píldora (Resumen / Historial, Próximos / Completados)
export function PestanasSegmentadas<T extends string>({ opciones, activa, onCambiar }: Props<T>) {
  return (
    <View style={estilos.contenedor} accessibilityRole="tablist">
      {opciones.map((o) => {
        const seleccionada = o.valor === activa;
        return (
          <Pressable
            key={o.valor}
            onPress={() => onCambiar(o.valor)}
            accessibilityRole="tab"
            accessibilityState={{ selected: seleccionada }}
            style={[estilos.opcion, seleccionada && estilos.opcionActiva]}
          >
            <Text style={[estilos.texto, seleccionada && estilos.textoActivo]}>{o.texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { flexDirection: 'row', backgroundColor: color.segmento, borderRadius: radio.pildora, padding: 4 },
  opcion: { flex: 1, height: 40, borderRadius: radio.pildora, alignItems: 'center', justifyContent: 'center' },
  opcionActiva: { backgroundColor: color.tarjeta },
  texto: { fontFamily: fuente.negrita, fontSize: 15, color: color.textoSuave },
  textoActivo: { fontFamily: fuente.titulo, color: color.texto },
});