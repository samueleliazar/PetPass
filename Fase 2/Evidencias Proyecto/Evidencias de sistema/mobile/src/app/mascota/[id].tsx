import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { Stack, router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { api, borrarToken, ErrorApi, subirArchivo } from '../../api';
import { elegirFoto } from '../../elegirFoto';
import { colores, espacio, radio, tarjeta } from '../../tema';
import { BotonFlotante } from '../../componentes/BotonFlotante';
import { PrimerosPasos } from '../../componentes/PrimerosPasos';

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

type Pestana = 'salud' | 'seguridad';

const FILTROS = ['Todos', 'Vacuna', 'Tratamiento', 'Receta', 'Peso', 'Control'] as const;
type Filtro = (typeof FILTROS)[number];

const COLOR_TIPO: Record<string, string> = {
  Vacuna: '#1565c0',
  Tratamiento: '#6a1b9a',
  Receta: '#ef6c00',
  Peso: '#2e7d32',
  Control: '#00838f',
};

// "2026-09-20T00:00:00.000Z" → "20-09-2026" (sin problemas de zona horaria)
function fecha(iso?: string | null) {
  if (!iso) return '';
  return iso.slice(0, 10).split('-').reverse().join('-');
}

function textoEdad(edad: Ficha['edad']) {
  if (!edad) return '';
  if (edad.anios === 0) return `${edad.meses} ${edad.meses === 1 ? 'mes' : 'meses'}`;
  return `${edad.anios} ${edad.anios === 1 ? 'año' : 'años'}`;
}

// Una fila del resumen: ícono, título chico y valor
function FilaResumen(props: { icono: string; titulo: string; valor: string; destacado?: boolean }) {
  return (
    <View style={estilos.filaResumen}>
      <Text style={estilos.iconoFila}>{props.icono}</Text>
      <View style={{ flex: 1 }}>
        <Text style={estilos.tituloResumen}>{props.titulo}</Text>
        <Text style={[estilos.valorResumen, props.destacado && { color: colores.aviso }]}>{props.valor}</Text>
      </View>
    </View>
  );
}

// Una fila de la pestaña "Medalla y seguridad": lleva a otra pantalla
function FilaAccion(props: {
  icono: string;
  texto: string;
  detalle?: string;
  peligro?: boolean;
  ultima?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[estilos.filaAccion, props.ultima && { borderBottomWidth: 0 }]} onPress={props.onPress}>
      <Text style={estilos.iconoFila}>{props.icono}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[estilos.textoAccion, props.peligro && { color: colores.peligro }]}>{props.texto}</Text>
        {props.detalle ? <Text style={estilos.detalleAccion}>{props.detalle}</Text> : null}
      </View>
      <Text style={estilos.chevron}>›</Text>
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
  const [pestana, setPestana] = useState<Pestana>('salud');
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
    return <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 40 }} />;
  }
  if (!ficha) {
    return <Text style={estilos.error}>{error || 'No se encontró la mascota'}</Text>;
  }

  // ---- Datos calculados para el resumen y los primeros pasos ----
  const tieneAlertas = ficha.alergias.length > 0 || ficha.condiciones_criticas.length > 0;
  const hoy = new Date().toISOString().slice(0, 10);
  const proxima = todos
    .filter((e) => e.fecha_proxima_dosis && e.fecha_proxima_dosis.slice(0, 10) >= hoy)
    .sort((a, b) => a.fecha_proxima_dosis!.localeCompare(b.fecha_proxima_dosis!))[0];
  const tieneVacuna = todos.some((e) => e.tipo_registro === 'Vacuna');
  const medallaActiva = medalla?.activa === true;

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
      { text: '📷 Tomar foto', onPress: () => subirFoto('camara') },
      { text: '🖼️ Elegir de la galería', onPress: () => subirFoto('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  const pasos = [
    { texto: 'Agrega una foto', hecho: !!ficha.foto_temporal, onPress: cambiarFoto },
    {
      texto: 'Registra su última vacuna',
      hecho: tieneVacuna,
      onPress: () => router.push({ pathname: '/nuevo-evento', params: { id: ficha._id } }),
    },
    {
      texto: 'Vincula su medalla NFC/QR',
      hecho: medallaActiva,
      onPress: () => router.push({ pathname: '/medalla', params: { id: ficha._id } }),
    },
  ];

  const cabecera = (
    <View>
      {ficha.estado_extraviado && (
        <Pressable
          style={estilos.bannerExtravio}
          onPress={() => router.push({ pathname: '/extravio', params: { id: ficha._id } })}
        >
          <Text style={estilos.bannerTexto}>🚨 Reportada como extraviada</Text>
          <Text style={estilos.bannerSubtexto}>Toca para ver o editar el aviso</Text>
        </Pressable>
      )}

      {/* Cabecera: foto, datos y estado */}
      <View style={[estilos.tarjeta, estilos.cabecera]}>
        <Pressable onPress={cambiarFoto} disabled={subiendoFoto} style={estilos.fotoCaja}>
          {subiendoFoto ? (
            <ActivityIndicator color={colores.primario} />
          ) : ficha.foto_temporal ? (
            <Image source={{ uri: ficha.foto_temporal }} style={estilos.foto} />
          ) : (
            <Text style={{ fontSize: 40 }}>🐾</Text>
          )}
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={estilos.nombre}>{ficha.nombre}</Text>
          <Text style={estilos.detalle}>
            {ficha.especie}
            {ficha.id_raza ? ` · ${ficha.id_raza.nombre}` : ''}
          </Text>
          <Text style={estilos.detalle}>
            {textoEdad(ficha.edad)}
            {ficha.peso_actual != null ? ` · ${ficha.peso_actual} kg` : ''}
          </Text>
          <View style={[estilos.estado, ficha.estado_extraviado ? estilos.estadoPerdida : estilos.estadoCasa]}>
            <Text
              style={[
                estilos.estadoTexto,
                { color: ficha.estado_extraviado ? colores.peligro : colores.primarioOscuro },
              ]}
            >
              {ficha.estado_extraviado ? 'Extraviada' : 'En casa'}
            </Text>
          </View>
        </View>
      </View>

      <PrimerosPasos nombre={ficha.nombre} pasos={pasos} />

      {/* HU08: condiciones críticas y alergias, destacadas */}
      {tieneAlertas && (
        <View style={estilos.tarjetaAlerta}>
          {ficha.condiciones_criticas.length > 0 && (
            <>
              <Text style={estilos.tituloAlerta}>⚠️ Condiciones críticas</Text>
              {ficha.condiciones_criticas.map((c) => (
                <Text key={c} style={estilos.itemAlerta}>• {c}</Text>
              ))}
            </>
          )}
          {ficha.alergias.length > 0 && (
            <>
              <Text style={[estilos.tituloAlerta, { marginTop: espacio.s }]}>Alergias</Text>
              {ficha.alergias.map((a) => (
                <Text key={a} style={estilos.itemAlerta}>• {a}</Text>
              ))}
            </>
          )}
        </View>
      )}

      {/* Resumen */}
      <View style={estilos.tarjeta}>
        <FilaResumen
          icono="💉"
          titulo="Próxima dosis"
          valor={proxima ? `${proxima.nombre} · ${fecha(proxima.fecha_proxima_dosis)}` : 'Sin dosis pendientes'}
          destacado={!!proxima}
        />
        <FilaResumen icono="🏷️" titulo="Medalla" valor={medallaActiva ? 'Vinculada' : 'Sin vincular'} />
        {!tieneAlertas && <FilaResumen icono="✅" titulo="Alergias y condiciones" valor="Ninguna registrada" />}
      </View>

      {/* Pestañas */}
      <View style={estilos.pestanas}>
        {(['salud', 'seguridad'] as const).map((p) => (
          <Pressable
            key={p}
            onPress={() => setPestana(p)}
            style={[estilos.pestana, pestana === p && estilos.pestanaActiva]}
          >
            <Text style={[estilos.pestanaTexto, pestana === p && estilos.pestanaTextoActiva]}>
              {p === 'salud' ? 'Salud' : 'Medalla y seguridad'}
            </Text>
          </Pressable>
        ))}
      </View>

      {pestana === 'salud' ? (
        <>
          <View style={estilos.accesos}>
            <Pressable
              style={estilos.acceso}
              onPress={() => router.push({ pathname: '/por-clinica', params: { id: ficha._id } })}
            >
              <Text style={estilos.accesoTexto}>🏥 Por clínica</Text>
            </Pressable>
            <Pressable
              style={estilos.acceso}
              onPress={() => router.push({ pathname: '/documentos', params: { id: ficha._id } })}
            >
              <Text style={estilos.accesoTexto}>📄 Carnets</Text>
            </Pressable>
          </View>

          {/* HU09: filtros del historial */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: espacio.m }}>
            {FILTROS.map((f) => (
              <Pressable
                key={f}
                onPress={() => setFiltro(f)}
                style={[estilos.chip, filtro === f && estilos.chipActivo]}
              >
                <Text style={[estilos.chipTexto, filtro === f && estilos.chipTextoActivo]}>{f}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {cargandoEventos && <ActivityIndicator color={colores.primario} style={{ marginBottom: espacio.m }} />}
          {error ? <Text style={estilos.error}>{error}</Text> : null}
        </>
      ) : (
        <View style={[estilos.tarjeta, { paddingVertical: espacio.xs }]}>
          <FilaAccion
            icono="🏷️"
            texto="Medalla"
            detalle={medallaActiva ? 'Vinculada · reemplazar o desvincular' : 'Vincula la medalla NFC/QR'}
            onPress={() => router.push({ pathname: '/medalla', params: { id: ficha._id } })}
          />
          <FilaAccion
            icono="📡"
            texto="Escaneos de la medalla"
            detalle="Cuándo y cómo la escanearon"
            onPress={() => router.push({ pathname: '/escaneos', params: { id: ficha._id } })}
          />
          <FilaAccion
            icono="🔒"
            texto="Privacidad de la ficha pública"
            detalle="Qué ve quien encuentra a tu mascota"
            onPress={() => router.push({ pathname: '/privacidad', params: { id: ficha._id } })}
          />
          <FilaAccion
            icono="🚨"
            texto={ficha.estado_extraviado ? 'Ver aviso de extravío' : 'Reportar extravío'}
            peligro
            ultima
            onPress={() => router.push({ pathname: '/extravio', params: { id: ficha._id } })}
          />
        </View>
      )}
    </View>
  );

  return (
    <View style={estilos.contenedor}>
      <Stack.Screen
        options={{
          title: ficha.nombre,
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/editar-mascota', params: { id: ficha._id } })}
              hitSlop={10}
            >
              <Text style={{ color: colores.primario, fontSize: 16, fontWeight: '600' }}>Editar</Text>
            </Pressable>
          ),
        }}
      />

      <FlatList
        data={pestana === 'salud' ? eventos : []}
        keyExtractor={(e) => e._id}
        contentContainerStyle={{ padding: espacio.l, paddingBottom: 120 }}
        ListHeaderComponent={cabecera}
        ListEmptyComponent={
          pestana === 'salud' && !cargandoEventos ? (
            <Text style={estilos.vacio}>
              No hay registros{filtro !== 'Todos' ? ` de tipo ${filtro}` : ''}. Usa «+ Registrar» para agregar
              el primero.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={estilos.tarjeta}>
            <View style={estilos.filaTitulo}>
              <Text style={[estilos.tipo, { backgroundColor: COLOR_TIPO[item.tipo_registro] ?? '#555' }]}>
                {item.tipo_registro}
              </Text>
              {/* HU09: origen del registro */}
              <Text style={estilos.origen}>{item.origen}</Text>
            </View>

            <Text style={estilos.nombreEvento}>{item.nombre}</Text>
            <Text style={estilos.detalle}>{fecha(item.fecha_evento)}</Text>

            {item.peso_kg != null && <Text style={estilos.detalle}>{item.peso_kg} kg</Text>}
            {item.dosis ? <Text style={estilos.detalle}>Dosis: {item.dosis}</Text> : null}
            {item.descripcion ? <Text style={estilos.detalle}>{item.descripcion}</Text> : null}
            {item.veterinario?.nombre || item.veterinario?.clinica ? (
              <Text style={estilos.detalle}>
                {[item.veterinario?.nombre, item.veterinario?.clinica].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
            {item.fecha_proxima_dosis ? (
              <Text style={estilos.proxima}>Próxima dosis: {fecha(item.fecha_proxima_dosis)}</Text>
            ) : null}

            {/* HU13: desde un registro del OCR se abre la foto original */}
            {item.id_documento ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/documento',
                    params: { id: ficha._id, docId: item.id_documento! },
                  })
                }
                hitSlop={8}
              >
                <Text style={estilos.verOriginal}>📄 Ver original</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      />

      {pestana === 'salud' && (
        <BotonFlotante
          opciones={[
            {
              icono: '📝',
              texto: 'Registro manual',
              descripcion: 'Vacuna, tratamiento, receta, control o peso',
              onPress: () => router.push({ pathname: '/nuevo-evento', params: { id: ficha._id } }),
            },
            {
              icono: '📷',
              texto: 'Escanear carnet',
              descripcion: 'La app lee el carnet y tú revisas los datos',
              onPress: () => router.push({ pathname: '/escanear', params: { id: ficha._id } }),
            },
          ]}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colores.fondo },
  tarjeta: { ...tarjeta },
  error: { color: colores.peligro, textAlign: 'center', margin: espacio.l },
  detalle: { color: colores.textoSecundario, marginTop: 2, fontSize: 14 },

  bannerExtravio: { backgroundColor: colores.peligro, borderRadius: radio.m, padding: espacio.m, marginBottom: espacio.m },
  bannerTexto: { color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 },
  bannerSubtexto: { color: colores.peligroClaro, textAlign: 'center', marginTop: 4, fontSize: 13 },

  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.l },
  fotoCaja: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: colores.primarioClaro,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  foto: { width: 88, height: 88 },
  nombre: { fontSize: 22, fontWeight: '700', color: colores.texto },
  estado: { alignSelf: 'flex-start', borderRadius: radio.total, paddingHorizontal: 10, paddingVertical: 3, marginTop: espacio.s },
  estadoCasa: { backgroundColor: colores.primarioClaro },
  estadoPerdida: { backgroundColor: colores.peligroClaro },
  estadoTexto: { fontSize: 12, fontWeight: '700' },

  tarjetaAlerta: {
    backgroundColor: colores.avisoClaro, borderLeftWidth: 5, borderLeftColor: '#e65100',
    borderRadius: radio.m, padding: espacio.l, marginBottom: espacio.m,
  },
  tituloAlerta: { fontWeight: 'bold', color: '#e65100', fontSize: 16 },
  itemAlerta: { color: '#4e342e', marginTop: 4, fontSize: 15 },

  filaResumen: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  iconoFila: { fontSize: 22, width: 36 },
  tituloResumen: { fontSize: 12, color: colores.textoSecundario },
  valorResumen: { fontSize: 15, fontWeight: '600', color: colores.texto },

  pestanas: {
    flexDirection: 'row', backgroundColor: colores.borde, borderRadius: radio.m,
    padding: 3, marginBottom: espacio.m,
  },
  pestana: { flex: 1, paddingVertical: 10, borderRadius: radio.s, alignItems: 'center' },
  pestanaActiva: { backgroundColor: colores.superficie },
  pestanaTexto: { fontSize: 14, fontWeight: '600', color: colores.textoSecundario },
  pestanaTextoActiva: { color: colores.primario },

  accesos: { flexDirection: 'row', gap: espacio.s, marginBottom: espacio.m },
  acceso: {
    flex: 1, borderWidth: 1, borderColor: colores.primario, borderRadius: radio.m,
    paddingVertical: 10, alignItems: 'center', backgroundColor: colores.superficie,
  },
  accesoTexto: { color: colores.primario, fontWeight: '600', fontSize: 14 },

  chip: {
    borderWidth: 1, borderColor: colores.primario, borderRadius: radio.total,
    paddingHorizontal: 14, paddingVertical: 6, marginRight: espacio.s,
  },
  chipActivo: { backgroundColor: colores.primario },
  chipTexto: { color: colores.primario },
  chipTextoActivo: { color: '#fff' },

  filaAccion: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: espacio.m,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.borde,
  },
  textoAccion: { fontSize: 16, fontWeight: '600', color: colores.texto },
  detalleAccion: { fontSize: 13, color: colores.textoSecundario, marginTop: 2 },
  chevron: { fontSize: 24, color: colores.textoTenue, marginLeft: espacio.s },

  filaTitulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tipo: {
    color: '#fff', fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, overflow: 'hidden',
  },
  origen: { fontSize: 12, color: colores.textoTenue },
  nombreEvento: { fontSize: 17, fontWeight: '600', marginTop: espacio.s, color: colores.texto },
  proxima: { color: colores.info, marginTop: 6, fontWeight: '500' },
  vacio: { textAlign: 'center', color: colores.textoSecundario, marginTop: espacio.l, paddingHorizontal: espacio.l },
  verOriginal: { color: colores.primario, fontWeight: '600', marginTop: espacio.s },
});