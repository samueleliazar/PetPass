import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { View, Text, FlatList, ScrollView, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Stack, router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi, subirArchivo } from '../../api';
import { elegirFoto } from '../../elegirFoto';
import { color, espacio, fuente, radio, texto as tipografia } from '../../tema';
import { BotonFlotante } from '../../componentes/BotonFlotante';
import { PrimerosPasos } from '../../componentes/PrimerosPasos';
import { Boton } from '../../componentes/Boton';
import { EncabezadoPasaporte } from '../../componentes/EncabezadoPasaporte';
import { PestanasSegmentadas } from '../../componentes/PestanasSegmentadas';
import { AlertaSalud } from '../../componentes/AlertaSalud';
import { SelloVacuna } from '../../componentes/SelloVacuna';
import { FilaHistorial } from '../../componentes/FilaHistorial';

type Ficha = {
  _id: string;
  nombre: string;
  especie: string;
  id_raza: { _id: string; nombre: string } | null;
  fecha_nacimiento: string;
  edad: { anios: number; meses: number } | null;
  peso_actual?: number | null;
  alergias: string[];
  condiciones_criticas: string[];
  estado_extraviado: boolean;
  foto_temporal?: string | null;
};

type Evento = {
  _id: string;
  tipo_registro: string;
  nombre: string;
  fecha_evento: string;
  descripcion?: string;
  dosis?: string;
  veterinario?: { nombre?: string; clinica?: string };
  origen: 'Manual' | 'OCR';
  fecha_proxima_dosis?: string | null;
  peso_kg?: number;
  id_documento?: string | null;
};

type EstadoMedalla =
  | { activa: false }
  | { activa: true; uuid_placa: string; fecha_vinculacion: string; url_emergencia: string };

