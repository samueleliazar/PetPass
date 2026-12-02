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
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { api, borrarToken, ErrorApi } from '../api';
import { colores, espacio, radio } from '../tema';
import { CampoFecha } from '../componentes/CampoFecha';
import { validarNombre, validarFechaNacimiento } from '../validaciones';

type Raza = { _id: string; nombre: string };
type Campo = 'nombre' | 'raza' | 'fecha';

type Ficha = {
  _id: string;
  nombre: string;
  especie: string;
  id_raza: { _id: string; nombre: string } | null;
  fecha_nacimiento: string;
  alergias: string[];
  condiciones_criticas: string[];
};

function ordenarRazas(razas: Raza[]) {
  const alFinal = ['Mestizo', 'Desconocida'];
  return [
    ...razas.filter((r) => !alFinal.includes(r.nombre)),
    ...razas.filter((r) => alFinal.includes(r.nombre)),
  ];
}

// Límites del calendario: hoy y hace 30 años
const HOY = new Date();
const HACE_30 = new Date(HOY.getFullYear() - 30, HOY.getMonth(), HOY.getDate());

// Editor de una lista de textos (alergias o condiciones): escribir + Agregar, y tocar para quitar
function EditorLista({
  etiqueta,
  ayuda,
  placeholder,
  valores,
  setValores,
  colorChip,
}: {
  etiqueta: string;
  ayuda: string;
  placeholder: string;
  valores: string[];
  setValores: (v: string[]) => void;
  colorChip: string;
}) {
  const [nuevo, setNuevo] = useState('');

  function agregar() {
    const texto = nuevo.trim();
    if (!texto) return;
    const yaExiste = valores.some((v) => v.toLowerCase() === texto.toLowerCase());
    if (!yaExiste) setValores([...valores, texto]);
    setNuevo('');
  }

  return (
    <>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.ayuda}>{ayuda}</Text>

      {valores.length > 0 && (
        <View style={estilos.grupoChips}>
          {valores.map((v) => (
            <Pressable
              key={v}
              onPress={() => setValores(valores.filter((x) => x !== v))}
              style={[estilos.chipLista, { backgroundColor: colorChip }]}
              accessibilityLabel={`Quitar ${v}`}
            >
              <Text style={estilos.chipListaTexto}>{v}  ✕</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={estilos.filaAgregar}>
        <TextInput
          style={[estilos.input, { flex: 1, marginBottom: 0 }]}
          placeholder={placeholder}
          placeholderTextColor={colores.textoTenue}
          value={nuevo}
          onChangeText={setNuevo}
          onSubmitEditing={agregar}
          returnKeyType="done"
          maxLength={40}
        />
        <Pressable
          style={[estilos.botonAgregar, !nuevo.trim() && estilos.botonDesactivado]}
          onPress={agregar}
          disabled={!nuevo.trim()}
        >
          <Text style={estilos.botonAgregarTexto}>Agregar</Text>
        </Pressable>
      </View>
    </>
  );
}

export default function EditarMascota() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [cargando, setCargando] = useState(true);
  const [nombreOriginal, setNombreOriginal] = useState('');
  const [nombre, setNombre] = useState('');
  const [especies, setEspecies] = useState<string[]>([]);
  const [especie, setEspecie] = useState('');
  const [razas, setRazas] = useState<Raza[]>([]);
  const [idRaza, setIdRaza] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [alergias, setAlergias] = useState<string[]>([]);
  const [condiciones, setCondiciones] = useState<string[]>([]);
  const [cargandoRazas, setCargandoRazas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});

  function limpiar(campo: Campo) {
    setErrores((e) => ({ ...e, [campo]: '' }));
  }

  async function manejarError(e: unknown) {
    if (e instanceof ErrorApi && e.status === 401) {
      await borrarToken();
      router.replace('/login');
      return;
    }
    setError(e instanceof Error ? e.message : 'Ocurrió un error inesperado');
  }

  // Cargar especies y los datos actuales de la mascota
  useEffect(() => {
    Promise.all([api<string[]>('/razas/especies'), api<Ficha>(`/mascotas/${id}`)])
      .then(([listaEspecies, ficha]) => {
        setEspecies(listaEspecies);
        setNombreOriginal(ficha.nombre);
        setNombre(ficha.nombre);
        setEspecie(ficha.especie);
        setIdRaza(ficha.id_raza?._id ?? '');
        setFechaNacimiento(ficha.fecha_nacimiento.slice(0, 10));
        setAlergias(ficha.alergias);
        setCondiciones(ficha.condiciones_criticas);
      })
      .catch(manejarError)
      .finally(() => setCargando(false));
  }, [id]);

  // Cargar las razas de la especie actual
  useEffect(() => {
    if (!especie) return;
    setCargandoRazas(true);
    api<Raza[]>(`/razas?especie=${encodeURIComponent(especie)}`)
      .then((lista) => setRazas(ordenarRazas(lista)))
      .catch(manejarError)
      .finally(() => setCargandoRazas(false));
  }, [especie]);

  // HU06: si cambia la especie, hay que volver a elegir la raza
  function elegirEspecie(e: string) {
    if (e === especie) return;
    setEspecie(e);
    setIdRaza('');
  }

  function validar() {
    const nuevos: Partial<Record<Campo, string>> = {
      nombre: validarNombre(nombre, 'el nombre de tu mascota'),
      raza: idRaza ? '' : 'Elige la raza (cambiaste la especie)',
      fecha: validarFechaNacimiento(fechaNacimiento),
    };
    setErrores(nuevos);
    return Object.values(nuevos).every((m) => !m);
  }

  async function guardar() {
    setError('');
    if (!validar()) {
      setError('Revisa los campos marcados en rojo');
      return;
    }

    setGuardando(true);
    try {
      await api(`/mascotas/${id}`, {
        metodo: 'PATCH',
        cuerpo: {
          nombre: nombre.trim(),
          especie,
          id_raza: idRaza,
          fecha_nacimiento: fechaNacimiento,
          alergias,
          condiciones_criticas: condiciones,
        },
      });
      router.back(); // vuelve a la ficha, que se recarga sola
    } catch (e) {
      await manejarError(e);
    } finally {
      setGuardando(false);
    }
  }

  // HU06: eliminar pide confirmación y borra todo lo asociado
  function confirmarEliminar() {
    Alert.alert(
      `¿Eliminar a ${nombreOriginal}?`,
      'Se borrará su ficha, todo su historial clínico, sus recordatorios y sus reportes de extravío. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await api(`/mascotas/${id}`, { metodo: 'DELETE' });
              // Volver a la lista de mascotas, cerrando la ficha y esta pantalla
              if (router.canDismiss()) router.dismissAll();
              else router.replace('/mascotas');
            } catch (e) {
              await manejarError(e);
            }
          },
        },
      ]
    );
  }

  if (cargando) {
    return <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 40 }} />;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.superficie }} behavior="padding">
      <Stack.Screen options={{ title: `Editar a ${nombreOriginal}` }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        <Text style={estilos.etiqueta}>Nombre</Text>
        <TextInput
          style={[estilos.input, !!errores.nombre && estilos.inputError]}
          value={nombre}
          onChangeText={(t) => {
            setNombre(t);
            limpiar('nombre');
          }}
          maxLength={40}
        />
        {errores.nombre ? <Text style={estilos.errorCampo}>{errores.nombre}</Text> : null}

        <Text style={estilos.etiqueta}>Especie</Text>
        <View style={estilos.grupoChips}>
          {especies.map((e) => (
            <Pressable
              key={e}
              onPress={() => elegirEspecie(e)}
              style={[estilos.chip, especie === e && estilos.chipActivo]}
            >
              <Text style={[estilos.chipTexto, especie === e && estilos.chipTextoActivo]}>{e}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={estilos.etiqueta}>Raza</Text>
        {cargandoRazas ? (
          <ActivityIndicator color={colores.primario} style={{ alignSelf: 'flex-start', marginBottom: espacio.l }} />
        ) : (
          <View style={estilos.grupoChips}>
            {razas.map((r) => (
              <Pressable
                key={r._id}
                onPress={() => {
                  setIdRaza(r._id);
                  limpiar('raza');
                }}
                style={[estilos.chip, idRaza === r._id && estilos.chipActivo]}
              >
                <Text style={[estilos.chipTexto, idRaza === r._id && estilos.chipTextoActivo]}>{r.nombre}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {errores.raza ? <Text style={estilos.errorCampo}>{errores.raza}</Text> : null}

        <CampoFecha
          etiqueta="Fecha de nacimiento"
          valor={fechaNacimiento}
          onCambiar={(v) => {
            setFechaNacimiento(v);
            limpiar('fecha');
          }}
          minimo={HACE_30}
          maximo={HOY}
          error={errores.fecha}
          ruedas
        />

        {/* HU08: condiciones críticas y alergias (van en la ficha principal) */}
        <EditorLista
          etiqueta="⚠️ Condiciones críticas"
          ayuda="Siempre se muestran en la ficha de emergencia. Toca una para quitarla."
          placeholder="Ej: Epilepsia"
          valores={condiciones}
          setValores={setCondiciones}
          colorChip="#e65100"
        />
        <View style={{ height: espacio.l }} />
        <EditorLista
          etiqueta="Alergias"
          ayuda="Toca una para quitarla."
          placeholder="Ej: Penicilina"
          valores={alergias}
          setValores={setAlergias}
          colorChip={colores.aviso}
        />

        {error ? <Text style={estilos.error}>{error}</Text> : null}

        <Pressable
          style={[estilos.boton, guardando && estilos.botonDesactivado, { marginTop: espacio.xl }]}
          onPress={guardar}
          disabled={guardando}
        >
          {guardando ? <ActivityIndicator color="#fff" /> : <Text style={estilos.textoBoton}>Guardar cambios</Text>}
        </Pressable>

        <Pressable style={estilos.botonEliminar} onPress={confirmarEliminar}>
          <Text style={estilos.botonEliminarTexto}>Eliminar mascota</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  contenedor: { padding: espacio.xl, paddingBottom: 48 },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.s },
  ayuda: { color: colores.textoSecundario, marginBottom: espacio.s, fontSize: 13 },
  input: {
    borderWidth: 1, borderColor: colores.borde, borderRadius: radio.m, padding: 14,
    fontSize: 16, marginBottom: espacio.l, color: colores.texto,
  },
  inputError: { borderColor: colores.peligro, marginBottom: 6 },
  errorCampo: { color: colores.peligro, fontSize: 13, marginTop: -2, marginBottom: espacio.l },
  grupoChips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: espacio.s },
  chip: {
    borderWidth: 1, borderColor: colores.primario, borderRadius: radio.total,
    paddingHorizontal: 14, paddingVertical: 7, marginRight: espacio.s, marginBottom: espacio.s,
  },
  chipActivo: { backgroundColor: colores.primario },
  chipTexto: { color: colores.primario },
  chipTextoActivo: { color: '#fff' },
  chipLista: {
    borderRadius: radio.total, paddingHorizontal: 12, paddingVertical: 7,
    marginRight: espacio.s, marginBottom: espacio.s,
  },
  chipListaTexto: { color: '#fff', fontWeight: '600' },
  filaAgregar: { flexDirection: 'row', alignItems: 'center' },
  botonAgregar: {
    marginLeft: espacio.s, backgroundColor: colores.primario, borderRadius: radio.m,
    paddingHorizontal: 14, paddingVertical: 14,
  },
  botonAgregarTexto: { color: '#fff', fontWeight: '600' },
  error: { color: colores.peligro, marginTop: espacio.l, textAlign: 'center', fontWeight: '600' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.5 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '700' },
  botonEliminar: {
    marginTop: espacio.l, padding: 16, borderRadius: radio.m, alignItems: 'center',
    borderWidth: 1, borderColor: colores.peligro,
  },
  botonEliminarTexto: { color: colores.peligro, fontSize: 16, fontWeight: '600' },
});