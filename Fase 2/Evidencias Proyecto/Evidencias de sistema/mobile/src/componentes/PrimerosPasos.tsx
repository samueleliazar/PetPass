import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, espacio, radio, tarjeta } from '../tema';

export type Paso = { texto: string; hecho: boolean; onPress: () => void };

// Guía para el tutor nuevo: muestra qué le falta a la ficha y desaparece cuando todo está listo.
export function PrimerosPasos({ nombre, pasos }: { nombre: string; pasos: Paso[] }) {
  const hechos = pasos.filter((p) => p.hecho).length;
  if (hechos === pasos.length) return null;

  const porcentaje = `${Math.round((hechos / pasos.length) * 100)}%` as `${number}%`;

  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.titulo}>Completa la ficha de {nombre}</Text>
      <Text style={estilos.apoyo}>
        {hechos} de {pasos.length} pasos listos
      </Text>
      <View style={estilos.barra}>
        <View style={[estilos.relleno, { width: porcentaje }]} />
      </View>

      {pasos.map((p) => (
        <Pressable key={p.texto} style={estilos.paso} onPress={p.onPress} disabled={p.hecho}>
          <View style={[estilos.check, p.hecho && estilos.checkHecho]}>
            {p.hecho ? <Text style={estilos.marca}>✓</Text> : null}
          </View>
          <Text style={[estilos.pasoTexto, p.hecho && estilos.pasoHecho]}>{p.texto}</Text>
          {!p.hecho ? <Text style={estilos.flecha}>›</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { ...tarjeta, borderLeftWidth: 5, borderLeftColor: colores.primario },
  titulo: { fontSize: 17, fontWeight: '700', color: colores.texto },
  apoyo: { fontSize: 13, color: colores.textoSecundario, marginTop: 2 },
  barra: {
    height: 8, borderRadius: radio.total, backgroundColor: colores.primarioClaro,
    marginTop: espacio.s, marginBottom: espacio.s, overflow: 'hidden',
  },
  relleno: { height: 8, backgroundColor: colores.primario },
  paso: { flexDirection: 'row', alignItems: 'center', paddingVertical: espacio.s },
  check: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', marginRight: espacio.m,
  },
  checkHecho: { backgroundColor: colores.primario },
  marca: { color: '#fff', fontSize: 13, fontWeight: '700' },
  pasoTexto: { flex: 1, fontSize: 15, color: colores.texto },
  pasoHecho: { color: colores.textoTenue, textDecorationLine: 'line-through' },
  flecha: { fontSize: 22, color: colores.textoTenue },
});