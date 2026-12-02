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
} from 'react-native';
import { Stack, router } from 'expo-router';
import { api, borrarToken, ErrorApi } from '../api';
import { CampoFecha, aTexto, aFecha } from '../componentes/CampoFecha';
import CampoHora from '../componentes/CampoHora';
import { colores, espacio, radio } from '../tema';

type MascotaBasica = { _id: string; nombre: string };
type Campo = 'mascota' | 'titulo' | 'mensaje' | 'fecha' | 'hora';

const MAX_TITULO = 60;
const MAX_MENSAJE = 200;

// Fecha de hoy + N días, como "AAAA-MM-DD"
function enDias(dias: number) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return aTexto(d);
}

// "AAAA-MM-DD" + "HH:MM" -> Date en la hora local del teléfono
function unirFechaHora(fecha: string, hora: string) {
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  return new Date(a, m - 1, d, h, min, 0, 0);
}

// "AAAA-MM-DD" -> "DD-MM-AAAA"
const mostrarFecha = (f: string) => f.split('-').reverse().join('-');

export default function NuevoRecordatorio() {
  const [mascotas, setMascotas] = useState<MascotaBasica[]>([]);
  const [cargando, setCargando] = useState(true);
  const [idMascota, setIdMascota] = useState('');
  const [titulo, setTitulo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [fecha, setFecha] = useState(enDias(1));
  const [hora, setHora] = useState('09:00');
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  const hoy = enDias(0);
  const enUnAno = enDias(365);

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

  // Mascotas del tutor, para elegir a cuál corresponde el recordatorio
  useEffect(() => {
    api<MascotaBasica[]>('/mascotas')
      .then((lista) => {
        setMascotas(lista);
        if (lista.length === 1) setIdMascota(lista[0]._id); // si tiene una sola, la dejamos elegida
      })
      .catch(manejarError)
      .finally(() => setCargando(false));
  }, []);

  function validar() {
    const e: Partial<Record<Campo, string>> = {};

    if (!idMascota) e.mascota = 'Elige a qué mascota corresponde';

    const t = titulo.trim();
    if (!t) e.titulo = 'Escribe un título (ej: Comprar alimento)';
    else if (t.length < 3) e.titulo = 'El título debe tener al menos 3 letras';

    if (!mensaje.trim()) e.mensaje = 'Escribe un mensaje (ej: Queda poco alimento)';

    if (!fecha) e.fecha = 'Elige la fecha';
    else if (fecha < hoy) e.fecha = 'La fecha no puede ser anterior a hoy';
    else if (fecha > enUnAno) e.fecha = 'Elige una fecha dentro del próximo año';
    else if (unirFechaHora(fecha, hora).getTime() <= Date.now() + 60 * 1000) {
      e.hora = 'Esa hora ya pasó. Elige una hora posterior.';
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
      await api('/recordatorios', {
        metodo: 'POST',
        cuerpo: {
          id_mascota: idMascota,
          titulo: titulo.trim(),
          mensaje: mensaje.trim(),
          // Se envía con zona horaria (ISO), para que el aviso quede a la hora que eligió el tutor
          fecha: unirFechaHora(fecha, hora).toISOString(),
        },
      });
      router.back();
    } catch (e) {
      await manejarError(e);
    } finally {
      setGuardando(false);
    }
  }

  const mostrarAviso = !!fecha && !errores.fecha && !errores.hora;

  return (
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ title: 'Nuevo recordatorio' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        {/* Mascota */}
        <View style={estilos.bloque}>
          <Text style={estilos.etiqueta}>Mascota</Text>
          {cargando ? (
            <ActivityIndicator color={colores.primario} style={{ alignSelf: 'flex-start' }} />
          ) : mascotas.length === 0 ? (
            <View>
              <Text style={estilos.ayuda}>Primero agrega una mascota.</Text>
              <Pressable style={estilos.botonSecundario} onPress={() => router.push('/nueva-mascota')}>
                <Text style={estilos.textoBotonSecundario}>Agregar mascota</Text>
              </Pressable>
            </View>
          ) : (
            <View style={estilos.grupoChips}>
              {mascotas.map((m) => {
                const activa = idMascota === m._id;
                return (
                  <Pressable
                    key={m._id}
                    onPress={() => {
                      setIdMascota(m._id);
                      limpiar('mascota');
                    }}
                    style={[estilos.chip, activa && estilos.chipActivo, !!errores.mascota && estilos.chipError]}
                  >
                    <Text style={[estilos.chipTexto, activa && estilos.chipTextoActivo]}>{m.nombre}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {errores.mascota ? <Text style={estilos.errorCampo}>{errores.mascota}</Text> : null}
        </View>

        {/* Título */}
        <View style={estilos.bloque}>
          <Text style={estilos.etiqueta}>Título</Text>
          <TextInput
            style={[estilos.input, !!errores.titulo && estilos.inputError]}
            placeholder="Ej: Comprar alimento"
            placeholderTextColor={colores.textoTenue}
            value={titulo}
            onChangeText={(v) => {
              setTitulo(v);
              limpiar('titulo');
            }}
            maxLength={MAX_TITULO}
          />
          {errores.titulo ? <Text style={estilos.errorCampo}>{errores.titulo}</Text> : null}
        </View>

        {/* Mensaje */}
        <View style={estilos.bloque}>
          <Text style={estilos.etiqueta}>Mensaje</Text>
          <TextInput
            style={[estilos.input, estilos.inputMultilinea, !!errores.mensaje && estilos.inputError]}
            placeholder="Ej: Queda poco alimento"
            placeholderTextColor={colores.textoTenue}
            value={mensaje}
            onChangeText={(v) => {
              setMensaje(v);
              limpiar('mensaje');
            }}
            maxLength={MAX_MENSAJE}
            multiline
          />
          <View style={estilos.filaAyuda}>
            <Text style={estilos.errorCampo}>{errores.mensaje ?? ''}</Text>
            <Text style={estilos.contador}>
              {mensaje.length}/{MAX_MENSAJE}
            </Text>
          </View>
        </View>

        {/* Fecha y hora */}
        <View style={estilos.fila}>
          <View style={{ flex: 3 }}>
            <CampoFecha
              etiqueta="Fecha"
              valor={fecha}
              onCambiar={(v) => {
                setFecha(v);
                limpiar('fecha');
                limpiar('hora');
              }}
              minimo={aFecha(hoy) ?? undefined}
              maximo={aFecha(enUnAno) ?? undefined}
              error={errores.fecha}
            />
          </View>
          <View style={{ flex: 2 }}>
            <CampoHora
              etiqueta="Hora"
              valor={hora}
              onCambiar={(v) => {
                setHora(v);
                limpiar('hora');
              }}
              error={errores.hora}
            />
          </View>
        </View>

        {mostrarAviso ? (
          <Text style={estilos.aviso}>
            🔔 Te avisaremos el {mostrarFecha(fecha)} a las {hora}. Los recordatorios se revisan una vez
            por hora, así que el aviso puede llegar hasta una hora después.
          </Text>
        ) : null}

        {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

        <Pressable
          style={[estilos.boton, guardando && estilos.botonDesactivado]}
          onPress={guardar}
          disabled={guardando}
        >
          {guardando ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={estilos.textoBoton}>Guardar recordatorio</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.superficie },
  contenedor: { padding: espacio.xl, paddingBottom: 48 },
  bloque: { marginBottom: espacio.l },
  fila: { flexDirection: 'row', gap: espacio.m },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.s },
  ayuda: { color: colores.textoSecundario, marginBottom: espacio.s },
  input: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.m,
    padding: 14,
    fontSize: 16,
    color: colores.texto,
    backgroundColor: colores.superficie,
  },
  inputMultilinea: { minHeight: 90, textAlignVertical: 'top' },
  inputError: { borderColor: colores.peligro },
  errorCampo: { color: colores.peligro, fontSize: 13, marginTop: espacio.xs, flexShrink: 1 },
  filaAyuda: { flexDirection: 'row', justifyContent: 'space-between' },
  contador: { color: colores.textoTenue, fontSize: 12, marginTop: espacio.xs, marginLeft: espacio.s },
  grupoChips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: radio.total,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: espacio.s,
    marginBottom: espacio.s,
  },
  chipActivo: { backgroundColor: colores.primario },
  chipError: { borderColor: colores.peligro },
  chipTexto: { color: colores.primario },
  chipTextoActivo: { color: '#fff' },
  botonSecundario: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: radio.m,
    paddingHorizontal: espacio.l,
    paddingVertical: espacio.s,
  },
  textoBotonSecundario: { color: colores.primario, fontWeight: '600' },
  aviso: {
    backgroundColor: colores.primarioClaro,
    color: colores.primarioOscuro,
    borderRadius: radio.m,
    padding: espacio.m,
    marginBottom: espacio.l,
    lineHeight: 20,
  },
  errorGeneral: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.6 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '600' },
});