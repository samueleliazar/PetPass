import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi } from '../api';
import { color, espacio, fuente, radio, texto as tipografia } from '../tema';
import { ChipEstado } from '../componentes/ChipEstado';
import { Boton } from '../componentes/Boton';

type Alerta = {
  _id: string;
  mensaje: string;
  estado: 'Activa' | 'Cerrada';
  fecha_inicio: string;
  fecha_cierre?: string | null;
};
type Ubicacion = { lat: number; lng: number; precision_m?: number | null };
type Lectura = {
  _id: string;
  id_alerta: string | null;
  fecha_hora: string;
  canal: 'NFC' | 'QR';
  ubicacion?: Ubicacion | null; // solo si quien escaneó compartió su ubicación
};
type Seccion = { titulo: string; subtitulo: string; activa: boolean; data: Lectura[] };

// Fecha y hora en la hora local del teléfono: 20-10-2026 17:40
function fechaHora(iso: string) {
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(d.getDate())}-${dos(d.getMonth() + 1)}-${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
function soloFecha(iso: string) {
  return fechaHora(iso).slice(0, 10);
}

// "hace 5 min", "hace 3 h", "hace 2 días" o la fecha si fue hace más de una semana
function haceCuanto(iso: string) {
  const minutos = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutos < 60) return minutos <= 1 ? 'recién' : `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  if (dias < 7) return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
  return soloFecha(iso);
}

function abrirMapa(u: Ubicacion) {
  Linking.openURL(`https://www.google.com/maps?q=${u.lat},${u.lng}`);
}

