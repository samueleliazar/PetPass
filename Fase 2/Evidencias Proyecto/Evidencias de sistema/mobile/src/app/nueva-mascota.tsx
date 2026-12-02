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
import { colores, espacio, radio } from '../tema';
import { CampoFecha } from '../componentes/CampoFecha';
import { validarNombre, validarFechaNacimiento, validarPeso, pesoANumero } from '../validaciones';

type Raza = { _id: string; nombre: string };
type Campo = 'nombre' | 'especie' | 'raza' | 'fecha' | 'peso';

// Mestizo y Desconocida al final de la lista, el resto en orden alfabético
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

export default function NuevaMascota() {
  const [nombre, setNombre] = useState('');
  const [especies, setEspecies] = useState<string[]>([]);
  const [especie, setEspecie] = useState('');
  const [razas, setRazas] = useState<Raza[]>([]);
  const [idRaza, setIdRaza] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [peso, setPeso] = useState('');
  const [cargandoRazas, setCargandoRazas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(''); // error general (por ejemplo, del servidor)
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({}); // error de cada campo

  // Al corregir un campo, su mensaje de error desaparece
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

  // Lista cerrada de especies (una vez)
  useEffect(() => {
    api<string[]>('/razas/especies').then(setEspecies).catch(manejarError);
  }, []);

  // Cada vez que cambia la especie: se borra la raza elegida y se cargan las de esa especie
  useEffect(() => {
    setIdRaza('');
    if (!especie) {
      setRazas([]);
      return;
    }
    setCargandoRazas(true);
    api<Raza[]>(`/razas?especie=${encodeURIComponent(especie)}`)
      .then((lista) => setRazas(ordenarRazas(lista)))
      .catch(manejarError)
      .finally(() => setCargandoRazas(false));
  }, [especie]);

  function validar() {
    const nuevos: Partial<Record<Campo, string>> = {
      nombre: validarNombre(nombre, 'el nombre de tu mascota'),
      especie: especie ? '' : 'Elige la especie',
      raza: idRaza ? '' : 'Elige la raza',
      fecha: validarFechaNacimiento(fechaNacimiento),
      peso: validarPeso(peso),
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
      const pesoNumero = pesoANumero(peso);
      const creada = await api<{ _id: string }>('/mascotas', {
        metodo: 'POST',
        cuerpo: {
          nombre: nombre.trim(),
          especie,
          id_raza: idRaza,
          fecha_nacimiento: fechaNacimiento,
          ...(pesoNumero != null ? { peso_actual: pesoNumero } : {}),
        },
      });
      // Abrir la ficha de la mascota recién creada (reemplaza este formulario)
      router.replace({ pathname: '/mascota/[id]', params: { id: creada._id } });
    } catch (e) {
      await manejarError(e);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.superficie }} behavior="padding">
      <Stack.Screen options={{ title: 'Nueva mascota' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        <Text style={estilos.etiqueta}>Nombre</Text>
        <TextInput
          style={[estilos.input, !!errores.nombre && estilos.inputError]}
          placeholder="Ej: Rocky"
          placeholderTextColor={colores.textoTenue}
          value={nombre}
          onChangeText={(t) => {
            setNombre(t);
            limpiar('nombre');
          }}
          maxLength={40}
        />
        {errores.nombre ? <Text style={estilos.errorCampo}>{errores.nombre}</Text> : null}

        {/* HU05: especie desde lista cerrada */}
        <Text style={estilos.etiqueta}>Especie</Text>
        <View style={estilos.grupoChips}>
          {especies.map((e) => (
            <Pressable
              key={e}
              onPress={() => {
                setEspecie(e);
                limpiar('especie');
              }}
              style={[estilos.chip, especie === e && estilos.chipActivo]}
            >
              <Text style={[estilos.chipTexto, especie === e && estilos.chipTextoActivo]}>{e}</Text>
            </Pressable>
          ))}
        </View>
        {errores.especie ? <Text style={estilos.errorCampo}>{errores.especie}</Text> : null}

        {/* HU05: raza filtrada por la especie elegida */}
        <Text style={estilos.etiqueta}>Raza</Text>
        {!especie ? (
          <Text style={estilos.ayuda}>Primero elige la especie</Text>
        ) : cargandoRazas ? (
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
          textoVacio="Elegir fecha"
          ruedas={true}
        />

        <Text style={estilos.etiqueta}>Peso en kg (opcional)</Text>
        <TextInput
          style={[estilos.input, !!errores.peso && estilos.inputError]}
          placeholder="Ej: 8,5"
          placeholderTextColor={colores.textoTenue}
          value={peso}
          onChangeText={(t) => {
            setPeso(t);
            limpiar('peso');
          }}
          keyboardType="decimal-pad"
          maxLength={6}
        />
        {errores.peso ? <Text style={estilos.errorCampo}>{errores.peso}</Text> : null}

        {error ? <Text style={estilos.error}>{error}</Text> : null}

        <Pressable
          style={[estilos.boton, guardando && estilos.botonDesactivado]}
          onPress={guardar}
          disabled={guardando}
        >
          {guardando ? <ActivityIndicator color="#fff" /> : <Text style={estilos.textoBoton}>Guardar mascota</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  contenedor: { padding: espacio.xl, paddingBottom: 48 },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.s },
  ayuda: { color: colores.textoTenue, marginBottom: espacio.l },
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
  error: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center', fontWeight: '600' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.6 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '700' },
});