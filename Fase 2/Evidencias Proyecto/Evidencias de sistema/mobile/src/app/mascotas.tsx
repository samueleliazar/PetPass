import { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator, Image } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, borrarToken, ErrorApi } from '../api';
import { registrarPush, escucharToquesDeNotificacion } from '../push';
import { colores, espacio, radio, sombra, tarjeta } from '../tema';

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

// Ícono de respaldo cuando la mascota no tiene foto
function emojiEspecie(especie: string) {
  const e = especie.toLowerCase();
  if (e.startsWith('perr')) return '🐶';
  if (e.startsWith('gat')) return '🐱';
  return '🐾';
}

export default function Mascotas() {
  const [mascotas, setMascotas] = useState<Mascota[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  // Espacio que ocupa la barra de navegación de Android (o la barra de inicio del iPhone)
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
    <View style={estilos.contenedor}>
      <Stack.Screen
        options={{
          title: 'Mis mascotas',
          headerTitleAlign: 'center',
          headerBackVisible: false,
          headerLeft: () => (
            <Pressable
              onPress={() => router.push('/recordatorios')}
              hitSlop={10}
              accessibilityLabel="Recordatorios"
              style={estilos.botonEncabezado}
            >
              <Text style={estilos.campana}>🔔</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={() => router.push('/perfil')} hitSlop={10}>
              <Text style={estilos.perfil}>👤 Perfil</Text>
            </Pressable>
          ),
        }}
      />

      {cargando ? (
        <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={mascotas}
          keyExtractor={(m) => m._id}
          // Espacio al final para que el botón flotante no tape la última mascota
          contentContainerStyle={{ padding: espacio.l, paddingBottom: 100 + margenes.bottom, flexGrow: 1 }}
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
                <Text style={estilos.vacioIcono}>🐾</Text>
                <Text style={estilos.vacioTitulo}>Agrega tu primera mascota</Text>
                <Text style={estilos.vacioTexto}>
                  Guarda su historial clínico, recibe recordatorios de sus vacunas y vincula su medalla de
                  emergencia.
                </Text>
                <Pressable style={estilos.vacioBoton} onPress={() => router.push('/nueva-mascota')}>
                  <Text style={estilos.vacioBotonTexto}>＋ Agregar mascota</Text>
                </Pressable>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              style={estilos.tarjeta}
              onPress={() => router.push({ pathname: '/mascota/[id]', params: { id: item._id } })}
            >
              <View style={estilos.avatar}>
                {item.foto_temporal ? (
                  <Image source={{ uri: item.foto_temporal }} style={estilos.avatarFoto} />
                ) : (
                  <Text style={estilos.avatarEmoji}>{emojiEspecie(item.especie)}</Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text style={estilos.nombre} numberOfLines={1}>
                  {item.nombre}
                </Text>
                <Text style={estilos.detalle} numberOfLines={1}>
                  {item.especie}
                  {item.id_raza ? ` · ${item.id_raza.nombre}` : ''}
                </Text>
                <Text style={estilos.detalle}>
                  {textoEdad(item.edad)}
                  {item.peso_actual != null ? ` · ${item.peso_actual} kg` : ''}
                </Text>
                <View
                  style={[estilos.estado, item.estado_extraviado ? estilos.estadoPerdida : estilos.estadoCasa]}
                >
                  <Text
                    style={[
                      estilos.estadoTexto,
                      { color: item.estado_extraviado ? colores.peligro : colores.primarioOscuro },
                    ]}
                  >
                    {item.estado_extraviado ? 'Extraviada' : 'En casa'}
                  </Text>
                </View>
              </View>

              <Text style={estilos.chevron}>›</Text>
            </Pressable>
          )}
        />
      )}

      {/* Si no hay mascotas, el botón grande de la pantalla vacía reemplaza al flotante */}
      {!sinMascotas && !cargando && (
        <Pressable
          style={[estilos.botonFlotante, { bottom: 24 + margenes.bottom }]}
          onPress={() => router.push('/nueva-mascota')}
        >
          <Text style={estilos.botonFlotanteTexto}>＋ Agregar mascota</Text>
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colores.fondo },
  botonEncabezado: { paddingRight: espacio.m },
  campana: { fontSize: 22 },
  perfil: { color: colores.primario, fontSize: 16, fontWeight: '600' },

  tarjeta: { ...tarjeta, flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  avatar: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colores.primarioClaro,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarFoto: { width: 64, height: 64 },
  avatarEmoji: { fontSize: 32 },
  nombre: { fontSize: 19, fontWeight: '700', color: colores.texto },
  detalle: { color: colores.textoSecundario, marginTop: 2, fontSize: 14 },
  estado: {
    alignSelf: 'flex-start', borderRadius: radio.total, paddingHorizontal: 10, paddingVertical: 3,
    marginTop: espacio.s,
  },
  estadoCasa: { backgroundColor: colores.primarioClaro },
  estadoPerdida: { backgroundColor: colores.peligroClaro },
  estadoTexto: { fontSize: 12, fontWeight: '700' },
  chevron: { fontSize: 26, color: colores.textoTenue },

  vacioCaja: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio.xl },
  vacioIcono: { fontSize: 64, marginBottom: espacio.m },
  vacioTitulo: { fontSize: 22, fontWeight: '700', color: colores.texto, textAlign: 'center' },
  vacioTexto: {
    fontSize: 15, color: colores.textoSecundario, textAlign: 'center', marginTop: espacio.s,
    marginBottom: espacio.xl, lineHeight: 21,
  },
  vacioBoton: {
    backgroundColor: colores.primario, borderRadius: radio.total, paddingHorizontal: espacio.xl,
    paddingVertical: 14, ...sombra,
  },
  vacioBotonTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },

  error: { color: colores.peligro, textAlign: 'center', marginBottom: espacio.m },
  botonFlotante: {
    position: 'absolute',
    right: espacio.l,
    backgroundColor: colores.primario,
    borderRadius: radio.total,
    paddingHorizontal: espacio.xl,
    paddingVertical: 14,
    ...sombra,
    elevation: 6,
  },
  botonFlotanteTexto: { color: '#fff', fontSize: 17, fontWeight: '700' },
});