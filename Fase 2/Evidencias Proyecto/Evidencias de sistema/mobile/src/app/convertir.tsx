import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, borrarToken, ErrorApi } from '../api';
import { CampoFecha, aFecha, aTexto } from '../componentes/CampoFecha';
import { colores, espacio, radio } from '../tema';

const TIPOS = ['Vacuna', 'Tratamiento', 'Receta', 'Control'] as const;
type Tipo = (typeof TIPOS)[number];

const MAX_NOMBRE = 60;
const MAX_DOSIS = 40;

type Sugerencia = {
  tipo_registro: Tipo;
  nombre: string;
  fecha_evento: string | null; // AAAA-MM-DD
  fecha_proxima_dosis: string | null;
};

// Lo que el tutor edita en pantalla (fechas como "AAAA-MM-DD" o "" si no hay)
type Fila = { clave: number; tipo: Tipo; nombre: string; fecha: string; dosis: string; proxima: string };
type CampoFila = 'nombre' | 'fecha' | 'dosis' | 'proxima';
type ErroresFila = Partial<Record<CampoFila, string>>;

// Si el OCR entregó una fecha imposible, la dejamos vacía para que el tutor la elija
function fechaSegura(iso: string | null) {
  if (!iso) return '';
  const texto = iso.slice(0, 10);
  return aFecha(texto) ? texto : '';
}

// Día siguiente a una fecha "AAAA-MM-DD" (mínimo para la próxima dosis)
function diaSiguiente(texto: string) {
  const d = aFecha(texto);
  if (!d) return undefined;
  d.setDate(d.getDate() + 1);
  return d;
}

// "Revisa los registros 1, 2 y 3"
function listaNumeros(n: number[]) {
  return n.length === 1 ? `${n[0]}` : `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`;
}

let siguienteClave = 1;
function filaVacia(): Fila {
  return { clave: siguienteClave++, tipo: 'Vacuna', nombre: '', fecha: '', dosis: '', proxima: '' };
}

