import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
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
import { CampoFecha, aFecha, aTexto } from '../componentes/CampoFecha';
import {
  validarNombre,
  validarFechaPasada,
  validarPeso,
  validarPosterior,
  pesoANumero,
} from '../validaciones';

const TIPOS = ['Vacuna', 'Tratamiento', 'Receta', 'Control', 'Peso'] as const;
type Tipo = (typeof TIPOS)[number];
type CampoError = 'nombre' | 'fecha' | 'peso' | 'proxima';

const EJEMPLO_NOMBRE: Record<Tipo, string> = {
  Vacuna: 'Ej: Antirrábica',
  Tratamiento: 'Ej: Antiparasitario',
  Receta: 'Ej: Amoxicilina',
  Control: 'Ej: Control anual',
  Peso: '',
};

// Límites del calendario de la fecha del registro: hoy y hace 30 años
const HOY = new Date();
const HACE_30 = new Date(HOY.getFullYear() - 30, HOY.getMonth(), HOY.getDate());

// Una etiqueta + un campo de texto + su mensaje de error, para no repetir lo mismo en cada campo
function Campo({ etiqueta, error, ...props }: { etiqueta: string; error?: string } & TextInputProps) {
  return (
    <>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        style={[estilos.input, !!error && estilos.inputError, props.multiline && { minHeight: 90 }]}
        placeholderTextColor={colores.textoTenue}
        {...props}
      />
      {error ? <Text style={estilos.errorCampo}>{error}</Text> : null}
    </>
  );
}