type Pestana = 'resumen' | 'historial';
type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Los valores son los tipos del backend (HU09); el texto es lo que ve el tutor
const FILTROS = ['Todos', 'Vacuna', 'Tratamiento', 'Receta', 'Peso', 'Control'] as const;
type Filtro = (typeof FILTROS)[number];
const TEXTO_FILTRO: Record<Filtro, string> = {
  Todos: 'Todo',
  Vacuna: 'Vacunas',
  Tratamiento: 'Tratamientos',
  Receta: 'Recetas',
  Peso: 'Peso',
  Control: 'Controles',
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const GIROS_SELLOS = [-8, 6, -4, 5];

// Las fechas se leen del texto ISO (sin pasar por Date) para evitar problemas de zona horaria
const dd = (iso: string) => iso.slice(8, 10);
const mm = (iso: string) => iso.slice(5, 7);
const aaaa = (iso: string) => iso.slice(0, 4);
const fechaLarga = (iso: string) => `${dd(iso)}/${mm(iso)}/${aaaa(iso)}`; // "14/03/2022"
const fechaCorta = (iso: string) => `${Number(dd(iso))} ${MESES[Number(mm(iso)) - 1]}`; // "12 nov"
const diaMes = (iso: string) => `${dd(iso)}/${mm(iso)}`; // "15/12"
const mesAnio = (iso: string) => `${mm(iso)}/${aaaa(iso)}`; // "03/2026"
const tituloMes = (iso: string) => `${MESES_LARGOS[Number(mm(iso)) - 1]} ${aaaa(iso)}`; // "noviembre 2026"

function textoEdad(edad: Ficha['edad']) {
  if (!edad) return '';
  if (edad.anios === 0) return `${edad.meses} ${edad.meses === 1 ? 'mes' : 'meses'}`;
  return `${edad.anios} ${edad.anios === 1 ? 'año' : 'años'}`;
}
// Nombre corto para el sello: "Vacuna óctuple" → "Óctuple", "vacuna antirrábica" → "Antirrábica"
function nombreSello(nombre: string) {
  const corto = nombre.trim().replace(/^vacuna\s+(contra\s+)?(la\s+|el\s+)?/i, '') || nombre.trim();
  return corto.charAt(0).toUpperCase() + corto.slice(1);
}

// "Dosis 1 ml · Dra. Pérez · Clínica Ñuñoa · Todo normal"
function detalleEvento(e: Evento) {
  return [
    e.dosis ? `Dosis ${e.dosis}` : '',
    e.peso_kg != null ? `${String(e.peso_kg).replace('.', ',')} kg` : '',
    e.veterinario?.nombre ?? '',
    e.veterinario?.clinica ?? '',
    e.descripcion ?? '',
  ]
    .filter(Boolean)
    .join(' · ');
}

// Una fila con ícono en un cuadrado, título, detalle y flecha (medalla, escaneos, privacidad, próxima dosis)
function FilaOpcion(props: {
  icono: NombreIcono;
  titulo: string;
  detalle?: string;
  aviso?: boolean;
  ultima?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={!props.onPress}
      accessibilityRole={props.onPress ? 'button' : undefined}
      style={({ pressed }) => [estilos.filaOpcion, !props.ultima && estilos.filaOpcionBorde, pressed && { opacity: 0.7 }]}
    >
      <View style={[estilos.iconoOpcion, props.aviso && { backgroundColor: color.alertaSuave }]}>
        <MaterialCommunityIcons name={props.icono} size={22} color={props.aviso ? color.alerta : color.marca} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={estilos.tituloOpcion}>{props.titulo}</Text>
        {props.detalle ? <Text style={estilos.detalleOpcion}>{props.detalle}</Text> : null}
      </View>
      {props.onPress ? <MaterialCommunityIcons name="chevron-right" size={24} color={color.iconoSuave} /> : null}
    </Pressable>
  );
}

export default function FichaMascota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [eventos, setEventos] = useState<Evento[]>([]); // historial con el filtro elegido
  const [todos, setTodos] = useState<Evento[]>([]); // historial completo, para el resumen
  const [medalla, setMedalla] = useState<EstadoMedalla | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('Todos');
  const [pestana, setPestana] = useState<Pestana>('resumen');
  const [cargando, setCargando] = useState(true);
  const [cargandoEventos, setCargandoEventos] = useState(false);
  const [error, setError] = useState('');
  const [subiendoFoto, setSubiendoFoto] = useState(false);

  // Cada vez que la pantalla vuelve a verse (por ejemplo, después de registrar algo), recargamos
  const [recarga, setRecarga] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setRecarga((r) => r + 1);
    }, [])
  );

  async function manejarError(e: unknown) {
    if (e instanceof ErrorApi && e.status === 401) {
      await borrarToken();
      router.replace('/login');
      return;
    }
    setError(e instanceof Error ? e.message : 'Ocurrió un error');
  }

  // Ficha, historial completo (para el resumen) y estado de la medalla
  useEffect(() => {
    api<Ficha>(`/mascotas/${id}`)
      .then(setFicha)
      .catch(manejarError)
      .finally(() => setCargando(false));
    api<{ total: number; eventos: Evento[] }>(`/mascotas/${id}/eventos`)
      .then((r) => setTodos(r.eventos))
      .catch(() => {});
    api<EstadoMedalla>(`/mascotas/${id}/medalla`)
      .then(setMedalla)
      .catch(() => setMedalla(null));
  }, [id, recarga]);

  // Historial filtrado (HU09: usa el filtro del backend)
  useEffect(() => {
    setCargandoEventos(true);
    const consulta = filtro === 'Todos' ? '' : `?tipo=${filtro}`;
    api<{ total: number; eventos: Evento[] }>(`/mascotas/${id}/eventos${consulta}`)
      .then((r) => setEventos(r.eventos))
      .catch(manejarError)
      .finally(() => setCargandoEventos(false));
  }, [id, filtro, recarga]);

  if (cargando) {
    return <ActivityIndicator size="large" color={color.marca} style={{ marginTop: 40 }} />;
  }
  if (!ficha) {
    return <Text style={estilos.error}>{error || 'No se encontró la mascota'}</Text>;
  }

  // ---- Datos calculados para el resumen y los primeros pasos ----
  const hoy = new Date().toISOString().slice(0, 10);
  const en30dias = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const proxima = todos
    .filter((e) => e.fecha_proxima_dosis && e.fecha_proxima_dosis.slice(0, 10) >= hoy)
    .sort((a, b) => a.fecha_proxima_dosis!.localeCompare(b.fecha_proxima_dosis!))[0];
  const tieneVacuna = todos.some((e) => e.tipo_registro === 'Vacuna');
  const medallaActiva = medalla?.activa === true;
  const codigoMedalla = medalla?.activa ? medalla.uuid_placa.toUpperCase().slice(0, 13) : null;

  // Sellos: la aplicación más reciente de cada vacuna (mismo nombre), las 3 últimas
  const ultimaPorVacuna = new Map<string, Evento>();
  for (const e of todos) {
    if (e.tipo_registro !== 'Vacuna') continue;
    const clave = e.nombre.trim().toLowerCase();
    const previa = ultimaPorVacuna.get(clave);
    if (!previa || e.fecha_evento > previa.fecha_evento) ultimaPorVacuna.set(clave, e);
  }
  const sellos = [...ultimaPorVacuna.values()]
    .sort((a, b) => b.fecha_evento.localeCompare(a.fecha_evento))
    .slice(0, 3)
    .map((v) => {
      const prox = v.fecha_proxima_dosis?.slice(0, 10);
      const porVencer = !!prox && prox <= en30dias;
      return {
        id: v._id,
        nombre: nombreSello(v.nombre),
        estado: porVencer ? ('porVencer' as const) : ('vigente' as const),
        fecha: porVencer ? `${prox! < hoy ? 'venció' : 'vence'} ${diaMes(prox!)}` : mesAnio(v.fecha_evento),
      };
    });

  // Aviso de salud: alergias y condiciones críticas (HU08)
  const { alergias, condiciones_criticas: condiciones } = ficha;
  const alerta =
    alergias.length > 0
      ? {
          titulo: `Alergias: ${alergias.join(', ')}`,
          detalle: condiciones.length > 0 ? `Condiciones: ${condiciones.join(', ')}` : undefined,
        }
      : condiciones.length > 0
        ? { titulo: `Importante: ${condiciones.join(', ')}`, detalle: undefined }
        : null;

  const irA = (pathname: '/medalla' | '/escaneos' | '/privacidad' | '/extravio' | '/nuevo-evento') =>
    router.push({ pathname, params: { id: ficha._id } });

  function verVacunas() {
    setFiltro('Vacuna');
    setPestana('historial');
  }

  // HU05 / HU21: foto de perfil
  async function subirFoto(origen: 'camara' | 'galeria') {
    const uri = await elegirFoto(origen, { anchoMaximo: 800, cuadrada: true });
    if (!uri) return;
    setSubiendoFoto(true);
    try {
      const r = await subirArchivo<{ foto_temporal: string }>(`/mascotas/${id}/foto`, 'imagen', {
        uri,
        nombre: 'perfil.jpg',
        tipo: 'image/jpeg',
      });
      setFicha((f) => (f ? { ...f, foto_temporal: r.foto_temporal } : f));
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) return manejarError(e);
      Alert.alert('No se pudo subir la foto', e instanceof Error ? e.message : 'Intenta de nuevo');
    } finally {
      setSubiendoFoto(false);
    }
  }

  function cambiarFoto() {
    Alert.alert(`Foto de ${ficha!.nombre}`, undefined, [
      { text: 'Tomar foto', onPress: () => subirFoto('camara') },
      { text: 'Elegir de la galería', onPress: () => subirFoto('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  const pasos = [
    { texto: 'Agrega una foto', hecho: !!ficha.foto_temporal, onPress: cambiarFoto },
    { texto: 'Registra su última vacuna', hecho: tieneVacuna, onPress: () => irA('/nuevo-evento') },
    { texto: 'Vincula su medalla NFC/QR', hecho: medallaActiva, onPress: () => irA('/medalla') },
  ];

  // ---------- Parte de arriba (común a las dos pestañas) ----------
  const cabecera = (
    <View>
      {ficha.estado_extraviado && (
        <Pressable
          style={({ pressed }) => [estilos.bannerExtravio, pressed && { opacity: 0.9 }]}
          onPress={() => irA('/extravio')}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="map-marker-alert-outline" size={24} color={color.blanco} />
          <View style={{ flex: 1 }}>
            <Text style={estilos.bannerTexto}>{ficha.nombre} está reportada como extraviada</Text>
            <Text style={estilos.bannerSubtexto}>Toca para ver o editar el aviso</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={color.blanco} />
        </Pressable>
      )}

      <EncabezadoPasaporte
        nombre={ficha.nombre}
        especie={ficha.especie}
        raza={ficha.id_raza?.nombre}
        foto={ficha.foto_temporal}
        codigoMedalla={codigoMedalla}
        nacimiento={fechaLarga(ficha.fecha_nacimiento)}
        peso={ficha.peso_actual != null ? `${String(ficha.peso_actual).replace('.', ',')} kg` : '—'}
        edad={textoEdad(ficha.edad)}
        subiendoFoto={subiendoFoto}
        onFoto={cambiarFoto}
      />

      <View style={estilos.separado}>
        <PestanasSegmentadas
          opciones={[
            { valor: 'resumen', texto: 'Resumen' },
            { valor: 'historial', texto: 'Historial' },
          ]}
          activa={pestana}
          onCambiar={setPestana}
        />
      </View>

      {pestana === 'resumen' ? (
        <>
          {alerta ? (
            <View style={estilos.separado}>
              <AlertaSalud titulo={alerta.titulo} detalle={alerta.detalle} />
            </View>
          ) : null}

          <View style={estilos.separado}>
            <PrimerosPasos nombre={ficha.nombre} pasos={pasos} />
          </View>

          {/* Vacunas como sellos */}
          <View style={estilos.tituloFila}>
            <Text style={tipografia.seccion}>Vacunas</Text>
            {sellos.length > 0 ? (
              <Pressable onPress={verVacunas} hitSlop={10} accessibilityRole="button">
                <Text style={estilos.enlace}>Ver todas</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={estilos.sellos}>
            {sellos.map((s, i) => (
              <SelloVacuna
                key={s.id}
                estado={s.estado}
                nombre={s.nombre}
                fecha={s.fecha}
                giro={GIROS_SELLOS[i]}
                onPress={verVacunas}
              />
            ))}
            <SelloVacuna estado="agregar" giro={GIROS_SELLOS[sellos.length]} onPress={() => irA('/nuevo-evento')} />
          </View>

          {/* Próxima dosis, medalla y seguridad */}
          <View style={[estilos.tarjeta, estilos.separado]}>
            <FilaOpcion
              icono="calendar-clock"
              titulo="Próxima dosis"
              detalle={
                proxima
                  ? `${proxima.nombre} · ${fechaLarga(proxima.fecha_proxima_dosis!)}`
                  : 'Sin dosis pendientes'
              }
              aviso={!!proxima}
            />
            <FilaOpcion
              icono="nfc-variant"
              titulo={medallaActiva ? 'Medalla vinculada' : 'Vincular medalla'}
              detalle={medallaActiva ? 'Reemplazar o desvincular' : 'Para que puedan contactarte si se pierde'}
              onPress={() => irA('/medalla')}
            />
            <FilaOpcion
              icono="cellphone-nfc"
              titulo="Escaneos de la medalla"
              detalle="Cuándo, cómo y dónde la escanearon"
              onPress={() => irA('/escaneos')}
            />
            <FilaOpcion
              icono="shield-lock-outline"
              titulo="Privacidad de la ficha pública"
              detalle="Qué ve quien encuentra a tu mascota"
              ultima
              onPress={() => irA('/privacidad')}
            />
          </View>

          <Boton
            texto={ficha.estado_extraviado ? 'Ver aviso de extravío' : 'Reportar extravío'}
            variante={ficha.estado_extraviado ? 'alerta' : 'alertaContorno'}
            icono="map-marker-outline"
            onPress={() => irA('/extravio')}
            estilo={estilos.botonExtravio}
          />
        </>
      ) : (
        <>
          {/* Accesos del historial */}
          <View style={[estilos.accesos, estilos.separado]}>
            <Pressable
              style={({ pressed }) => [estilos.acceso, pressed && { opacity: 0.7 }]}
              onPress={() => router.push({ pathname: '/por-clinica', params: { id: ficha._id } })}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="hospital-building" size={18} color={color.marca} />
              <Text style={estilos.accesoTexto}>Por clínica</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [estilos.acceso, pressed && { opacity: 0.7 }]}
              onPress={() => router.push({ pathname: '/documentos', params: { id: ficha._id } })}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons name="file-document-multiple-outline" size={18} color={color.marca} />
              <Text style={estilos.accesoTexto}>Carnets</Text>
            </Pressable>
          </View>

          {/* HU09: filtros del historial */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={estilos.filtros}
            contentContainerStyle={{ gap: espacio.s }}
          >
            {FILTROS.map((f) => {
              const activo = filtro === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFiltro(f)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  style={[estilos.chip, activo && estilos.chipActivo]}
                >
                  <Text style={[estilos.chipTexto, activo && estilos.chipTextoActivo]}>{TEXTO_FILTRO[f]}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {cargandoEventos && <ActivityIndicator color={color.marca} style={{ marginBottom: espacio.m }} />}
          {error ? <Text style={estilos.error}>{error}</Text> : null}
        </>
      )}
    </View>
  );

  return (
    <View style={estilos.contenedor}>
      <Stack.Screen
        options={{
          title: 'PetScope',
          headerTitleAlign: 'center',
          headerTitleStyle: { fontFamily: fuente.titulo, fontSize: 17, color: color.marca },
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/editar-mascota', params: { id: ficha._id } })}
              hitSlop={10}
              style={estilos.botonEditar}
              accessibilityRole="button"
              accessibilityLabel={`Editar datos de ${ficha.nombre}`}
            >
              <MaterialCommunityIcons name="pencil-outline" size={22} color={color.texto} />
            </Pressable>
          ),
        }}
      />

      <FlatList
        data={pestana === 'historial' ? eventos : []}
        keyExtractor={(e) => e._id}
        contentContainerStyle={estilos.lista}
        ListHeaderComponent={cabecera}
        ListEmptyComponent={
          pestana === 'historial' && !cargandoEventos ? (
            <Text style={estilos.vacio}>
              No hay registros{filtro !== 'Todos' ? ` de ${TEXTO_FILTRO[filtro].toLowerCase()}` : ''}. Usa
              «Registrar» para agregar el primero.
            </Text>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          // Línea de tiempo agrupada por mes
          const mes = item.fecha_evento.slice(0, 7);
          const anterior = eventos[index - 1];
          const siguiente = eventos[index + 1];
          const nuevoMes = !anterior || anterior.fecha_evento.slice(0, 7) !== mes;
          const ultimaDelMes = !siguiente || siguiente.fecha_evento.slice(0, 7) !== mes;
          return (
            <View>
              {nuevoMes ? <Text style={[tipografia.seccion, estilos.tituloMes]}>{tituloMes(item.fecha_evento)}</Text> : null}
              <FilaHistorial
                tipo={item.tipo_registro}
                titulo={item.nombre}
                detalle={detalleEvento(item)}
                fecha={fechaCorta(item.fecha_evento)}
                leidoDelCarnet={item.origen === 'OCR'}
                proximaDosis={item.fecha_proxima_dosis ? fechaCorta(item.fecha_proxima_dosis) : undefined}
                ultima={ultimaDelMes}
                onVerOriginal={
                  item.id_documento
                    ? () =>
                        router.push({
                          pathname: '/documento',
                          params: { id: ficha._id, docId: item.id_documento! },
                        })
                    : undefined
                }
              />
            </View>
          );
        }}
      />

      <BotonFlotante
        opciones={[
          {
            icono: 'pencil-plus-outline',
            texto: 'Registro manual',
            descripcion: 'Vacuna, tratamiento, receta, control o peso',
            onPress: () => irA('/nuevo-evento'),
          },
          {
            icono: 'camera-outline',
            texto: 'Escanear carnet',
            descripcion: 'La app lee el carnet y tú revisas los datos',
            onPress: () => router.push({ pathname: '/escanear', params: { id: ficha._id } }),
          },
        ]}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: color.fondo },
  lista: { paddingHorizontal: espacio.xl, paddingTop: espacio.s, paddingBottom: 120 },
  separado: { marginTop: espacio.m },
  error: { fontFamily: fuente.seminegrita, color: color.error, textAlign: 'center', margin: espacio.l },
  botonEditar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  bannerExtravio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.alerta,
    borderRadius: radio.medio,
    padding: espacio.m,
    marginBottom: espacio.m,
  },
  bannerTexto: { fontFamily: fuente.titulo, fontSize: 15, color: color.blanco },
  bannerSubtexto: { fontFamily: fuente.texto, fontSize: 13, color: color.alertaSuave, marginTop: 2 },

  tituloFila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: espacio.l,
  },
  enlace: { fontFamily: fuente.titulo, fontSize: 14, color: color.marca },
  sellos: { flexDirection: 'row', gap: espacio.m, marginTop: espacio.m, flexWrap: 'wrap' },

  tarjeta: {
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.tarjeta,
    paddingHorizontal: 14,
    paddingVertical: espacio.xs,
  },
  filaOpcion: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.m },
  filaOpcionBorde: { borderBottomWidth: 1, borderBottomColor: color.separador },
  iconoOpcion: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: color.marcaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloOpcion: { fontFamily: fuente.titulo, fontSize: 15, color: color.texto },
  detalleOpcion: { fontFamily: fuente.texto, fontSize: 13, color: color.textoSuave, marginTop: 1 },

  botonExtravio: { marginTop: espacio.m, alignSelf: 'flex-start', height: 48 },

  accesos: { flexDirection: 'row', gap: espacio.s },
  acceso: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderWidth: 1.5,
    borderColor: color.marca,
    borderRadius: radio.pildora,
    backgroundColor: color.tarjeta,
  },
  accesoTexto: { fontFamily: fuente.negrita, fontSize: 14, color: color.marca },

  filtros: { marginTop: espacio.m, marginBottom: espacio.s },
  chip: {
    borderWidth: 1,
    borderColor: color.borde,
    backgroundColor: color.tarjeta,
    borderRadius: radio.pildora,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActivo: { backgroundColor: color.texto, borderColor: color.texto },
  chipTexto: { fontFamily: fuente.negrita, fontSize: 14, color: color.texto },
  chipTextoActivo: { fontFamily: fuente.titulo, color: color.blanco },

  tituloMes: { marginTop: espacio.s, marginBottom: espacio.s },
  vacio: {
    fontFamily: fuente.texto,
    textAlign: 'center',
    color: color.textoSuave,
    marginTop: espacio.l,
    paddingHorizontal: espacio.l,
  },
});