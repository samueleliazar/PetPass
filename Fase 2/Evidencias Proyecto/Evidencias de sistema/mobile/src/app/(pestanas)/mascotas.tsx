import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi } from '../../api';
import { registrarPush, escucharToquesDeNotificacion } from '../../push';
import { color, espacio, fuente, radio, sombraFlotante } from '../../tema';
import { Boton } from '../../componentes/Boton';
import { TarjetaMascota } from '../../componentes/TarjetaMascota';

type Mascota = {
  _id: string;
  nombre: string;
  especie: string;
  id_raza: { _id: string; nombre: string } | null;
  edad: { anios: number; meses: number } | null;
  peso_actual?: number | null;
  estado_extraviado: boolean;
  foto_temporal?: string | null; // llega cuando el backend incluye la foto en la lista
  medalla_activa?: boolean;
  vacunas?: { total: number; vencidas: number; por_vencer: number };
};

// Solo lo que esta pantalla necesita de cada recordatorio
type Recordatorio = {
  _id: string;
  titulo: string;
  fecha_programada: string;
  estado: string;
  id_mascota: { _id: string; nombre: string } | null;
};

const ABIERTOS = ['Pendiente', 'Pospuesto', 'Enviado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function textoEdad(edad: Mascota['edad']) {
  if (!edad) return '';
  if (edad.anios === 0) return `${edad.meses} ${edad.meses === 1 ? 'mes' : 'meses'}`;
  return `${edad.anios} ${edad.anios === 1 ? 'año' : 'años'}`;
}

// "Perro · Mestizo · 4 años"
function detalleMascota(m: Mascota) {
  return [m.especie, m.id_raza?.nombre, textoEdad(m.edad)].filter(Boolean).join(' · ');
}

// "Hoy 09:00", "Mañana 09:00" o "15 ene 09:00" (hora del teléfono)
function cuando(iso: string) {
  const d = new Date(iso);
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const hoy = new Date();
  const manana = new Date();
  manana.setDate(hoy.getDate() + 1);
  if (d.toDateString() === hoy.toDateString()) return `Hoy ${hora}`;
  if (d.toDateString() === manana.toDateString()) return `Mañana ${hora}`;
  return `${d.getDate()} ${MESES[d.getMonth()]} ${hora}`;
}

// Botón redondo del encabezado (campana, perfil), con punto naranja opcional
function BotonRedondo({
  icono,
  etiqueta,
  onPress,
  punto,
}: {
  icono: ComponentProps<typeof MaterialCommunityIcons>['name'];
  etiqueta: string;
  onPress: () => void;
  punto?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={punto ? `${etiqueta}, tienes pendientes` : etiqueta}
      style={({ pressed }) => [estilos.botonRedondo, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons name={icono} size={24} color={color.texto} />
      {punto ? <View style={estilos.punto} /> : null}
    </Pressable>
  );
}

export default function Mascotas() {
  const [mascotas, setMascotas] = useState<Mascota[]>([]);
  const [nombreTutor, setNombreTutor] = useState('');
  const [proximo, setProximo] = useState<Recordatorio | null>(null);
  const [pendientes, setPendientes] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');

  // Espacio de la barra de estado arriba y de la barra de Android (o de inicio del iPhone) abajo
  const margenes = useSafeAreaInsets();

  const cargar = useCallback(async () => {
    try {
      setError('');
      // El perfil y los recordatorios son extras: si fallan, la lista de mascotas igual se muestra
      const [datos, perfil, recordatorios] = await Promise.all([
        api<Mascota[]>('/mascotas'),
        api<{ nombre_completo: string }>('/auth/perfil').catch(() => null),
        api<Recordatorio[]>('/recordatorios').catch(() => [] as Recordatorio[]),
      ]);
      setMascotas(datos);
      setNombreTutor(perfil?.nombre_completo.trim().split(/\s+/)[0] ?? '');

      const abiertos = recordatorios.filter((r) => ABIERTOS.includes(r.estado));
      const futuros = abiertos
        .filter((r) => new Date(r.fecha_programada).getTime() >= Date.now())
        .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
      setProximo(futuros[0] ?? null);
      setPendientes(abiertos.length);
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

  const avisoProximo = proximo ? (
    <Pressable
      style={({ pressed }) => [estilos.aviso, pressed && { opacity: 0.85 }]}
      onPress={() => router.push('/recordatorios')}
      accessibilityRole="button"
      accessibilityLabel={`Próximo recordatorio: ${cuando(proximo.fecha_programada)}, ${proximo.titulo}`}
    >
      <MaterialCommunityIcons name="bell-ring-outline" size={22} color={color.alertaTexto} />
      <Text style={estilos.avisoTexto} numberOfLines={2}>
        <Text style={estilos.avisoFuerte}>{cuando(proximo.fecha_programada)}</Text>
        {` · ${proximo.titulo}${proximo.id_mascota ? ` de ${proximo.id_mascota.nombre}` : ''}`}
      </Text>
      <MaterialCommunityIcons name="chevron-right" size={22} color={color.alertaTexto} />
    </Pressable>
  ) : null;

  return (
    <View style={estilos.pantalla}>
      {/* El título sigue siendo "Mis mascotas" para el botón "volver" de iPhone */}
      <Stack.Screen options={{ title: 'Mis mascotas', headerShown: false }} />

      {/* Encabezado propio */}
      <View style={[estilos.encabezado, { paddingTop: margenes.top + espacio.m }]}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.saludo} numberOfLines={1}>
            {nombreTutor ? `Hola, ${nombreTutor}` : 'Hola de nuevo'}
          </Text>
          <Text style={estilos.titulo}>Tus mascotas</Text>
        </View>
        <BotonRedondo
          icono="bell-outline"
          etiqueta="Recordatorios"
          onPress={() => router.push('/recordatorios')}
          punto={pendientes > 0}
        />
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
          ListHeaderComponent={
            error || avisoProximo ? (
              <>
                {error ? <Text style={estilos.error}>{error}</Text> : null}
                {avisoProximo}
              </>
            ) : undefined
          }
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
              medallaActiva={item.medalla_activa}
              vacunas={item.vacunas}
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
  punto: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: color.alerta,
    borderWidth: 2,
    borderColor: color.blanco,
  },

  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.alertaSuave,
    borderRadius: radio.medio,
    paddingVertical: espacio.m,
    paddingHorizontal: 14,
    marginBottom: espacio.m,
  },
  avisoTexto: { flex: 1, fontFamily: fuente.texto, fontSize: 14, lineHeight: 19, color: color.alertaTexto },
  avisoFuerte: { fontFamily: fuente.titulo },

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