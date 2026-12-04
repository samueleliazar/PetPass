import { useCallback, useState } from 'react';
import { View, Text, SectionList, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi } from '../../api';
import { color, espacio, fuente, radio, sombraFlotante, texto as tipografia } from '../../tema';
import { PestanasSegmentadas } from '../../componentes/PestanasSegmentadas';
import { ChipEstado } from '../../componentes/ChipEstado';

type Estado = 'Pendiente' | 'Enviado' | 'Realizado' | 'Pospuesto' | 'Cancelado';

type Recordatorio = {
  _id: string;
  id_mascota: { _id: string; nombre: string } | null;
  titulo: string;
  mensaje: string;
  fecha_evento: string;
  fecha_programada: string;
  estado: Estado;
  tipo_recordatorio: 'Vacuna' | 'Medicamento' | 'Tarea General';
};

type RespuestaRealizado = {
  recordatorio: Recordatorio;
  sugerencia_registro: {
    id_mascota: string;
    tipo_registro: string;
    nombre: string;
    fecha_evento: string;
  } | null;
};

type Vista = 'proximos' | 'completados';

const ABIERTOS: Estado[] = ['Pendiente', 'Pospuesto', 'Enviado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const DIA = 24 * 60 * 60 * 1000;

// Hoy en formato AAAA-MM-DD, hora local
function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// "Hoy 09:00", "Mañana 09:00" o "15 dic 09:00" (hora del teléfono)
function cuando(iso: string) {
  const d = new Date(iso);
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const ahora = new Date();
  const manana = new Date(Date.now() + DIA);
  if (d.toDateString() === ahora.toDateString()) return `hoy ${hora}`;
  if (d.toDateString() === manana.toDateString()) return `mañana ${hora}`;
  return `${d.getDate()} ${MESES[d.getMonth()]} ${hora}`;
}

// Título del grupo de un mes: "diciembre" (este año) o "enero 2027"
function tituloMes(iso: string, siempreConAnio = false) {
  const d = new Date(iso);
  const conAnio = siempreConAnio || d.getFullYear() !== new Date().getFullYear();
  return `${MESES_LARGOS[d.getMonth()]}${conAnio ? ` ${d.getFullYear()}` : ''}`;
}

// Agrupa una lista ya ordenada en secciones consecutivas con el mismo título
function agrupar(lista: Recordatorio[], titulo: (r: Recordatorio) => string) {
  const grupos: { titulo: string; data: Recordatorio[] }[] = [];
  for (const r of lista) {
    const t = titulo(r);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === t) ultimo.data.push(r);
    else grupos.push({ titulo: t, data: [r] });
  }
  return grupos;
}

