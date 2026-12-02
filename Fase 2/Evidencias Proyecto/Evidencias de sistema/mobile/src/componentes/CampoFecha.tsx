import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colores, espacio, radio } from '../tema';

// "2026-05-10" ⇄ Date, en hora local (sin problemas de zona horaria)
export function aFecha(texto: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function aTexto(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

// "2026-05-10" → "10-05-2026"
function paraMostrar(texto: string) {
  return texto ? texto.slice(0, 10).split('-').reverse().join('-') : '';
}

type Props = {
  etiqueta: string;
  valor: string; // "AAAA-MM-DD", o "" si todavía no hay fecha
  onCambiar: (valor: string) => void;
  minimo?: Date;
  maximo?: Date;
  error?: string;
  opcional?: boolean;
  textoVacio?: string;
  ruedas?: boolean;
};

// Campo de fecha igual en toda la app: muestra DD-MM-AAAA y al tocarlo abre el calendario
export function CampoFecha({
  etiqueta,
  valor,
  onCambiar,
  minimo,
  maximo,
  error,
  opcional,
  textoVacio = 'Elegir fecha',
  ruedas,
}: Props) {
  const [abierto, setAbierto] = useState(false);

  // Fecha con la que se abre el calendario: la elegida, o hoy (ajustada a los límites)
  let inicial = aFecha(valor) ?? new Date();
  if (maximo && inicial > maximo) inicial = maximo;
  if (minimo && inicial < minimo) inicial = minimo;

  // En iPhone la fecha se elige dentro de una ventana y se confirma con "Listo"
  const [temporal, setTemporal] = useState<Date>(inicial);

  function abrir() {
    setTemporal(inicial);
    setAbierto(true);
  }

  function alCambiarAndroid(evento: DateTimePickerEvent, fecha?: Date) {
    setAbierto(false);
    if (evento.type === 'set' && fecha) onCambiar(aTexto(fecha));
  }

  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta}>
        {etiqueta}
        {opcional ? ' (opcional)' : ''}
      </Text>

      <View style={estilos.fila}>
        <Pressable
          style={[estilos.campo, !!error && estilos.campoError]}
          onPress={abrir}
          accessibilityRole="button"
          accessibilityLabel={`${etiqueta}: ${valor ? paraMostrar(valor) : 'sin elegir'}`}
        >
          <Text style={[estilos.valor, !valor && estilos.vacio]}>{valor ? paraMostrar(valor) : textoVacio}</Text>
          <Text style={estilos.icono}>📅</Text>
        </Pressable>
        {opcional && valor ? (
          <Pressable onPress={() => onCambiar('')} hitSlop={8} style={estilos.quitar}>
            <Text style={estilos.quitarTexto}>Quitar</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={estilos.error}>{error}</Text> : null}

      {abierto && Platform.OS === 'android' && (
        <DateTimePicker
          value={inicial}
          mode="date"
          display={ruedas ? 'spinner' : 'calendar'}
          minimumDate={minimo}
          maximumDate={maximo}
          onChange={alCambiarAndroid}
        />
      )}

      {Platform.OS === 'ios' && (
        <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
          <View style={estilos.capa}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setAbierto(false)} />
            <View style={estilos.hoja}>
              <DateTimePicker
                value={temporal}
                mode="date"
                display={ruedas ? 'spinner' : 'inline'}
                locale="es-CL"
                themeVariant="light"
                minimumDate={minimo}
                maximumDate={maximo}
                onChange={(_, f) => f && setTemporal(f)}
              />
              <Pressable
                style={estilos.listo}
                onPress={() => {
                  onCambiar(aTexto(temporal));
                  setAbierto(false);
                }}
              >
                <Text style={estilos.listoTexto}>Listo</Text>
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
  fila: { flexDirection: 'row', alignItems: 'center' },
  campo: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: colores.borde, borderRadius: radio.m, padding: 14,
    backgroundColor: colores.superficie,
  },
  campoError: { borderColor: colores.peligro },
  valor: { fontSize: 16, color: colores.texto },
  vacio: { color: colores.textoTenue },
  icono: { fontSize: 18 },
  quitar: { marginLeft: espacio.m },
  quitarTexto: { color: colores.peligro, fontWeight: '600' },
  error: { color: colores.peligro, fontSize: 13, marginTop: 6 },
  capa: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: {
    backgroundColor: colores.superficie, borderTopLeftRadius: radio.l, borderTopRightRadius: radio.l,
    padding: espacio.l, paddingBottom: espacio.xxl,
  },
  listo: {
    backgroundColor: colores.primario, borderRadius: radio.m, padding: 14,
    alignItems: 'center', marginTop: espacio.s,
  },
  listoTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
});