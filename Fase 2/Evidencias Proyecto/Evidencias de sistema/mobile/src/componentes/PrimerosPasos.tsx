import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, espacio, fuente, radio } from '../tema';

export type Paso = { texto: string; hecho: boolean; onPress: () => void };

// Guía para el tutor nuevo: muestra qué le falta a la ficha y desaparece cuando todo está listo.
export function PrimerosPasos({ nombre, pasos }: { nombre: string; pasos: Paso[] }) {
  const hechos = pasos.filter((p) => p.hecho).length;
  if (hechos === pasos.length) return null;

  const porcentaje = `${Math.round((hechos / pasos.length) * 100)}%` as `${number}%`;

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.cabecera}>
        <Text style={estilos.titulo}>Completa la ficha de {nombre}</Text>
        <Text style={estilos.contador}>
          {hechos}/{pasos.length}
        </Text>
      </View>
      <View
        style={estilos.barra}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${hechos} de ${pasos.length} pasos listos`}
      >
        <View style={[estilos.relleno, { width: porcentaje }]} />
      </View>

      {pasos.map((p, i) => (
        <Pressable
          key={p.texto}
          style={({ pressed }) => [
            estilos.paso,
            i < pasos.length - 1 && estilos.pasoBorde,
            pressed && !p.hecho && { opacity: 0.7 },
          ]}
          onPress={p.onPress}
          disabled={p.hecho}
          accessibilityRole="button"
          accessibilityState={{ disabled: p.hecho, checked: p.hecho }}
        >
          <View style={[estilos.check, p.hecho && estilos.checkHecho]}>
            {p.hecho ? <MaterialCommunityIcons name="check" size={16} color={color.blanco} /> : null}
          </View>
          <Text style={[estilos.pasoTexto, p.hecho && estilos.pasoHecho]}>{p.texto}</Text>
          {!p.hecho ? <MaterialCommunityIcons name="chevron-right" size={22} color={color.iconoSuave} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.tarjeta,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: espacio.xs,
  },
  cabecera: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: espacio.s },
  titulo: { flex: 1, fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  contador: { fontFamily: fuente.titulo, fontSize: 14, color: color.marca },
  barra: {
    height: 8,
    borderRadius: radio.pildora,
    backgroundColor: color.marcaSuave,
    marginTop: espacio.s,
    marginBottom: espacio.xs,
    overflow: 'hidden',
  },
  relleno: { height: 8, borderRadius: radio.pildora, backgroundColor: color.marca },
  paso: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: 48 },
  pasoBorde: { borderBottomWidth: 1, borderBottomColor: color.separador },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: color.marca,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkHecho: { backgroundColor: color.marca },
  pasoTexto: { flex: 1, fontFamily: fuente.seminegrita, fontSize: 15, color: color.texto },
  pasoHecho: { color: color.iconoSuave, textDecorationLine: 'line-through' },
});