import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colores, espacio, radio, sombra } from '../tema';

export type OpcionMenu = { icono: string; texto: string; descripcion?: string; onPress: () => void };

type Props = { etiqueta?: string; titulo?: string; opciones: OpcionMenu[] };

// Botón flotante abajo a la derecha. Al tocarlo se abre un menú desde abajo con las opciones.
export function BotonFlotante({ etiqueta = 'Registrar', titulo = '¿Qué quieres registrar?', opciones }: Props) {
  const [abierto, setAbierto] = useState(false);
  const insets = useSafeAreaInsets();

  function elegir(o: OpcionMenu) {
    setAbierto(false);
    o.onPress();
  }

  return (
    <>
      <Pressable
        style={[estilos.boton, { bottom: insets.bottom + espacio.l }]}
        onPress={() => setAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
      >
        <Text style={estilos.botonTexto}>＋ {etiqueta}</Text>
      </Pressable>

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <View style={estilos.capa}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAbierto(false)} />
          <View style={[estilos.hoja, { paddingBottom: insets.bottom + espacio.l }]}>
            <View style={estilos.asa} />
            <Text style={estilos.titulo}>{titulo}</Text>
            {opciones.map((o) => (
              <Pressable key={o.texto} style={estilos.opcion} onPress={() => elegir(o)}>
                <Text style={estilos.icono}>{o.icono}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.opcionTexto}>{o.texto}</Text>
                  {o.descripcion ? <Text style={estilos.opcionDesc}>{o.descripcion}</Text> : null}
                </View>
              </Pressable>
            ))}
            <Pressable style={estilos.cancelar} onPress={() => setAbierto(false)}>
              <Text style={estilos.cancelarTexto}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const estilos = StyleSheet.create({
  boton: {
    position: 'absolute',
    right: espacio.l,
    backgroundColor: colores.primario,
    borderRadius: radio.total,
    paddingHorizontal: espacio.xl,
    paddingVertical: 14,
    ...sombra,
    elevation: 6,
  },
  botonTexto: { color: '#fff', fontSize: 17, fontWeight: '700' },
  capa: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: {
    backgroundColor: colores.superficie,
    borderTopLeftRadius: radio.l,
    borderTopRightRadius: radio.l,
    paddingHorizontal: espacio.l,
    paddingTop: espacio.s,
  },
  asa: {
    width: 40, height: 4, borderRadius: 2, backgroundColor: colores.borde,
    alignSelf: 'center', marginBottom: espacio.m,
  },
  titulo: { fontSize: 18, fontWeight: '700', color: colores.texto, marginBottom: espacio.s },
  opcion: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: espacio.m,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.borde,
  },
  icono: { fontSize: 24, width: 40 },
  opcionTexto: { fontSize: 16, fontWeight: '600', color: colores.texto },
  opcionDesc: { fontSize: 13, color: colores.textoSecundario, marginTop: 2 },
  cancelar: { paddingVertical: espacio.l, alignItems: 'center' },
  cancelarTexto: { fontSize: 16, color: colores.textoSecundario, fontWeight: '600' },
});