export default function NuevoEvento() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tipo, setTipo] = useState<Tipo>('Vacuna');
  const [nombre, setNombre] = useState('');
  const [fecha, setFecha] = useState(aTexto(HOY));
  const [dosis, setDosis] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [vetNombre, setVetNombre] = useState('');
  const [vetClinica, setVetClinica] = useState('');
  const [proxima, setProxima] = useState('');
  const [peso, setPeso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errores, setErrores] = useState<Partial<Record<CampoError, string>>>({});

  const esPeso = tipo === 'Peso';
  const llevaDosis = tipo === 'Vacuna' || tipo === 'Tratamiento' || tipo === 'Receta';

  // La próxima fecha solo puede ser desde el día siguiente al del registro
  const base = aFecha(fecha) ?? HOY;
  const minimoProxima = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1);
  const conRecordatorio = !esPeso && proxima !== '' && proxima > aTexto(HOY);

  function limpiar(campo: CampoError) {
    setErrores((e) => ({ ...e, [campo]: '' }));
  }

  function validar() {
    const nuevos: Partial<Record<CampoError, string>> = {
      nombre: esPeso ? '' : validarNombre(nombre, 'el nombre del registro', 60),
      fecha: validarFechaPasada(fecha, 'la fecha'),
      peso: esPeso ? validarPeso(peso, false) : '',
      proxima: esPeso
        ? ''
        : validarPosterior(proxima, fecha, 'La próxima fecha debe ser posterior a la fecha del registro'),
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

    // Solo enviamos los campos que corresponden al tipo y que el usuario llenó
    const cuerpo: Record<string, unknown> = { tipo_registro: tipo, fecha_evento: fecha };
    if (esPeso) {
      cuerpo.peso_kg = pesoANumero(peso);
    } else {
      cuerpo.nombre = nombre.trim();
      if (llevaDosis && dosis.trim()) cuerpo.dosis = dosis.trim();
      if (descripcion.trim()) cuerpo.descripcion = descripcion.trim();
      if (vetNombre.trim() || vetClinica.trim()) {
        cuerpo.veterinario = {
          ...(vetNombre.trim() ? { nombre: vetNombre.trim() } : {}),
          ...(vetClinica.trim() ? { clinica: vetClinica.trim() } : {}),
        };
      }
      if (proxima) cuerpo.fecha_proxima_dosis = proxima;
    }

    setGuardando(true);
    try {
      await api(`/mascotas/${id}/eventos`, { metodo: 'POST', cuerpo });

      // Si tiene próxima fecha y es futura, el backend creó un recordatorio (HU15)
      Alert.alert(
        'Registro guardado',
        conRecordatorio ? 'Te avisaremos 48 horas antes de la próxima fecha.' : undefined,
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) {
        await borrarToken();
        router.replace('/login');
        return;
      }
      setError(e instanceof Error ? e.message : 'Ocurrió un error inesperado');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.superficie }} behavior="padding">
      <Stack.Screen options={{ title: 'Nuevo registro' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        <Text style={estilos.etiqueta}>Tipo de registro</Text>
        <View style={estilos.grupoChips}>
          {TIPOS.map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                setTipo(t);
                setError('');
                setErrores({});
              }}
              style={[estilos.chip, tipo === t && estilos.chipActivo]}
            >
              <Text style={[estilos.chipTexto, tipo === t && estilos.chipTextoActivo]}>{t}</Text>
            </Pressable>
          ))}
        </View>

        {!esPeso && (
          <Campo
            etiqueta="Nombre"
            placeholder={EJEMPLO_NOMBRE[tipo]}
            value={nombre}
            onChangeText={(t) => {
              setNombre(t);
              limpiar('nombre');
            }}
            maxLength={60}
            error={errores.nombre}
          />
        )}

        <CampoFecha
          etiqueta={esPeso ? 'Fecha del pesaje' : 'Fecha de aplicación o atención'}
          valor={fecha}
          onCambiar={(v) => {
            setFecha(v);
            limpiar('fecha');
            limpiar('proxima');
          }}
          minimo={HACE_30}
          maximo={HOY}
          error={errores.fecha}
        />

        {esPeso ? (
          <Campo
            etiqueta="Peso en kg"
            placeholder="Ej: 8,5"
            value={peso}
            onChangeText={(t) => {
              setPeso(t);
              limpiar('peso');
            }}
            keyboardType="decimal-pad"
            maxLength={6}
            error={errores.peso}
          />
        ) : (
          <>
            {llevaDosis && (
              <Campo
                etiqueta="Dosis (opcional)"
                placeholder="Ej: 1 ml"
                value={dosis}
                onChangeText={setDosis}
                maxLength={40}
              />
            )}
            <Campo
              etiqueta="Veterinario (opcional)"
              placeholder="Ej: Dra. Pérez"
              value={vetNombre}
              onChangeText={setVetNombre}
              maxLength={60}
            />
            <Campo
              etiqueta="Clínica (opcional)"
              placeholder="Ej: Clínica Vet Sur"
              value={vetClinica}
              onChangeText={setVetClinica}
              maxLength={60}
            />
            <Campo
              etiqueta="Descripción (opcional)"
              placeholder="Indicaciones, observaciones..."
              value={descripcion}
              onChangeText={setDescripcion}
              multiline
              maxLength={300}
            />
            <CampoFecha
              etiqueta={tipo === 'Control' ? 'Próximo control' : 'Próxima dosis'}
              valor={proxima}
              onCambiar={(v) => {
                setProxima(v);
                limpiar('proxima');
              }}
              minimo={minimoProxima}
              error={errores.proxima}
              opcional
              textoVacio="Sin próxima fecha"
            />
            {conRecordatorio && (
              <Text style={estilos.aviso}>🔔 Te enviaremos un recordatorio 48 horas antes.</Text>
            )}
          </>
        )}

        {error ? <Text style={estilos.error}>{error}</Text> : null}

        <Pressable
          style={[estilos.boton, guardando && estilos.botonDesactivado]}
          onPress={guardar}
          disabled={guardando}
        >
          {guardando ? <ActivityIndicator color="#fff" /> : <Text style={estilos.textoBoton}>Guardar registro</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  contenedor: { padding: espacio.xl, paddingBottom: 48 },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.s },
  input: {
    borderWidth: 1, borderColor: colores.borde, borderRadius: radio.m, padding: 14,
    fontSize: 16, marginBottom: espacio.l, color: colores.texto, textAlignVertical: 'top',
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
  aviso: {
    backgroundColor: colores.primarioClaro, color: colores.primarioOscuro, borderRadius: radio.m,
    padding: espacio.m, marginTop: -espacio.s, marginBottom: espacio.l, fontSize: 14, overflow: 'hidden',
  },
  error: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center', fontWeight: '600' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.6 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '700' },
});