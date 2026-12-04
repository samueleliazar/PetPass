import { useState, type ComponentProps } from 'react';
import { View, Text, Pressable, StyleSheet, KeyboardAvoidingView, ScrollView, Alert } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, borrarToken, ErrorApi } from '../api';
import { color, espacio, fuente, radio } from '../tema';
import { CampoFecha, aFecha, aTexto } from '../componentes/CampoFecha';
import { Campo } from '../componentes/Campo';
import { Boton } from '../componentes/Boton';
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
type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Lo que ve el tutor en cada tipo (el valor que se envía al backend no cambia)
const INFO_TIPO: Record<Tipo, { texto: string; icono: NombreIcono; nombre: string; ejemplo: string; fecha: string }> = {
  Vacuna: { texto: 'Vacuna', icono: 'needle', nombre: 'Vacuna', ejemplo: 'Ej: Antirrábica', fecha: 'Aplicada el' },
  Tratamiento: { texto: 'Remedio', icono: 'pill', nombre: 'Remedio o tratamiento', ejemplo: 'Ej: Antiparasitario', fecha: 'Inicio' },
  Receta: { texto: 'Receta', icono: 'clipboard-text-outline', nombre: 'Medicamento recetado', ejemplo: 'Ej: Amoxicilina', fecha: 'Recetada el' },
  Control: { texto: 'Control', icono: 'stethoscope', nombre: 'Motivo del control', ejemplo: 'Ej: Control anual', fecha: 'Atendido el' },
  Peso: { texto: 'Peso', icono: 'scale-bathroom', nombre: '', ejemplo: '', fecha: 'Fecha del pesaje' },
};

// Límites del calendario de la fecha del registro: hoy y hace 30 años
const HOY = new Date();
const HACE_30 = new Date(HOY.getFullYear() - 30, HOY.getMonth(), HOY.getDate());

export default function NuevoEvento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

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
  const info = INFO_TIPO[tipo];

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
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ title: 'Registrar' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        {/* Tipo de registro */}
        <View style={estilos.tipos} accessibilityRole="radiogroup" accessibilityLabel="Tipo de registro">
          {TIPOS.map((t) => {
            const activo = tipo === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  setTipo(t);
                  setError('');
                  setErrores({});
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: activo }}
                style={({ pressed }) => [estilos.tipo, activo && estilos.tipoActivo, pressed && { opacity: 0.8 }]}
              >
                <MaterialCommunityIcons
                  name={INFO_TIPO[t].icono}
                  size={24}
                  color={activo ? color.blanco : color.marca}
                />
                <Text style={[estilos.tipoTexto, activo && estilos.tipoTextoActivo]} numberOfLines={1}>
                  {INFO_TIPO[t].texto}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Atajo al OCR */}
        {!esPeso && (
          <Pressable
            style={({ pressed }) => [estilos.ocr, pressed && { opacity: 0.85 }]}
            onPress={() => router.push({ pathname: '/escanear', params: { id } })}
            accessibilityRole="button"
          >
            <View style={estilos.ocrIcono}>
              <MaterialCommunityIcons name="camera-outline" size={26} color={color.blanco} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={estilos.ocrTitulo}>Escanear el carnet</Text>
              <Text style={estilos.ocrTexto}>Toma una foto y completamos los datos por ti</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={24} color={color.marca} />
          </Pressable>
        )}

        <View style={estilos.formulario}>
          {!esPeso && (
            <Campo
              etiqueta={info.nombre}
              placeholder={info.ejemplo}
              value={nombre}
              onChangeText={(t) => {
                setNombre(t);
                limpiar('nombre');
              }}
              maxLength={60}
              error={errores.nombre}
            />
          )}

          {/* Fechas: en 2 columnas cuando hay próxima fecha */}
          <View style={estilos.fila}>
            <View style={estilos.columna}>
              <CampoFecha
                etiqueta={info.fecha}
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
            </View>
            {!esPeso && (
              <View style={estilos.columna}>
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
                  textoVacio="Sin fecha"
                />
              </View>
            )}
          </View>

          {conRecordatorio && (
            <View style={estilos.aviso}>
              <MaterialCommunityIcons name="bell-ring-outline" size={22} color={color.marca} />
              <Text style={estilos.avisoTexto}>Te avisaremos 48 horas antes de la próxima fecha.</Text>
            </View>
          )}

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
                etiqueta="Clínica o veterinaria (opcional)"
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
            </>
          )}
        </View>
      </ScrollView>

      {/* Botón fijo abajo */}
      <View style={[estilos.pie, { paddingBottom: insets.bottom + espacio.m }]}>
        {error ? <Text style={estilos.error}>{error}</Text> : null}
        <Boton
          texto={`Guardar ${info.texto.toLowerCase()}`}
          icono="check"
          onPress={guardar}
          cargando={guardando}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenedor: { paddingHorizontal: espacio.xl, paddingTop: espacio.s, paddingBottom: espacio.xl },

  tipos: { flexDirection: 'row', gap: 6 },
  tipo: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
  },
  tipoActivo: { backgroundColor: color.marca, borderColor: color.marca },
  tipoTexto: { fontFamily: fuente.negrita, fontSize: 12, color: color.textoMedio },
  tipoTextoActivo: { fontFamily: fuente.titulo, color: color.blanco },

  ocr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
    padding: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: color.marca,
    backgroundColor: '#F1F8F1',
    borderRadius: radio.tarjeta,
  },
  ocrIcono: {
    width: 50,
    height: 50,
    borderRadius: radio.medio,
    backgroundColor: color.marca,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ocrTitulo: { fontFamily: fuente.titulo, fontSize: 16, color: color.texto },
  ocrTexto: { fontFamily: fuente.texto, fontSize: 13, lineHeight: 18, color: color.textoMedio },

  formulario: { marginTop: espacio.l },
  fila: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  columna: { flex: 1 },

  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: color.tarjeta,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
    paddingVertical: espacio.m,
    paddingHorizontal: 14,
    marginBottom: espacio.l,
  },
  avisoTexto: { flex: 1, fontFamily: fuente.negrita, fontSize: 14, color: color.texto },

  pie: {
    paddingHorizontal: espacio.xl,
    paddingTop: espacio.m,
    backgroundColor: color.fondo,
    borderTopWidth: 1,
    borderTopColor: color.separador,
  },
  error: {
    fontFamily: fuente.seminegrita,
    color: color.error,
    textAlign: 'center',
    marginBottom: espacio.s,
  },
});