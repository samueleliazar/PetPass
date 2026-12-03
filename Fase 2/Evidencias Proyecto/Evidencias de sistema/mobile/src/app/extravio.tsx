import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { api, borrarToken, ErrorApi } from '../api';
import { colores, espacio, radio } from '../tema';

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
      api<{ nombre: string }>(`/mascotas/${id}`),
      api<Alerta[]>(`/mascotas/${id}/extravios`),
      // Afiche: necesita la medalla, porque su QR lleva a la ficha de emergencia.
      // Si esta consulta falla, la pantalla igual funciona (solo no se ofrece el afiche).
      api<Medalla>(`/mascotas/${id}/medalla`).catch(() => null),
    ])
      .then(([ficha, lista, medalla]) => {
        setNombreMascota(ficha.nombre);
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
    return <ActivityIndicator size="large" color={colores.peligro} style={{ marginTop: 40 }} />;
  }

  const desactivado = guardando || !hayCambios;

  return (
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ title: activa ? 'Aviso de extravío' : 'Reportar extravío' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        {activa && (
          <View style={estilos.banner}>
            <Text style={estilos.bannerTitulo}>🚨 {nombreMascota} está reportada como extraviada</Text>
            <Text style={estilos.bannerDetalle}>Desde: {fechaHora(activa.fecha_inicio)}</Text>
            {activa.fecha_actualizacion ? (
              <Text style={estilos.bannerDetalle}>
                Mensaje actualizado: {fechaHora(activa.fecha_actualizacion)}
              </Text>
            ) : null}
          </View>
        )}

        <View style={estilos.tarjeta}>
          <Text style={estilos.etiqueta}>Mensaje para quien la encuentre</Text>
          <Text style={estilos.ayuda}>
            Se mostrará en la ficha de emergencia mientras el aviso esté activo.
          </Text>
          <TextInput
            style={[estilos.input, estilos.inputMultilinea, !!errores.mensaje && estilos.inputError]}
            placeholder="Ej: Es muy asustadizo, no lo persigas. Llama al número de la ficha."
            placeholderTextColor={colores.textoTenue}
            value={mensaje}
            onChangeText={(v) => {
              setMensaje(v);
              limpiar('mensaje');
            }}
            multiline
            maxLength={LARGO_MAXIMO}
          />
          <View style={estilos.filaAyuda}>
            <Text style={estilos.errorCampo}>{errores.mensaje ?? ''}</Text>
            <Text style={estilos.contador}>
              {mensaje.length}/{LARGO_MAXIMO}
            </Text>
          </View>

          <Text style={[estilos.etiqueta, { marginTop: espacio.m }]}>Última ubicación (opcional)</Text>
          <TextInput
            style={[estilos.input, !!errores.ubicacion && estilos.inputError]}
            placeholder="Ej: Plaza de Armas, Concepción"
            placeholderTextColor={colores.textoTenue}
            value={ubicacion}
            onChangeText={(v) => {
              setUbicacion(v);
              limpiar('ubicacion');
            }}
            maxLength={MAX_UBICACION}
          />
          {errores.ubicacion ? <Text style={estilos.errorCampo}>{errores.ubicacion}</Text> : null}

          {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

          <Pressable
            style={[estilos.boton, desactivado && estilos.botonDesactivado]}
            onPress={guardar}
            disabled={desactivado}
          >
            {guardando ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={estilos.textoBoton}>
                {!activa ? 'Reportar extravío' : hayCambios ? 'Actualizar aviso' : 'Sin cambios'}
              </Text>
            )}
          </Pressable>

          {activa && (
            <Pressable
              style={[estilos.botonEncontrada, cerrando && estilos.botonDesactivado]}
              onPress={confirmarEncontrada}
              disabled={cerrando}
            >
              {cerrando ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={estilos.botonEncontradaTexto}>🏠 ¡La encontré!</Text>
              )}
            </Pressable>
          )}
        </View>
        {activa && (
          <View style={estilos.tarjeta}>
            <Text style={estilos.etiqueta}>🖨️ Afiche "SE BUSCA"</Text>
            {urlAfiche ? (
              <>
                <Text style={estilos.ayuda}>
                  Con la foto, tu mensaje, tu teléfono (si es visible) y un QR a su ficha. Se abre en el
                  navegador para imprimirlo o compartirlo.
                </Text>
                <Pressable style={estilos.botonAfiche} onPress={abrirAfiche}>
                  <Text style={estilos.botonAficheTexto}>Ver afiche</Text>
                </Pressable>
              </>
            ) : (
              <Text style={estilos.ayuda}>
                Para generar el afiche con QR, primero vincula una medalla a {nombreMascota}.
              </Text>
            )}
          </View>
        )}
        {anteriores.length > 0 && (
          <View style={estilos.tarjeta}>
            <Text style={estilos.etiqueta}>Extravíos anteriores</Text>
            {anteriores.map((a) => (
              <View key={a._id} style={estilos.anterior}>
                <Text style={estilos.anteriorFecha}>
                  {fechaHora(a.fecha_inicio)} → {fechaHora(a.fecha_cierre)}
                </Text>
                <Text style={estilos.anteriorMensaje}>{a.mensaje}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenedor: { padding: espacio.l, paddingBottom: 48 },
  banner: { backgroundColor: colores.peligro, borderRadius: radio.m, padding: espacio.l, marginBottom: espacio.l },
  bannerTitulo: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  bannerDetalle: { color: colores.peligroClaro, marginTop: espacio.xs },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.m,
    padding: espacio.l,
    marginBottom: espacio.l,
  },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.xs },
  ayuda: { color: colores.textoSecundario, fontSize: 13, marginBottom: espacio.s },
  input: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.m,
    padding: 14,
    fontSize: 16,
    color: colores.texto,
    backgroundColor: colores.superficie,
  },
  inputMultilinea: { minHeight: 100, textAlignVertical: 'top' },
  inputError: { borderColor: colores.peligro },
  filaAyuda: { flexDirection: 'row', justifyContent: 'space-between' },
  errorCampo: { color: colores.peligro, fontSize: 13, marginTop: espacio.xs, flexShrink: 1 },
  contador: { color: colores.textoTenue, fontSize: 12, marginTop: espacio.xs, marginLeft: espacio.s },
  errorGeneral: { color: colores.peligro, marginTop: espacio.m, textAlign: 'center' },
  boton: {
    backgroundColor: colores.peligro,
    padding: 16,
    borderRadius: radio.m,
    alignItems: 'center',
    marginTop: espacio.l,
  },
  botonDesactivado: { opacity: 0.5 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '600' },
  botonEncontrada: {
    backgroundColor: colores.primario,
    padding: 16,
    borderRadius: radio.m,
    alignItems: 'center',
    marginTop: espacio.m,
  },
  botonEncontradaTexto: { color: '#fff', fontSize: 16, fontWeight: '600' },
  botonAfiche: {
    borderWidth: 2,
    borderColor: colores.peligro,
    padding: 14,
    borderRadius: radio.m,
    alignItems: 'center',
    marginTop: espacio.s,
  },
  botonAficheTexto: { color: colores.peligro, fontSize: 16, fontWeight: '600' },  
  anterior: { borderTopWidth: 1, borderTopColor: colores.borde, paddingTop: espacio.s, marginTop: espacio.s },
  anteriorFecha: { color: colores.textoSecundario, fontSize: 13 },
  anteriorMensaje: { color: colores.texto, marginTop: 2 },
});