export default function Convertir() {
  const { id, docId } = useLocalSearchParams<{ id: string; docId: string }>();
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [errores, setErrores] = useState<Record<number, ErroresFila>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  const hoyDate = new Date();
  const hoy = aTexto(hoyDate);
  const hace30Date = new Date();
  hace30Date.setFullYear(hace30Date.getFullYear() - 30);
  const hace30 = aTexto(hace30Date);

  async function manejarError(e: unknown) {
    if (e instanceof ErrorApi && e.status === 401) {
      await borrarToken();
      router.replace('/login');
      return;
    }
    Alert.alert('Error', e instanceof Error ? e.message : 'No se pudo conectar con el servidor');
  }

  useEffect(() => {
    api<Sugerencia[]>(`/mascotas/${id}/documentos/${docId}/sugerencias`)
      .then((sugerencias) =>
        setFilas(
          sugerencias.map((s) => ({
            clave: siguienteClave++,
            tipo: s.tipo_registro,
            nombre: s.nombre,
            fecha: fechaSegura(s.fecha_evento),
            dosis: '',
            proxima: fechaSegura(s.fecha_proxima_dosis),
          }))
        )
      )
      .catch(manejarError);
  }, [id, docId]);

  function cambiar(clave: number, campo: keyof Fila, valor: string) {
    setFilas((actual) => actual!.map((f) => (f.clave === clave ? { ...f, [campo]: valor } : f)));
    if (campo !== 'tipo' && campo !== 'clave') {
      setErrores((prev) => ({ ...prev, [clave]: { ...prev[clave], [campo]: undefined } }));
    }
    setErrorGeneral('');
  }

  function quitar(clave: number) {
    setFilas((actual) => actual!.filter((f) => f.clave !== clave));
    setErrores((prev) => {
      const copia = { ...prev };
      delete copia[clave];
      return copia;
    });
    setErrorGeneral('');
  }

  function validarFila(f: Fila): ErroresFila {
    const e: ErroresFila = {};

    const nombre = f.nombre.trim();
    if (!nombre) e.nombre = 'Falta el nombre (ej: Antirrábica)';
    else if (nombre.length > MAX_NOMBRE) e.nombre = `Máximo ${MAX_NOMBRE} caracteres`;

    if (f.dosis.trim().length > MAX_DOSIS) e.dosis = `Máximo ${MAX_DOSIS} caracteres`;

    if (!f.fecha) e.fecha = 'Elige la fecha del registro';
    else if (f.fecha > hoy) e.fecha = 'No puede ser una fecha futura';
    else if (f.fecha < hace30) e.fecha = 'Revisa el año: la fecha es muy antigua';

    if (f.proxima && f.fecha && f.proxima <= f.fecha) {
      e.proxima = 'Debe ser posterior a la fecha del registro';
    }
    return e;
  }

  async function guardar() {
    if (!filas || filas.length === 0) {
      setErrorGeneral('Agrega al menos un registro.');
      return;
    }

    // Revisión en el teléfono (el backend vuelve a revisar todo)
    const nuevos: Record<number, ErroresFila> = {};
    const conError: number[] = [];
    filas.forEach((f, i) => {
      const e = validarFila(f);
      if (Object.keys(e).length > 0) {
        nuevos[f.clave] = e;
        conError.push(i + 1);
      }
    });
    setErrores(nuevos);
    if (conError.length > 0) {
      setErrorGeneral(
        conError.length === 1
          ? `Revisa el registro ${conError[0]}`
          : `Revisa los registros ${listaNumeros(conError)}`
      );
      return;
    }
    setErrorGeneral('');

    const registros = filas.map((f) => ({
      tipo_registro: f.tipo,
      nombre: f.nombre.trim(),
      fecha_evento: f.fecha,
      dosis: f.dosis.trim() || undefined,
      fecha_proxima_dosis: f.proxima || undefined,
    }));

    setGuardando(true);
    try {
      const r = await api<{ total: number }>(`/mascotas/${id}/documentos/${docId}/registros`, {
        metodo: 'POST',
        cuerpo: { registros },
      });
      Alert.alert(
        '¡Listo!',
        `Se ${r.total === 1 ? 'agregó 1 registro' : `agregaron ${r.total} registros`} al historial.`,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (e) {
      await manejarError(e);
    } finally {
      setGuardando(false);
    }
  }

  if (!filas) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={colores.primario} />
      </View>
    );
  }

  const total = filas.length;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        style={estilos.fondo}
        contentContainerStyle={{ padding: espacio.l, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={estilos.intro}>
          Revisa los registros que encontramos en el documento. Corrige lo necesario, quita los que
          sobren o agrega otros. Fíjate bien en las fechas: en carnets escritos a mano el texto puede
          leerse mal.
        </Text>

        {total === 0 ? (
          <View style={estilos.vacio}>
            <Text style={estilos.vacioTexto}>No quedan registros. Agrega uno o vuelve atrás.</Text>
          </View>
        ) : null}

        {filas.map((f, i) => {
          const e = errores[f.clave] ?? {};
          const tieneError = Object.values(e).some(Boolean);
          return (
            <View key={f.clave} style={[estilos.tarjeta, tieneError && estilos.tarjetaError]}>
              <View style={estilos.cabecera}>
                <Text style={estilos.numero}>Registro {i + 1}</Text>
                <Pressable onPress={() => quitar(f.clave)} hitSlop={10}>
                  <Text style={estilos.quitar}>✕ Quitar</Text>
                </Pressable>
              </View>

              <View style={estilos.chips}>
                {TIPOS.map((t) => (
                  <Pressable
                    key={t}
                    style={[estilos.chip, f.tipo === t && estilos.chipActivo]}
                    onPress={() => cambiar(f.clave, 'tipo', t)}
                  >
                    <Text style={[estilos.textoChip, f.tipo === t && { color: '#fff' }]}>{t}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={estilos.etiqueta}>Nombre</Text>
              <TextInput
                style={[estilos.input, !!e.nombre && estilos.inputError]}
                value={f.nombre}
                onChangeText={(v) => cambiar(f.clave, 'nombre', v)}
                placeholder="Ej: Antirrábica"
                placeholderTextColor={colores.textoTenue}
                maxLength={MAX_NOMBRE}
              />
              {e.nombre ? <Text style={estilos.errorCampo}>{e.nombre}</Text> : null}

              <View style={estilos.espacioFecha}>
                <CampoFecha
                  etiqueta="Fecha"
                  valor={f.fecha}
                  onCambiar={(v) => cambiar(f.clave, 'fecha', v)}
                  minimo={hace30Date}
                  maximo={hoyDate}
                  error={e.fecha}
                />
              </View>

              <Text style={estilos.etiqueta}>Dosis (opcional)</Text>
              <TextInput
                style={[estilos.input, !!e.dosis && estilos.inputError]}
                value={f.dosis}
                onChangeText={(v) => cambiar(f.clave, 'dosis', v)}
                placeholder="Ej: 1 ml"
                placeholderTextColor={colores.textoTenue}
                maxLength={MAX_DOSIS}
              />
              {e.dosis ? <Text style={estilos.errorCampo}>{e.dosis}</Text> : null}

              <View style={estilos.espacioFecha}>
                <CampoFecha
                  etiqueta="Próxima dosis (opcional)"
                  valor={f.proxima}
                  onCambiar={(v) => cambiar(f.clave, 'proxima', v)}
                  minimo={diaSiguiente(f.fecha)}
                  error={e.proxima}
                  opcional
                />
              </View>
            </View>
          );
        })}

        <Pressable style={estilos.agregar} onPress={() => setFilas([...filas, filaVacia()])}>
          <Text style={estilos.textoAgregar}>＋ Agregar otro registro</Text>
        </Pressable>

        {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

        <Pressable
          style={[estilos.boton, (guardando || total === 0) && estilos.botonDesactivado]}
          onPress={guardar}
          disabled={guardando || total === 0}
        >
          {guardando ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={estilos.textoBoton}>
              {`Agregar ${total} ${total === 1 ? 'registro' : 'registros'} al historial`}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  intro: { color: colores.textoSecundario, fontSize: 15, lineHeight: 21, marginBottom: espacio.m },
  vacio: {
    backgroundColor: colores.avisoClaro,
    borderRadius: radio.m,
    padding: espacio.m,
    marginBottom: espacio.m,
  },
  vacioTexto: { color: colores.aviso, fontWeight: '600' },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.m,
    padding: espacio.l,
    marginBottom: espacio.m,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tarjetaError: { borderColor: colores.peligro },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: espacio.s },
  numero: { fontWeight: '700', fontSize: 16, color: colores.texto },
  quitar: { color: colores.peligro, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: espacio.xs },
  chip: {
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: radio.total,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipActivo: { backgroundColor: colores.primario },
  textoChip: { color: colores.primario, fontWeight: '600' },
  etiqueta: { fontSize: 14, fontWeight: '600', color: colores.texto, marginTop: espacio.m, marginBottom: espacio.xs },
  input: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.m,
    padding: 12,
    fontSize: 15,
    color: colores.texto,
    backgroundColor: colores.superficie,
  },
  inputError: { borderColor: colores.peligro },
  errorCampo: { color: colores.peligro, fontSize: 13, marginTop: espacio.xs },
  espacioFecha: { marginTop: espacio.m },
  agregar: { padding: 14, alignItems: 'center' },
  textoAgregar: { color: colores.primario, fontWeight: '600', fontSize: 16 },
  errorGeneral: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center' },
  boton: { backgroundColor: colores.primario, borderRadius: radio.m, padding: 16, alignItems: 'center' },
  botonDesactivado: { opacity: 0.5 },
  textoBoton: { color: '#fff', fontWeight: '600', fontSize: 16 },
});