import { Pressable, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, fuente } from '../tema';

type Estado = 'vigente' | 'porVencer' | 'agregar';

type Props = {
  estado: Estado;
  nombre?: string;
  fecha?: string; // "03/2026" o "vence 15/12"
  giro?: number; // grados: alternar entre −8 y 6 para que parezcan sellos de verdad
  onPress?: () => void;
};

const ESTILOS: Record<Estado, { borde: string; fondo: string; texto: string }> = {
  vigente: { borde: color.marca, fondo: color.tarjeta, texto: color.marcaOscura },
  porVencer: { borde: color.alerta, fondo: color.alertaFondo, texto: color.alertaTexto },
  agregar: { borde: '#BDB6A6', fondo: 'transparent', texto: color.textoSuave },
};

// Vacuna como sello de pasaporte: círculo con borde punteado, un poco girado
export function SelloVacuna({ estado, nombre, fecha, giro = 0, onPress }: Props) {
  const e = ESTILOS[estado];

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={estado === 'agregar' ? 'Agregar vacuna' : `Vacuna ${nombre}, ${fecha}`}
      style={[
        estilos.sello,
        { borderColor: e.borde, backgroundColor: e.fondo, transform: [{ rotate: `${giro}deg` }] },
      ]}
    >
      {estado === 'agregar' ? (
        <>
          <MaterialCommunityIcons name="plus" size={22} color={e.texto} />
          <Text style={[estilos.fecha, { color: e.texto }]}>Agregar</Text>
        </>
      ) : (
        <>
          <Text style={[estilos.nombre, { color: e.texto }]} numberOfLines={2}>
            {nombre}
          </Text>
          <Text style={[estilos.fecha, { color: e.texto }]} numberOfLines={1}>
            {fecha}
          </Text>
          {estado === 'vigente' ? <MaterialCommunityIcons name="check" size={14} color={color.marca} /> : null}
        </>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  sello: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  nombre: { fontFamily: fuente.titulo, fontSize: 12, lineHeight: 14, maxWidth: 64, textAlign: 'center' },
  fecha: { fontFamily: fuente.seminegrita, fontSize: 11, textAlign: 'center' },
});