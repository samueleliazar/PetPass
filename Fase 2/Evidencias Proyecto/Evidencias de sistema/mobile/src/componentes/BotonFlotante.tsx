import { useState, type ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, espacio, fuente, radio, sombraFlotante } from '../tema';

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type OpcionMenu = { icono: NombreIcono; texto: string; descripcion?: string; onPress: () => void };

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
        style={({ pressed }) => [
          estilos.boton,
          { bottom: insets.bottom + espacio.xl },
          pressed && { opacity: 0.9 },
        ]}
        onPress={() => setAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
      >
        <MaterialCommunityIcons name="plus" size={22} color={color.blanco} />
        <Text style={estilos.botonTexto}>{etiqueta}</Text>
      </Pressable>

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <View style={estilos.capa}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setAbierto(false)}
            accessibilityLabel="Cerrar menú"
          />
          <View style={[estilos.hoja, { paddingBottom: insets.bottom + espacio.l }]}>
            <View style={estilos.asa} />
            <Text style={estilos.titulo}>{titulo}</Text>

            {opciones.map((o, i) => (
              <Pressable
                key={o.texto}
                style={({ pressed }) => [
                  estilos.opcion,
                  i < opciones.length - 1 && estilos.opcionBorde,
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => elegir(o)}
                accessibilityRole="button"
              >
                <View style={estilos.icono}>
                  <MaterialCommunityIcons name={o.icono} size={24} color={color.marca} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.opcionTexto}>{o.texto}</Text>
                  {o.descripcion ? <Text style={estilos.opcionDesc}>{o.descripcion}</Text> : null}
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={color.iconoSuave} />
              </Pressable>
            ))}

            <Pressable style={estilos.cancelar} onPress={() => setAbierto(false)} accessibilityRole="button">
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
    right: espacio.xl,
    height: 56,
    paddingLeft: 18,
    paddingRight: 22,
    borderRadius: radio.pildora,
    backgroundColor: color.marca,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...sombraFlotante,
  },
  botonTexto: { fontFamily: fuente.titulo, fontSize: 16, color: color.blanco },

  capa: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(31,42,36,0.45)' },
  hoja: {
    backgroundColor: color.fondo,
    borderTopLeftRadius: radio.grande,
    borderTopRightRadius: radio.grande,
    paddingHorizontal: espacio.xl,
    paddingTop: espacio.s,
  },
  asa: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: color.bordeCampo,
    alignSelf: 'center',
    marginBottom: espacio.m,
  },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.texto, marginBottom: espacio.s },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: 14 },
  opcionBorde: { borderBottomWidth: 1, borderBottomColor: color.separador },
  icono: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: color.marcaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcionTexto: { fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  opcionDesc: { fontFamily: fuente.texto, fontSize: 13, color: color.textoSuave, marginTop: 2 },
  cancelar: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: espacio.s },
  cancelarTexto: { fontFamily: fuente.negrita, fontSize: 16, color: color.textoSuave },
});