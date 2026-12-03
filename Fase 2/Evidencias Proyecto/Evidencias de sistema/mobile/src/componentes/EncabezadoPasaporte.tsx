import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, fuente, radio } from '../tema';

type Props = {
  nombre: string;
  especie: string;
  raza?: string | null;
  foto?: string | null;
  codigoMedalla?: string | null; // null = sin medalla vinculada
  nacimiento: string; // "14/03/2022"
  peso: string; // "18,4 kg" o "—"
  edad: string; // "4 años"
  subiendoFoto?: boolean;
  onFoto?: () => void; // tocar la foto para cambiarla
};

function iconoEspecie(especie: string) {
  const e = especie.toLowerCase();
  if (e.startsWith('perr')) return 'dog' as const;
  if (e.startsWith('gat')) return 'cat' as const;
  return 'paw' as const;
}

// Primera página del pasaporte: bloque verde con foto, nombre, N° de medalla y datos básicos
export function EncabezadoPasaporte({
  nombre,
  especie,
  raza,
  foto,
  codigoMedalla,
  nacimiento,
  peso,
  edad,
  subiendoFoto,
  onFoto,
}: Props) {
  return (
    <View style={estilos.bloque}>
      {/* Adorno: círculo translúcido en la esquina */}
      <View style={estilos.adorno} pointerEvents="none" />

      <Text style={estilos.rotulo}>PASAPORTE SANITARIO · CHILE</Text>

      <View style={estilos.fila}>
        <Pressable
          onPress={onFoto}
          disabled={!onFoto || subiendoFoto}
          accessibilityRole="button"
          accessibilityLabel={`Foto de ${nombre}. Toca para cambiarla`}
          style={estilos.fotoCaja}
        >
          {subiendoFoto ? (
            <ActivityIndicator color={color.marcaOscura} />
          ) : foto ? (
            <Image source={{ uri: foto }} style={estilos.foto} />
          ) : (
            <MaterialCommunityIcons name={iconoEspecie(especie)} size={42} color={color.marcaOscura} />
          )}
          {onFoto && !subiendoFoto ? (
            <View style={estilos.camara}>
              <MaterialCommunityIcons name="camera-outline" size={14} color={color.marca} />
            </View>
          ) : null}
        </Pressable>

        <View style={{ flex: 1, gap: 3 }}>
          <Text style={estilos.nombre} numberOfLines={1} adjustsFontSizeToFit>
            {nombre}
          </Text>
          <Text style={estilos.subtitulo} numberOfLines={1}>
            {[especie, raza].filter(Boolean).join(' · ')}
          </Text>
          <View style={estilos.codigo}>
            <Text style={estilos.codigoTexto}>{codigoMedalla ? `N° ${codigoMedalla}` : 'Sin medalla'}</Text>
          </View>
        </View>
      </View>

      <View style={estilos.grilla}>
        <Dato titulo="NACIMIENTO" valor={nacimiento} />
        <Dato titulo="PESO" valor={peso} />
        <Dato titulo="EDAD" valor={edad || '—'} />
      </View>
    </View>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={estilos.datoTitulo}>{titulo}</Text>
      <Text style={estilos.datoValor} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { backgroundColor: color.marca, borderRadius: radio.grande, padding: 16, overflow: 'hidden' },
  adorno: {
    position: 'absolute',
    right: -28,
    bottom: -36,
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 18,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  rotulo: { fontFamily: fuente.titulo, fontSize: 11, letterSpacing: 1.6, color: color.marcaMedia },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  fotoCaja: {
    width: 80,
    height: 80,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: color.blanco,
    backgroundColor: color.marcaMedia,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foto: { width: 74, height: 74, borderRadius: 17 },
  camara: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: color.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nombre: { fontFamily: fuente.titulo, fontSize: 28, lineHeight: 32, color: color.blanco },
  subtitulo: { fontFamily: fuente.texto, fontSize: 14, color: color.marcaSuave },
  codigo: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  codigoTexto: { fontFamily: fuente.titulo, fontSize: 12, letterSpacing: 0.5, color: color.blanco },
  grilla: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderTopColor: 'rgba(255,255,255,0.35)',
  },
  datoTitulo: { fontFamily: fuente.negrita, fontSize: 11, color: color.marcaMedia },
  datoValor: { fontFamily: fuente.titulo, fontSize: 14, color: color.blanco },
});