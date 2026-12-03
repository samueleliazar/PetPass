import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { color, colorPlaceholder, espacio, fuente, radio } from '../tema';

type Props = TextInputProps & {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  accion?: ReactNode; // algo a la derecha dentro del campo (por ejemplo, el ojo de la contraseña)
};

// Etiqueta arriba + campo de alto 52 con borde que se pone verde al escribir (guía, sección 3)
export function Campo({ etiqueta, error, ayuda, accion, style, onFocus, onBlur, multiline, ...resto }: Props) {
  const [foco, setFoco] = useState(false);
  const colorBorde = error ? color.error : foco ? color.marca : color.bordeCampo;

  return (
    <View style={estilos.grupo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <View style={[estilos.caja, multiline && estilos.cajaMultilinea, { borderColor: colorBorde }]}>
        <TextInput
          {...resto}
          multiline={multiline}
          placeholderTextColor={colorPlaceholder}
          onFocus={(e) => {
            setFoco(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFoco(false);
            onBlur?.(e);
          }}
          style={[estilos.input, multiline && estilos.inputMultilinea, style]}
        />
        {accion}
      </View>
      {error ? (
        <Text style={estilos.error}>{error}</Text>
      ) : ayuda ? (
        <Text style={estilos.ayuda}>{ayuda}</Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { marginBottom: espacio.l },
  etiqueta: { fontFamily: fuente.negrita, fontSize: 14, color: color.texto, marginBottom: 6 },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1.5,
    borderRadius: radio.medio,
    backgroundColor: color.tarjeta,
    paddingHorizontal: espacio.l,
  },
  cajaMultilinea: { alignItems: 'flex-start', paddingVertical: espacio.m },
  input: { flex: 1, fontFamily: fuente.texto, fontSize: 16, color: color.texto, paddingVertical: 12 },
  inputMultilinea: { minHeight: 90, textAlignVertical: 'top', paddingVertical: 0 },
  error: { fontFamily: fuente.seminegrita, color: color.error, fontSize: 13, marginTop: espacio.xs },
  ayuda: { fontFamily: fuente.texto, color: color.textoSuave, fontSize: 13, marginTop: espacio.xs },
});