export default function Escaneos() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [secciones, setSecciones] = useState<Seccion[] | null>(null);
  const [lecturas, setLecturas] = useState<Lectura[]>([]);

  async function manejarError(e: unknown) {
    if (e instanceof ErrorApi && e.status === 401) {
      await borrarToken();
      router.replace('/login');
      return;
    }
    Alert.alert('Error', e instanceof Error ? e.message : 'No se pudo conectar con el servidor');
  }

  const cargar = useCallback(() => {
    // Las dos peticiones en paralelo
    Promise.all([
      api<Alerta[]>(`/mascotas/${id}/extravios`),
      api<Lectura[]>(`/mascotas/${id}/lecturas`),
    ])
      .then(([alertas, lecturas]) => {
        // HU36: un grupo por cada extravío (el activo primero, luego del más reciente al más antiguo)
        const ordenadas = [...alertas].sort((a, b) => {
          if (a.estado !== b.estado) return a.estado === 'Activa' ? -1 : 1;
          return b.fecha_inicio.localeCompare(a.fecha_inicio);
        });
        const grupos: Seccion[] = ordenadas.map((a) => ({
          titulo: a.estado === 'Activa' ? 'Extravío actual' : `Extravío del ${soloFecha(a.fecha_inicio)}`,
          subtitulo:
            a.estado === 'Activa'
              ? `Desde el ${fechaHora(a.fecha_inicio)}`
              : `Del ${fechaHora(a.fecha_inicio)} al ${a.fecha_cierre ? fechaHora(a.fecha_cierre) : '—'}`,
          activa: a.estado === 'Activa',
          data: lecturas.filter((l) => l.id_alerta === a._id),
        }));

        // Escaneos ocurridos cuando la mascota NO estaba perdida
        const sinAlerta = lecturas.filter((l) => !l.id_alerta);
        if (sinAlerta.length > 0) {
          grupos.push({
            titulo: 'Fuera de un extravío',
            subtitulo: 'Escaneos mientras la mascota estaba en casa',
            activa: false,
            data: sinAlerta,
          });
        }
        setLecturas(lecturas);
        setSecciones(grupos);
      })
      .catch(manejarError);
  }, [id]);
  useFocusEffect(cargar);

  if (!secciones) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={color.marca} />
      </View>
    );
  }

  // ---- Datos para las tarjetas de arriba ----
  const masRecientes = [...lecturas].sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora));
  const ultima = masRecientes[0];
  const ultimaConUbicacion = masRecientes.find((l) => l.ubicacion);

  const resumen =
    lecturas.length > 0 ? (
      <View>
        <View style={estilos.metricas}>
          <View style={estilos.metrica}>
            <Text style={tipografia.seccion}>Escaneos</Text>
            <Text style={estilos.metricaValor}>{lecturas.length}</Text>
          </View>
          <View style={estilos.metrica}>
            <Text style={tipografia.seccion}>Último escaneo</Text>
            <Text style={estilos.metricaValor} numberOfLines={1} adjustsFontSizeToFit>
              {ultima ? haceCuanto(ultima.fecha_hora) : '—'}
            </Text>
          </View>
        </View>

        {ultimaConUbicacion?.ubicacion ? (
          <View style={estilos.tarjetaUbicacion}>
            <View style={estilos.mapa}>
              <MaterialCommunityIcons name="map-marker-radius-outline" size={44} color={color.alerta} />
            </View>
            <Text style={estilos.ubicacionTitulo}>Compartieron la ubicación</Text>
            <Text style={estilos.ubicacionDetalle}>
              {fechaHora(ultimaConUbicacion.fecha_hora)}
              {ultimaConUbicacion.ubicacion.precision_m
                ? ` · precisión ±${ultimaConUbicacion.ubicacion.precision_m} m`
                : ''}
            </Text>
            <Boton
              texto="Ver en el mapa"
              variante="contorno"
              icono="map-marker-outline"
              onPress={() => abrirMapa(ultimaConUbicacion.ubicacion!)}
              estilo={{ marginTop: espacio.m, height: 48 }}
            />
          </View>
        ) : null}

        <Text style={[tipografia.seccion, estilos.tituloLista]}>Todos los escaneos</Text>
      </View>
    ) : undefined;

  return (
    <SectionList
      style={estilos.fondo}
      contentContainerStyle={estilos.contenido}
      sections={secciones}
      keyExtractor={(l) => l._id}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={resumen}
      ListEmptyComponent={
        <View style={estilos.vacio}>
          <View style={estilos.vacioIcono}>
            <MaterialCommunityIcons name="nfc-variant" size={40} color={color.marca} />
          </View>
          <Text style={estilos.vacioTitulo}>Todavía no hay escaneos</Text>
          <Text style={estilos.vacioTexto}>
            Aparecerán aquí cada vez que alguien abra la ficha de tu mascota con la medalla.
          </Text>
        </View>
      }
      renderSectionHeader={({ section }) => (
        <View style={[estilos.cabecera, section.activa && estilos.cabeceraActiva]}>
          <View style={estilos.cabeceraFila}>
            <Text style={[estilos.titulo, section.activa && { color: color.alertaTexto }]}>{section.titulo}</Text>
            {section.activa ? <ChipEstado texto="Activo" tipo="extraviado" /> : null}
          </View>
          <Text style={estilos.subtitulo}>{section.subtitulo}</Text>
          <Text style={estilos.subtitulo}>
            {section.data.length === 0
              ? 'Sin escaneos'
              : `${section.data.length} ${section.data.length === 1 ? 'escaneo' : 'escaneos'}`}
          </Text>
        </View>
      )}
      renderItem={({ item }) => {
        const esQr = item.canal === 'QR';
        return (
          <View style={estilos.fila}>
            <View style={[estilos.icono, esQr && { backgroundColor: color.consultaSuave }]}>
              <MaterialCommunityIcons
                name={esQr ? 'qrcode' : 'nfc-variant'}
                size={22}
                color={esQr ? color.consulta : color.marca}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={estilos.hora}>{fechaHora(item.fecha_hora)}</Text>
              <Text style={estilos.canal}>
                {esQr ? 'QR · escanearon el código' : 'NFC · acercaron un teléfono a la medalla'}
              </Text>
              {item.ubicacion ? (
                <View style={estilos.ubicacionFila}>
                  <ChipEstado texto="Con ubicación" tipo="ok" />
                  <Pressable
                    hitSlop={10}
                    onPress={() => abrirMapa(item.ubicacion!)}
                    accessibilityRole="link"
                    style={estilos.verMapa}
                  >
                    <MaterialCommunityIcons name="map-marker-outline" size={16} color={color.marca} />
                    <Text style={estilos.verMapaTexto}>
                      Ver en el mapa
                      {item.ubicacion.precision_m ? ` (±${item.ubicacion.precision_m} m)` : ''}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>
        );
      }}
      renderSectionFooter={() => <View style={{ height: espacio.l }} />}
    />
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: espacio.xl, paddingTop: espacio.s, paddingBottom: 48, flexGrow: 1 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fondo },

  metricas: { flexDirection: 'row', gap: espacio.m },
  metrica: {
    flex: 1,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.tarjeta,
    padding: 14,
  },
  metricaValor: { fontFamily: fuente.titulo, fontSize: 26, color: color.texto, marginTop: 2 },

  tarjetaUbicacion: {
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.tarjeta,
    padding: 14,
    marginTop: espacio.m,
  },
  mapa: {
    height: 110,
    borderRadius: radio.medio,
    backgroundColor: color.consultaSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacio.m,
  },
  ubicacionTitulo: { fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  ubicacionDetalle: { fontFamily: fuente.texto, fontSize: 14, color: color.textoSuave, marginTop: 2 },

  tituloLista: { marginTop: espacio.xl, marginBottom: espacio.s },

  cabecera: {
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
    padding: 14,
    marginBottom: espacio.s,
  },
  cabeceraActiva: { backgroundColor: color.alertaFondo, borderWidth: 2, borderColor: color.alerta, padding: 13 },
  cabeceraFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio.s },
  titulo: { flex: 1, fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  subtitulo: { fontFamily: fuente.texto, fontSize: 13, color: color.textoSuave, marginTop: 2 },

  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
    padding: espacio.m,
    marginBottom: espacio.s,
    marginLeft: espacio.m,
  },
  icono: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: color.marcaSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hora: { fontFamily: fuente.titulo, fontSize: 15, color: color.texto },
  canal: { fontFamily: fuente.texto, fontSize: 13, color: color.textoSuave, marginTop: 1 },
  ubicacionFila: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espacio.s, marginTop: 6 },
  verMapa: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verMapaTexto: { fontFamily: fuente.negrita, fontSize: 14, color: color.marca },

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
});