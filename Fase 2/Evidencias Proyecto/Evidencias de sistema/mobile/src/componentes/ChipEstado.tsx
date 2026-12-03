import { StyleSheet, Text, View } from 'react-native';
import { color, fuente, radio } from '../tema';

type Tipo = 'ok' | 'aviso' | 'extraviado' | 'neutro';

// Colores de cada estado (guía Pasaporte, sección 3)
const TIPOS: Record<Tipo, { fondo: string; texto: string }> = {
  ok: { fondo: color.marcaSuave, texto: color.marcaOscura }, // "Al día", "En casa"
  aviso: { fondo: color.alertaSuave, texto: color.alertaTexto }, // "Por vencer"
  extraviado: { fondo: color.alerta, texto: color.blanco },
  neutro: { fondo: color.neutroSuave, texto: color.neutroTexto }, // "Sin medalla"
};

export function ChipEstado({ texto, tipo = 'neutro' }: { texto: string; tipo?: Tipo }) {
  const t = TIPOS[tipo];
  return (
    <View style={[estilos.chip, { backgroundColor: t.fondo }]}>
      <Text style={[estilos.texto, { color: t.texto }, tipo === 'extraviado' && estilos.textoFuerte]}>
        {texto}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  chip: { alignSelf: 'flex-start', borderRadius: radio.pildora, paddingHorizontal: 10, paddingVertical: 3 },
  texto: { fontFamily: fuente.negrita, fontSize: 12 },
  textoFuerte: { fontFamily: fuente.titulo },
});