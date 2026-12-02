import { useState, type ReactNode } from 'react';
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
import { api, guardarToken, ErrorApi } from '../api';
import {
  limpiarTelefono,
  validarClave,
  validarCorreo,
  validarNombre,
  validarTelefono,
} from '../validaciones';
import { colores, espacio, radio } from '../tema';

type RespuestaLogin = { token: string };
type Campo = 'nombre' | 'email' | 'telefono' | 'password' | 'confirmacion';

const MAX_NOMBRE = 60;

// Etiqueta + campo + error (o ayuda) debajo
function Grupo({
  etiqueta,
  error,
  ayuda,
  accion,
  children,
}: {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={estilos.grupo}>
      <View style={estilos.filaEtiqueta}>
        <Text style={estilos.etiqueta}>{etiqueta}</Text>
        {accion}
      </View>
      {children}
      {error ? (
        <Text style={estilos.errorCampo}>{error}</Text>
      ) : ayuda ? (
        <Text style={estilos.ayuda}>{ayuda}</Text>
      ) : null}
    </View>
  );
}

export default function Registro() {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('+569');
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [cargando, setCargando] = useState(false);

  function limpiar(campo: Campo) {
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
    setErrorGeneral('');
  }

  // Validaciones en el teléfono (el backend vuelve a validar todo)
  function validar() {
    const e: Partial<Record<Campo, string>> = {};

    const errNombre = validarNombre(nombre, 'tu nombre', MAX_NOMBRE);
    if (errNombre) e.nombre = errNombre;
    else if (!nombre.trim().includes(' ')) e.nombre = 'Escribe tu nombre y apellido';

    const errCorreo = validarCorreo(email);
    if (errCorreo) e.email = errCorreo;

    const errTelefono = validarTelefono(telefono);
    if (errTelefono) e.telefono = errTelefono;

    const errClave = validarClave(password);
    if (errClave) e.password = errClave;

    if (!confirmacion) e.confirmacion = 'Repite la contraseña';
    else if (password !== confirmacion) e.confirmacion = 'Las contraseñas no coinciden';

    setErrores(e);
    const ok = Object.keys(e).length === 0;
    setErrorGeneral(ok ? '' : 'Revisa los campos marcados en rojo');
    return ok;
  }

  async function crearCuenta() {
    if (!validar()) return;

    setCargando(true);
    try {
      const datos = {
        nombre_completo: nombre.trim(),
        email: email.trim().toLowerCase(),
        telefono: limpiarTelefono(telefono), // "+569 1234 5678" → "+56912345678"
        password,
      };

      // 1) Crear la cuenta (HU01)
      await api('/auth/registro', { metodo: 'POST', cuerpo: datos });

      // 2) Iniciar sesión automáticamente con los mismos datos
      const sesion = await api<RespuestaLogin>('/auth/login', {
        metodo: 'POST',
        cuerpo: { email: datos.email, password },
      });
      await guardarToken(sesion.token);

      // 3) Ir a la lista, sacando el login y el registro del historial
      if (router.canDismiss()) router.dismissAll();
      router.replace('/mascotas');
    } catch (e) {
      // 409 = el correo ya tiene una cuenta: lo mostramos bajo el campo del correo
      if (e instanceof ErrorApi && e.status === 409) {
        setErrores((prev) => ({ ...prev, email: e.message }));
        setErrorGeneral('');
      } else {
        setErrorGeneral(e instanceof Error ? e.message : 'Ocurrió un error inesperado');
      }
    } finally {
      setCargando(false);
    }
  }

  const botonVer = (
    <Pressable onPress={() => setVerClave((v) => !v)} hitSlop={8}>
      <Text style={estilos.enlace}>{verClave ? 'Ocultar' : 'Mostrar'}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ title: 'Crear cuenta' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        <Text style={estilos.subtitulo}>
          Tus datos de contacto se usarán para que puedan ubicarte si tu mascota se pierde.
        </Text>

        <Grupo etiqueta="Nombre y apellido" error={errores.nombre}>
          <TextInput
            style={[estilos.input, !!errores.nombre && estilos.inputError]}
            placeholder="Ej: Ana Pérez"
            placeholderTextColor={colores.textoTenue}
            value={nombre}
            onChangeText={(v) => {
              setNombre(v);
              limpiar('nombre');
            }}
            autoComplete="name"
            autoCapitalize="words"
            maxLength={MAX_NOMBRE}
          />
        </Grupo>

        <Grupo etiqueta="Correo" error={errores.email}>
          <TextInput
            style={[estilos.input, !!errores.email && estilos.inputError]}
            placeholder="Ej: ana@correo.cl"
            placeholderTextColor={colores.textoTenue}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              limpiar('email');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            maxLength={100}
          />
        </Grupo>

        <Grupo
          etiqueta="Celular"
          error={errores.telefono}
          ayuda="Agrega los 8 números después de +569."
        >
          <TextInput
            style={[estilos.input, !!errores.telefono && estilos.inputError]}
            placeholder="+56912345678"
            placeholderTextColor={colores.textoTenue}
            value={telefono}
            onChangeText={(v) => {
              setTelefono(v);
              limpiar('telefono');
            }}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={16}
          />
        </Grupo>

        <Grupo
          etiqueta="Contraseña"
          error={errores.password}
          ayuda="Mínimo 8 caracteres."
          accion={botonVer}
        >
          <TextInput
            style={[estilos.input, !!errores.password && estilos.inputError]}
            placeholder="Mínimo 8 caracteres"
            placeholderTextColor={colores.textoTenue}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              limpiar('password');
            }}
            secureTextEntry={!verClave}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={64}
          />
        </Grupo>

        <Grupo etiqueta="Repite la contraseña" error={errores.confirmacion}>
          <TextInput
            style={[estilos.input, !!errores.confirmacion && estilos.inputError]}
            placeholder="Escríbela otra vez"
            placeholderTextColor={colores.textoTenue}
            value={confirmacion}
            onChangeText={(v) => {
              setConfirmacion(v);
              limpiar('confirmacion');
            }}
            secureTextEntry={!verClave}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={64}
          />
        </Grupo>

        {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

        <Pressable
          style={[estilos.boton, cargando && estilos.botonDesactivado]}
          onPress={crearCuenta}
          disabled={cargando}
        >
          {cargando ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={estilos.textoBoton}>Crear cuenta</Text>
          )}
        </Pressable>

        <Pressable style={estilos.volver} onPress={() => router.back()} hitSlop={8}>
          <Text style={estilos.textoVolver}>
            ¿Ya tienes cuenta? <Text style={estilos.enlace}>Inicia sesión</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.superficie },
  contenedor: { padding: espacio.xl, paddingBottom: 48 },
  subtitulo: { fontSize: 15, color: colores.textoSecundario, marginBottom: espacio.xl },
  grupo: { marginBottom: espacio.l },
  filaEtiqueta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: espacio.s,
  },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto },
  input: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.m,
    padding: 14,
    fontSize: 16,
    color: colores.texto,
    backgroundColor: colores.superficie,
  },
  inputError: { borderColor: colores.peligro },
  errorCampo: { color: colores.peligro, fontSize: 13, marginTop: espacio.xs },
  ayuda: { color: colores.textoTenue, fontSize: 13, marginTop: espacio.xs },
  enlace: { color: colores.primario, fontWeight: '600' },
  errorGeneral: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.6 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '600' },
  volver: { marginTop: espacio.xl, alignItems: 'center' },
  textoVolver: { color: colores.textoSecundario, fontSize: 15 },
});