export default function Recordatorios() {
  const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);
  const [vista, setVista] = useState<Vista>('proximos');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const insets = useSafeAreaInsets();

  async function manejarError(e: unknown) {
    if (e instanceof ErrorApi && e.status === 401) {
      await borrarToken();
      router.replace('/login');
      return;
    }
    const mensaje = e instanceof Error ? e.message : 'Ocurrió un error';
    setError(mensaje);
    Alert.alert('Error', mensaje);
  }

  const cargar = useCallback(async () => {
    try {
      setError('');
      const datos = await api<Recordatorio[]>('/recordatorios');
      setRecordatorios(datos);
    } catch (e) {
      await manejarError(e);
    } finally {
      setCargando(false);
    }
  }, []);

  // Recarga cada vez que se vuelve a esta pantalla (por ejemplo, después de crear uno)
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  // ---------- Acciones (HU17) ----------

  async function marcarRealizado(r: Recordatorio) {
    try {
      const respuesta = await api<RespuestaRealizado>(`/recordatorios/${r._id}/realizado`, {
        metodo: 'PATCH',
      });
      await cargar();

      // HU17: al marcar Realizado, se ofrece registrar la dosis aplicada en el historial
      const s = respuesta.sugerencia_registro;
      if (s) {
        Alert.alert(
          '¿Registrar la dosis aplicada?',
          `Se agregará "${s.nombre}" al historial con fecha de hoy.`,
          [
            { text: 'No', style: 'cancel' },
            {
              text: 'Sí, registrar',
              onPress: async () => {
                try {
                  await api(`/mascotas/${s.id_mascota}/eventos`, {
                    metodo: 'POST',
                    cuerpo: { tipo_registro: s.tipo_registro, nombre: s.nombre, fecha_evento: hoy() },
                  });
                  Alert.alert('Listo', 'La dosis quedó registrada en el historial.');
                } catch (e) {
                  await manejarError(e);
                }
              },
            },
          ]
        );
      }
    } catch (e) {
      await manejarError(e);
    }
  }

  function posponer(r: Recordatorio) {
    const enDias = async (dias: number) => {
      try {
        const nueva = new Date(Date.now() + dias * DIA);
        await api(`/recordatorios/${r._id}/posponer`, {
          metodo: 'PATCH',
          cuerpo: { nueva_fecha: nueva.toISOString() },
        });
        await cargar();
      } catch (e) {
        await manejarError(e);
      }
    };

    // HU17: posponer pide una nueva fecha
    Alert.alert('Posponer recordatorio', '¿Cuándo quieres que te avisemos de nuevo?', [
      { text: 'Volver', style: 'cancel' },
      { text: 'Mañana', onPress: () => enDias(1) },
      { text: 'En una semana', onPress: () => enDias(7) },
    ]);
  }

  function cancelar(r: Recordatorio) {
    Alert.alert('Cancelar recordatorio', `¿Seguro que quieres cancelar "${r.titulo}"?`, [
      { text: 'No', style: 'cancel' },
      {
        text: 'Sí, cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/recordatorios/${r._id}/cancelar`, { metodo: 'PATCH' });
            await cargar();
          } catch (e) {
            await manejarError(e);
          }
        },
      },
    ]);
  }

  // Al tocar la tarjeta de un recordatorio abierto: las demás acciones
  function opciones(r: Recordatorio) {
    Alert.alert(r.titulo, r.mensaje || undefined, [
      { text: 'Posponer', onPress: () => posponer(r) },
      { text: 'Cancelar recordatorio', style: 'destructive', onPress: () => cancelar(r) },
      { text: 'Volver', style: 'cancel' },
    ]);
  }

  // ---------- Separar en Próximos y Completados ----------

  const ahora = Date.now();
  const proximos = recordatorios
    .filter((r) => ABIERTOS.includes(r.estado))
    .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
  const completados = recordatorios
    .filter((r) => !ABIERTOS.includes(r.estado))
    .sort((a, b) => b.fecha_programada.localeCompare(a.fecha_programada));

  // El más urgente: el primero de la lista, si es dentro de las próximas 48 horas (o ya pasó)
  const urgenteId =
    proximos[0] && new Date(proximos[0].fecha_programada).getTime() <= ahora + 2 * DIA ? proximos[0]._id : null;

  const secciones =
    vista === 'proximos'
      ? agrupar(proximos, (r) =>
          new Date(r.fecha_programada).getTime() <= ahora + 7 * DIA ? 'esta semana' : tituloMes(r.fecha_programada)
        )
      : agrupar(completados, (r) => tituloMes(r.fecha_programada, true));

  const subtitulo =
    proximos.length === 0
      ? 'Todo al día'
      : `${proximos.length} ${proximos.length === 1 ? 'pendiente' : 'pendientes'}`;

  return (
    <View style={estilos.pantalla}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Encabezado propio */}
      <View style={[estilos.encabezado, { paddingTop: insets.top + espacio.m }]}>
        <Text style={estilos.titulo}>Recordatorios</Text>
        <Text style={estilos.subtitulo}>{subtitulo}</Text>
        <View style={{ marginTop: espacio.m }}>
          <PestanasSegmentadas
            opciones={[
              { valor: 'proximos', texto: 'Próximos' },
              { valor: 'completados', texto: 'Completados' },
            ]}
            activa={vista}
            onCambiar={setVista}
          />
        </View>
      </View>

      {cargando ? (
        <ActivityIndicator size="large" color={color.marca} style={{ marginTop: 40 }} />
      ) : (
        <SectionList
          sections={secciones}
          keyExtractor={(r) => r._id}
          contentContainerStyle={estilos.lista}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={error ? <Text style={estilos.error}>{error}</Text> : undefined}
          ListEmptyComponent={
            <View style={estilos.vacio}>
              <View style={estilos.vacioIcono}>
                <MaterialCommunityIcons name="bell-outline" size={40} color={color.marca} />
              </View>
              <Text style={estilos.vacioTitulo}>
                {vista === 'proximos' ? 'No tienes recordatorios pendientes' : 'Aún no completas recordatorios'}
              </Text>
              {vista === 'proximos' ? (
                <Text style={estilos.vacioTexto}>
                  Se crean solos al registrar una vacuna o un remedio con próxima dosis, o puedes crear uno con
                  «Nuevo».
                </Text>
              ) : null}
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text style={[tipografia.seccion, estilos.seccion]}>{section.titulo}</Text>
          )}
          renderItem={({ item }) => {
            const abierto = ABIERTOS.includes(item.estado);
            const urgente = item._id === urgenteId;
            const atrasado = abierto && new Date(item.fecha_programada).getTime() < ahora;
            const fecha = new Date(item.fecha_programada);
            const detalle = [item.id_mascota?.nombre, cuando(item.fecha_programada)].filter(Boolean).join(' · ');

            return (
              <Pressable
                onPress={abierto ? () => opciones(item) : undefined}
                disabled={!abierto}
                accessibilityRole={abierto ? 'button' : undefined}
                accessibilityHint={abierto ? 'Muestra las opciones para posponer o cancelar' : undefined}
                style={({ pressed }) => [
                  estilos.tarjeta,
                  urgente && estilos.tarjetaUrgente,
                  !abierto && estilos.tarjetaCerrada,
                  pressed && { opacity: 0.85 },
                ]}
              >
                {/* Bloque de fecha */}
                <View style={[estilos.fecha, urgente && estilos.fechaUrgente]}>
                  <Text style={[estilos.fechaMes, urgente && estilos.fechaTextoUrgente]}>
                    {MESES[fecha.getMonth()].toUpperCase()}
                  </Text>
                  <Text style={[estilos.fechaDia, urgente && estilos.fechaTextoUrgente]}>{fecha.getDate()}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={estilos.tituloTarjeta} numberOfLines={2}>
                    {item.titulo}
                  </Text>
                  <Text style={estilos.detalle} numberOfLines={1}>
                    {detalle}
                  </Text>
                  {item.mensaje && item.mensaje !== item.titulo ? (
                    <Text style={estilos.mensaje} numberOfLines={1}>
                      {item.mensaje}
                    </Text>
                  ) : null}
                  {atrasado || item.estado === 'Enviado' || item.estado === 'Pospuesto' || item.estado === 'Cancelado' ? (
                    <View style={estilos.chips}>
                      {atrasado ? <ChipEstado texto="Atrasado" tipo="aviso" /> : null}
                      {item.estado === 'Enviado' ? <ChipEstado texto="Avisado" tipo="neutro" /> : null}
                      {item.estado === 'Pospuesto' ? <ChipEstado texto="Pospuesto" tipo="neutro" /> : null}
                      {item.estado === 'Cancelado' ? <ChipEstado texto="Cancelado" tipo="neutro" /> : null}
                    </View>
                  ) : null}
                </View>

                {/* Botón circular: marcar como hecho (o el estado final si ya está cerrado) */}
                {abierto ? (
                  <Pressable
                    onPress={() => marcarRealizado(item)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Marcar "${item.titulo}" como hecho`}
                    style={({ pressed }) => [
                      estilos.check,
                      urgente && estilos.checkUrgente,
                      pressed && { backgroundColor: urgente ? color.alertaSuave : color.marcaSuave },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="check"
                      size={22}
                      color={urgente ? color.alerta : color.iconoSuave}
                    />
                  </Pressable>
                ) : (
                  <View style={[estilos.check, item.estado === 'Realizado' && estilos.checkHecho]}>
                    <MaterialCommunityIcons
                      name={item.estado === 'Realizado' ? 'check' : 'close'}
                      size={22}
                      color={item.estado === 'Realizado' ? color.blanco : color.iconoSuave}
                    />
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      )}

      {/* Botón flotante: nuevo recordatorio */}
      <Pressable
        style={({ pressed }) => [estilos.botonFlotante, pressed && { opacity: 0.9 }]}
        onPress={() => router.push('/nuevo-recordatorio')}
        accessibilityRole="button"
        accessibilityLabel="Nuevo recordatorio"
      >
        <MaterialCommunityIcons name="plus" size={22} color={color.blanco} />
        <Text style={estilos.botonFlotanteTexto}>Nuevo</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },

  encabezado: { paddingHorizontal: espacio.xl, paddingBottom: espacio.xs },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.texto },
  subtitulo: { fontFamily: fuente.seminegrita, fontSize: 15, color: color.textoSuave },

  lista: { paddingHorizontal: espacio.xl, paddingBottom: 100, flexGrow: 1 },
  seccion: { marginTop: espacio.l, marginBottom: espacio.s },
  error: { fontFamily: fuente.seminegrita, color: color.error, textAlign: 'center', marginTop: espacio.m },

  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.tarjeta,
    padding: 14,
    marginBottom: 10,
  },
  // Urgente: borde naranja de 2 px (el padding baja 1 para que la tarjeta no "salte")
  tarjetaUrgente: { borderWidth: 2, borderColor: color.alerta, padding: 13 },
  tarjetaCerrada: { opacity: 0.7 },

  fecha: {
    width: 52,
    alignItems: 'center',
    backgroundColor: color.neutroSuave,
    borderRadius: 12,
    paddingVertical: 6,
  },
  fechaUrgente: { backgroundColor: color.alertaSuave },
  fechaMes: { fontFamily: fuente.titulo, fontSize: 11, color: color.textoMedio },
  fechaDia: { fontFamily: fuente.titulo, fontSize: 22, lineHeight: 24, color: color.textoMedio },
  fechaTextoUrgente: { color: color.alertaTexto },

  tituloTarjeta: { fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  detalle: { fontFamily: fuente.texto, fontSize: 14, color: color.textoMedio, marginTop: 1 },
  mensaje: { fontFamily: fuente.texto, fontSize: 13, color: color.textoSuave, marginTop: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },

  check: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#CFC8B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkUrgente: { borderColor: color.alerta },
  checkHecho: { backgroundColor: color.marca, borderColor: color.marca },

  vacio: { alignItems: 'center', paddingTop: 48, paddingHorizontal: espacio.l },
  vacioIcono: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: color.marcaSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacio.l,
  },
  vacioTitulo: { fontFamily: fuente.titulo, fontSize: 18, color: color.texto, textAlign: 'center' },
  vacioTexto: {
    fontFamily: fuente.texto,
    fontSize: 15,
    lineHeight: 21,
    color: color.textoSuave,
    textAlign: 'center',
    marginTop: espacio.s,
  },

  botonFlotante: {
    position: 'absolute',
    right: espacio.xl,
    bottom: espacio.xl,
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