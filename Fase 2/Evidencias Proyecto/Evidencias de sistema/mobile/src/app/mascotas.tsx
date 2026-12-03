import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi } from '../api';
import { registrarPush, escucharToquesDeNotificacion } from '../push';
import { color, espacio, fuente, radio, sombraFlotante } from '../tema';
import { Boton } from '../componentes/Boton';
import { TarjetaMascota } from '../componentes/TarjetaMascota';

type Mascota = {
  _id: string;
  nombre: string;
  especie: string;
  id_raza: { _id: string; nombre: string } | null;
  edad: { anios: number; meses: number } | null;
  peso_actual?: number | null;
  estado_extraviado: boolean;
  foto_temporal?: string | null; // llega cuando el backend incluye la foto en la lista
};

function textoEdad(edad: Mascota['edad']) {
  if (!edad) return '';
  if (edad.anios === 0) return `${edad.meses} ${edad.meses === 1 ? 'mes' : 'meses'}`;
  return `${edad.anios} ${edad.anios === 1 ? 'año' : 'años'}`;
}

// "Perro · Mestizo · 4 años"
function detalleMascota(m: Mascota) {
  return [m.especie, m.id_raza?.nombre, textoEdad(m.edad)].filter(Boolean).join(' · ');
}

// Botón redondo del encabezado (campana, perfil)
function BotonRedondo({
  icono,
  etiqueta,
  onPress,
}: {
  icono: ComponentProps<typeof MaterialCommunityIcons>['name'];
  etiqueta: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [estilos.botonRedondo, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons name={icono} size={24} color={color.texto} />
    </Pressable>
  );
}

export default function Mascotas() {
  const [mascotas, setMascotas] = useState<Mascota[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  // Espacio de la barra de estado arriba y de la barra de Android (o de inicio del iPhone) abajo
  const margenes = useSafeAreaInsets();

  const cargar = useCallback(async () => {
    try {
      setError('');
      const datos = await api<Mascota[]>('/mascotas');
      setMascotas(datos);
    } catch (e) {
      // Token vencido o inválido → volver al login
      if (e instanceof ErrorApi && e.status === 401) {
        await borrarToken();
        router.replace('/login');
        return;
      }
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las mascotas');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  // HU16/HU25: registrar el teléfono para recibir avisos y abrir la pantalla correcta al tocar uno
  useEffect(() => {
    registrarPush();
    return escucharToquesDeNotificacion(); // al salir de la pantalla se deja de escuchar
  }, []);

  // Se ejecuta cada vez que la pantalla vuelve a quedar visible (por ejemplo, al volver de crear una mascota)
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const sinMascotas = !cargando && !error && mascotas.length === 0;

  return (
    <View style={estilos.pantalla}>
      {/* El título sigue siendo "Mis mascotas" para el botón "volver" de iPhone */}
      <Stack.Screen options={{ title: 'Mis mascotas', headerShown: false }} />

      {/* Encabezado propio */}
      <View style={[estilos.encabezado, { paddingTop: margenes.top + espacio.m }]}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.saludo}>Hola de nuevo</Text>
          <Text style={estilos.titulo}>Tus mascotas</Text>
        </View>
        <BotonRedondo icono="bell-outline" etiqueta="Recordatorios" onPress={() => router.push('/recordatorios')} />
        <BotonRedondo icono="account-outline" etiqueta="Mi perfil" onPress={() => router.push('/perfil')} />
      </View>

      {cargando ? (
        <ActivityIndicator size="large" color={color.marca} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={mascotas}
          keyExtractor={(m) => m._id}
          // Espacio al final para que el botón flotante no tape la última mascota
          contentContainerStyle={[estilos.lista, { paddingBottom: 110 + margenes.bottom }]}
          refreshing={refrescando}
          onRefresh={() => {
            setRefrescando(true);
            cargar();
          }}
          ListHeaderComponent={error ? <Text style={estilos.error}>{error}</Text> : undefined}
          ListEmptyComponent={
            sinMascotas ? (
              // Primera vez: se explica qué hacer y para qué sirve PetPass
              <View style={estilos.vacioCaja}>
                <View style={estilos.vacioIcono}>
                  <MaterialCommunityIcons name="paw" size={48} color={color.marca} />
                </View>
                <Text style={estilos.vacioTitulo}>Agrega tu primera mascota</Text>
                <Text style={estilos.vacioTexto}>
                  Guarda su historial clínico, recibe recordatorios de sus vacunas y vincula su medalla de
                  emergencia.
                </Text>
                <Boton texto="Agregar mascota" icono="plus" onPress={() => router.push('/nueva-mascota')} />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <TarjetaMascota
              nombre={item.nombre}
              especie={item.especie}
              detalle={detalleMascota(item)}
              foto={item.foto_temporal}
              extraviada={item.estado_extraviado}
              onPress={() => router.push({ pathname: '/mascota/[id]', params: { id: item._id } })}
            />
          )}
        />
      )}

      {/* Si no hay mascotas, el botón grande de la pantalla vacía reemplaza al flotante */}
      {!sinMascotas && !cargando && (
        <Pressable
          style={({ pressed }) => [
            estilos.botonFlotante,
            { bottom: espacio.xl + margenes.bottom },
            pressed && { opacity: 0.9 },
          ]}
          onPress={() => router.push('/nueva-mascota')}
          accessibilityRole="button"
          accessibilityLabel="Agregar mascota"
        >
          <MaterialCommunityIcons name="plus" size={22} color={color.blanco} />
          <Text style={estilos.botonFlotanteTexto}>Agregar mascota</Text>
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },

  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    paddingHorizontal: espacio.xl,
    paddingBottom: espacio.s,
  },
  saludo: { fontFamily: fuente.seminegrita, fontSize: 15, color: color.textoSuave },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.texto },
  botonRedondo: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },

  lista: { paddingHorizontal: espacio.xl, paddingTop: espacio.m, flexGrow: 1 },

  vacioCaja: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio.l },
  vacioIcono: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: color.marcaSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacio.l,
  },
  vacioTitulo: { fontFamily: fuente.titulo, fontSize: 22, color: color.texto, textAlign: 'center' },
  vacioTexto: {
    fontFamily: fuente.texto,
    fontSize: 15,
    lineHeight: 21,
    color: color.textoSuave,
    textAlign: 'center',
    marginTop: espacio.s,
    marginBottom: espacio.xl,
  },

  error: { fontFamily: fuente.seminegrita, color: color.error, textAlign: 'center', marginBottom: espacio.m },

  botonFlotante: {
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
  botonFlotanteTexto: { fontFamily: fuente.titulo, fontSize: 16, color: color.blanco },
});