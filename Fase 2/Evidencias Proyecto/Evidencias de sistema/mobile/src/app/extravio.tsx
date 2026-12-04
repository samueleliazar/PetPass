import { useEffect, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet, ActivityIndicator, KeyboardAvoidingView, ScrollView, Alert, Linking } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi } from '../api';
import { color, espacio, fuente, radio, texto as tipografia } from '../tema';
import { Campo } from '../componentes/Campo';
import { Boton } from '../componentes/Boton';

type Alerta = {
  _id: string;
  mensaje: string;
  ultima_ubicacion?: string;
  fecha_inicio: string;
  fecha_actualizacion?: string | null;
  fecha_cierre?: string | null;
  estado: 'Activa' | 'Cerrada';
};

type Medalla = { activa: boolean; url_emergencia?: string };
type Campo = 'mensaje' | 'ubicacion';

const LARGO_MINIMO = 10;
const LARGO_MAXIMO = 500;
const MAX_UBICACION = 100;

// Fecha y hora en la zona horaria del teléfono: "17-10-2026 17:20"
function fechaHora(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(d.getDate())}-${dos(d.getMonth() + 1)}-${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

export default function Extravio() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [nombreMascota, setNombreMascota] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [mensaje, setMensaje] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [urlAfiche, setUrlAfiche] = useState<string | null>(null);

  const activa = alertas.find((a) => a.estado === 'Activa');
  const anteriores = alertas.filter((a) => a.estado === 'Cerrada');

  // Si el aviso ya existe, solo se puede guardar cuando cambió algo
  const hayCambios =
    !activa ||
    mensaje.trim() !== activa.mensaje ||
    ubicacion.trim() !== (activa.ultima_ubicacion ?? '');

  function limpiar(campo: Campo) {
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
    setErrorGeneral('');
  }

  async function manejarError(e: unknown) {
    if (e instanceof ErrorApi && e.status === 401) {
      await borrarToken();
      router.replace('/login');
      return;
    }
    setErrorGeneral(e instanceof Error ? e.message : 'Ocurrió un error inesperado');
  }

  useEffect(() => {
    Promise.all([
      api<{ nombre: string; foto_temporal?: string | null }>(`/mascotas/${id}`),
      api<Alerta[]>(`/mascotas/${id}/extravios`),
      // Afiche: necesita la medalla, porque su QR lleva a la ficha de emergencia.
      // Si esta consulta falla, la pantalla igual funciona (solo no se ofrece el afiche).
      api<Medalla>(`/mascotas/${id}/medalla`).catch(() => null),
    ])
      .then(([ficha, lista, medalla]) => {
        setNombreMascota(ficha.nombre);
        setFoto(ficha.foto_temporal ?? null);
        setAlertas(lista);
        if (medalla?.activa && medalla.url_emergencia) {
          setUrlAfiche(`${medalla.url_emergencia.split('?')[0]}/afiche`);
        }
        // Si hay un extravío activo, cargamos SU mensaje para editarlo.
        // Si no, el formulario parte vacío: HU34 dice que nunca se copia un mensaje anterior.
        const actual = lista.find((a) => a.estado === 'Activa');
        if (actual) {
          setMensaje(actual.mensaje);
          setUbicacion(actual.ultima_ubicacion ?? '');
        }
      })
      .catch(manejarError)
      .finally(() => setCargando(false));
  }, [id]);

  function validar() {
    const e: Partial<Record<Campo, string>> = {};
    const m = mensaje.trim();
    if (!m) e.mensaje = 'Escribe un mensaje para quien encuentre a tu mascota';
    else if (m.length < LARGO_MINIMO) {
      e.mensaje = `Agrega un poco más de detalle (mínimo ${LARGO_MINIMO} caracteres)`;
    } else if (m.length > LARGO_MAXIMO) {
      e.mensaje = `El mensaje no puede superar ${LARGO_MAXIMO} caracteres`;
    }
    if (ubicacion.trim().length > MAX_UBICACION) {
      e.ubicacion = `Máximo ${MAX_UBICACION} caracteres`;
    }

    setErrores(e);
    const ok = Object.keys(e).length === 0;
    setErrorGeneral(ok ? '' : 'Revisa los campos marcados en rojo');
    return ok;
  }

  async function guardar() {
    if (!validar()) return;

    setGuardando(true);
    try {
      const cuerpo = { mensaje: mensaje.trim(), ultima_ubicacion: ubicacion.trim() };
      if (activa) {
        // HU34: editar el mensaje del extravío vigente
        await api(`/mascotas/${id}/extravio`, { metodo: 'PATCH', cuerpo });
        Alert.alert('Aviso actualizado', 'El nuevo mensaje ya está visible.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        // HU34: cada reporte crea una alerta nueva
        await api(`/mascotas/${id}/extravio`, { metodo: 'POST', cuerpo });
        Alert.alert(
          'Extravío reportado',
          urlAfiche
            ? `Si alguien escanea la medalla de ${nombreMascota}, verá tu mensaje. También puedes imprimir o compartir un afiche "SE BUSCA".`
            : `Si alguien escanea la medalla de ${nombreMascota}, verá tu mensaje. ¡Esperamos que vuelva pronto!`,
          urlAfiche
            ? [
                { text: 'Ahora no', style: 'cancel', onPress: () => router.back() },
                {
                  text: 'Ver afiche',
                  onPress: () => {
                    abrirAfiche();
                    router.back();
                  },
                },
              ]
            : [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    } catch (e) {
      await manejarError(e);
    } finally {
      setGuardando(false);
    }
  }

  // HU35: marcar como encontrada, con confirmación
  function confirmarEncontrada() {
    Alert.alert(`¿${nombreMascota} ya está contigo?`, 'El aviso de extravío dejará de mostrarse.', [
      { text: 'Todavía no', style: 'cancel' },
      {
        text: 'Sí, la encontré',
        onPress: async () => {
          setCerrando(true);
          try {
            const respuesta = await api<{ mensaje: string }>(`/mascotas/${id}/extravio/encontrada`, {
              metodo: 'POST',
            });
            Alert.alert('🎉', respuesta.mensaje, [{ text: 'OK', onPress: () => router.back() }]);
          } catch (e) {
            await manejarError(e);
          } finally {
            setCerrando(false);
          }
        },
      },
    ]);
  }

  // Afiche "SE BUSCA": se abre en el navegador, donde se puede imprimir o compartir
  async function abrirAfiche() {
    if (!urlAfiche) return;
    try {
      await Linking.openURL(urlAfiche);
    } catch {
      Alert.alert('No se pudo abrir el afiche', 'Intenta de nuevo en unos segundos.');
    }
  }

  if (cargando) {
    return <ActivityIndicator size="large" color={color.alerta} style={{ marginTop: 40 }} />;
  }

  const textoBoton = !activa ? 'Activar modo extravío' : hayCambios ? 'Actualizar aviso' : 'Sin cambios';

  return (
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ title: activa ? 'Aviso de extravío' : 'Reportar extravío' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        {activa && (
          <View style={estilos.banner}>
            <MaterialCommunityIcons name="map-marker-alert-outline" size={26} color={color.blanco} />
            <View style={{ flex: 1 }}>
              <Text style={estilos.bannerTitulo}>{nombreMascota} está reportada como extraviada</Text>
              <Text style={estilos.bannerDetalle}>Desde el {fechaHora(activa.fecha_inicio)}</Text>
              {activa.fecha_actualizacion ? (
                <Text style={estilos.bannerDetalle}>Mensaje actualizado: {fechaHora(activa.fecha_actualizacion)}</Text>
              ) : null}
            </View>
          </View>
        )}

        <Campo
          etiqueta="¿Dónde la viste por última vez? (opcional)"
          placeholder="Ej: Plaza de Armas, Concepción"
          value={ubicacion}
          onChangeText={(v) => {
            setUbicacion(v);
            limpiar('ubicacion');
          }}
          maxLength={MAX_UBICACION}
          error={errores.ubicacion}
        />

        <Campo
          etiqueta="Mensaje para quien la encuentre"
          placeholder="Ej: Es muy asustadizo, no lo persigas. Llama al número de la ficha."
          value={mensaje}
          onChangeText={(v) => {
            setMensaje(v);
            limpiar('mensaje');
          }}
          multiline
          maxLength={LARGO_MAXIMO}
          error={errores.mensaje}
          ayuda={`Se muestra en la ficha de emergencia mientras el aviso esté activo · ${mensaje.length}/${LARGO_MAXIMO}`}
        />

        {/* El teléfono visible se configura en Privacidad (no se duplica aquí) */}
        <Pressable
          style={({ pressed }) => [estilos.filaPrivacidad, pressed && { opacity: 0.8 }]}
          onPress={() => router.push({ pathname: '/privacidad', params: { id } })}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="shield-lock-outline" size={22} color={color.marca} />
          <Text style={estilos.filaPrivacidadTexto}>Qué datos se ven en la ficha (teléfono, alergias…)</Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color={color.iconoSuave} />
        </Pressable>

        {/* Vista previa del afiche */}
        <Text style={[tipografia.seccion, estilos.tituloSeccion]}>Afiche automático</Text>
        <View style={estilos.mesa}>
          <View style={estilos.afiche}>
            <Text style={estilos.aficheFranja}>SE BUSCA</Text>
            <View style={estilos.aficheFoto}>
              {foto ? (
                <Image source={{ uri: foto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              ) : (
                <MaterialCommunityIcons name="paw" size={40} color="#4E6B50" />
              )}
            </View>
            <View style={estilos.aficheCuerpo}>
              <View style={{ flex: 1 }}>
                <Text style={estilos.aficheNombre} numberOfLines={1}>
                  {nombreMascota.toUpperCase()}
                </Text>
                <Text style={estilos.aficheTexto} numberOfLines={3}>
                  {mensaje.trim() || 'Tu mensaje aparecerá aquí.'}
                  {ubicacion.trim() ? ` Visto en ${ubicacion.trim()}.` : ''}
                </Text>
                <Text style={estilos.aficheAvisar}>Escanea para avisar</Text>
              </View>
              <MaterialCommunityIcons name="qrcode" size={52} color={color.texto} />
            </View>
          </View>
        </View>
        <Text style={estilos.notaAfiche}>
          {!urlAfiche
            ? `Para generar el afiche con QR, primero vincula una medalla a ${nombreMascota}.`
            : activa
              ? 'Ábrelo para imprimirlo, guardarlo como PDF o compartirlo.'
              : 'Estará disponible apenas actives el modo extravío.'}
        </Text>

        {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

        {/* Acciones */}
        <View style={estilos.acciones}>
          <Boton
            texto={textoBoton}
            variante="alerta"
            icono={activa ? 'content-save-outline' : 'map-marker-alert-outline'}
            onPress={guardar}
            cargando={guardando}
            desactivado={!hayCambios}
          />
          {activa && urlAfiche ? (
            <Boton texto="Ver afiche" variante="contorno" icono="file-download-outline" onPress={abrirAfiche} />
          ) : null}
          {activa ? (
            <Boton
              texto="¡La encontré!"
              variante="principal"
              icono="home-heart"
              onPress={confirmarEncontrada}
              cargando={cerrando}
            />
          ) : null}
        </View>

        {anteriores.length > 0 && (
          <>
            <Text style={[tipografia.seccion, estilos.tituloSeccion]}>Extravíos anteriores</Text>
            <View style={estilos.tarjeta}>
              {anteriores.map((a, i) => (
                <View key={a._id} style={[estilos.anterior, i > 0 && estilos.anteriorBorde]}>
                  <Text style={estilos.anteriorFecha}>
                    {fechaHora(a.fecha_inicio)} → {fechaHora(a.fecha_cierre)}
                  </Text>
                  <Text style={estilos.anteriorMensaje}>{a.mensaje}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenedor: { paddingHorizontal: espacio.xl, paddingTop: espacio.s, paddingBottom: 48 },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.alerta,
    borderRadius: radio.medio,
    padding: 14,
    marginBottom: espacio.l,
  },
  bannerTitulo: { fontFamily: fuente.titulo, fontSize: 15, color: color.blanco },
  bannerDetalle: { fontFamily: fuente.texto, fontSize: 13, color: color.alertaSuave, marginTop: 2 },

  filaPrivacidad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
    paddingVertical: espacio.m,
    paddingHorizontal: 14,
  },
  filaPrivacidadTexto: { flex: 1, fontFamily: fuente.negrita, fontSize: 14, color: color.texto },

  tituloSeccion: { marginTop: espacio.xl, marginBottom: espacio.s },

  // Mini afiche sobre una "mesa"
  mesa: { backgroundColor: color.segmento, borderRadius: radio.tarjeta, padding: 14, alignItems: 'center' },
  afiche: {
    width: 220,
    backgroundColor: color.blanco,
    borderRadius: 6,
    overflow: 'hidden',
    transform: [{ rotate: '-1.5deg' }],
    shadowColor: '#1F2A24',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  aficheFranja: {
    backgroundColor: color.alerta,
    color: color.blanco,
    textAlign: 'center',
    fontFamily: fuente.titulo,
    fontSize: 26,
    letterSpacing: 2,
    paddingVertical: 6,
  },
  aficheFoto: { height: 92, backgroundColor: '#E3E8DE', alignItems: 'center', justifyContent: 'center' },
  aficheCuerpo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  aficheNombre: { fontFamily: fuente.titulo, fontSize: 20, color: color.texto },
  aficheTexto: { fontFamily: fuente.texto, fontSize: 11, lineHeight: 14, color: color.textoMedio, marginTop: 2 },
  aficheAvisar: { fontFamily: fuente.titulo, fontSize: 11, color: color.marca, marginTop: 3 },
  notaAfiche: {
    fontFamily: fuente.texto,
    fontSize: 13,
    color: color.textoSuave,
    textAlign: 'center',
    marginTop: espacio.s,
  },

  errorGeneral: { fontFamily: fuente.seminegrita, color: color.error, textAlign: 'center', marginTop: espacio.l },
  acciones: { gap: 10, marginTop: espacio.l },

  tarjeta: {
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.tarjeta,
    paddingHorizontal: 14,
  },
  anterior: { paddingVertical: espacio.m },
  anteriorBorde: { borderTopWidth: 1, borderTopColor: color.separador },
  anteriorFecha: { fontFamily: fuente.negrita, fontSize: 13, color: color.textoSuave },
  anteriorMensaje: { fontFamily: fuente.texto, fontSize: 14, color: color.texto, marginTop: 2 },
});