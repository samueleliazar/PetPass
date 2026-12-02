import { useState } from 'react';
import { View, Text, Pressable, Modal, StyleSheet, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colores, espacio, radio } from '../tema';

type Props = {
  etiqueta: string;
  valor: string; // "HH:MM"
  onCambiar: (hora: string) => void;
  error?: string;
};

const dosDigitos = (n: number) => String(n).padStart(2, '0');

// Date -> "HH:MM"
export function aHora(fecha: Date) {
  return `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`;
}

// "HH:MM" -> Date de hoy con esa hora (el selector necesita un Date)
function horaADate(hora: string) {
  const [h, m] = hora.split(':').map(Number);
  const d = new Date();
  d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

export default function CampoHora({ etiqueta, valor, onCambiar, error }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [temporal, setTemporal] = useState(() => horaADate(valor));

  function abrir() {
    setTemporal(horaADate(valor));
    setAbierto(true);
  }

  // Android: el diálogo se cierra solo; guardamos solo si tocó "Aceptar"
  function alCambiarAndroid(evento: DateTimePickerEvent, elegida?: Date) {
    setAbierto(false);
    if (evento.type === 'set' && elegida) onCambiar(aHora(elegida));
  }

  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Pressable
        style={[estilos.caja, !!error && estilos.cajaError]}
        onPress={abrir}
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${valor}`}
      >
        <Text style={estilos.valor}>🕘 {valor}</Text>
      </Pressable>
      {error ? <Text style={estilos.error}>{error}</Text> : null}

      {Platform.OS === 'android' && abierto && (
        <DateTimePicker
          value={temporal}
          mode="time"
          is24Hour
          display="default"
          onChange={alCambiarAndroid}
        />
      )}

      {Platform.OS === 'ios' && (
        <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
          <View style={estilos.fondo}>
            <View style={estilos.hoja}>
              <Text style={estilos.tituloHoja}>{etiqueta}</Text>
              <DateTimePicker
                value={temporal}
                mode="time"
                display="spinner"
                locale="es-CL"
                themeVariant="light"
                onChange={(_evento, elegida) => elegida && setTemporal(elegida)}
              />
              <Pressable
                style={estilos.botonListo}
                onPress={() => {
                  onCambiar(aHora(temporal));
                  setAbierto(false);
                }}
              >
                <Text style={estilos.textoListo}>Listo</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { marginBottom: espacio.l },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.s },
  caja: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.m,
    padding: 14,
    backgroundColor: colores.superficie,
  },
  cajaError: { borderColor: colores.peligro },
  valor: { fontSize: 16, color: colores.texto },
  error: { color: colores.peligro, fontSize: 13, marginTop: espacio.xs },
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: {
    backgroundColor: colores.superficie,
    borderTopLeftRadius: radio.l,
    borderTopRightRadius: radio.l,
    padding: espacio.l,
    paddingBottom: espacio.xxl,
  },
  tituloHoja: { fontSize: 16, fontWeight: '700', color: colores.texto, textAlign: 'center' },
  botonListo: {
    backgroundColor: colores.primario,
    borderRadius: radio.m,
    padding: 14,
    alignItems: 'center',
    marginTop: espacio.m,
  },
  textoListo: { color: '#fff', fontSize: 16, fontWeight: '600' },
});