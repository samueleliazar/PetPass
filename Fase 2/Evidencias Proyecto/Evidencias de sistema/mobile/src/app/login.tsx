import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Image,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, guardarToken } from '../api';
import { colores, espacio, radio } from '../tema';

type RespuestaLogin = {
  token: string;
  tutor: { id: string; nombre_completo: string; email: string };
};

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const insets = useSafeAreaInsets();

  const completo = email.trim() !== '' && password !== '';

  async function iniciarSesion() {
    if (!FORMATO_CORREO.test(email.trim())) {
      setError('Ingresa un correo válido (ejemplo: nombre@correo.cl)');
      return;
    }
    setError('');
    setCargando(true);
    try {
      const respuesta = await api<RespuestaLogin>('/auth/login', {
        metodo: 'POST',
        cuerpo: { email: email.trim(), password },
      });
      await guardarToken(respuesta.token);
      router.replace('/mascotas'); // replace: no se puede "volver atrás" al login
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ocurrió un error inesperado');
    } finally {
      setCargando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={estilos.contenedor} behavior="padding">
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        {/* Portada: ícono de la app, nombre y lema */}
        <View style={[estilos.portada, { paddingTop: insets.top + espacio.xxl }]}>
          <Image source={require('../../assets/images/icon.png')} style={estilos.logo} />
          <Text style={estilos.titulo}>PetPass</Text>
          <Text style={estilos.subtitulo}>La ficha médica de tu mascota</Text>
        </View>

        {/* Formulario */}
        <View style={[estilos.formulario, { paddingBottom: insets.bottom + espacio.xl }]}>
          <Text style={estilos.bienvenida}>Inicia sesión</Text>

          <Text style={estilos.etiqueta}>Correo</Text>
          <TextInput
            style={estilos.input}
            placeholder="nombre@correo.cl"
            placeholderTextColor={colores.textoTenue}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />

          <Text style={estilos.etiqueta}>Contraseña</Text>
          <View style={estilos.campoClave}>
            <TextInput
              style={estilos.inputClave}
              placeholder="Tu contraseña"
              placeholderTextColor={colores.textoTenue}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!verClave}
              autoCapitalize="none"
            />
            <Pressable
              onPress={() => setVerClave((v) => !v)}
              hitSlop={10}
              accessibilityLabel={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              <Text style={estilos.verClave}>{verClave ? 'Ocultar' : 'Mostrar'}</Text>
            </Pressable>
          </View>

          {error ? <Text style={estilos.error}>{error}</Text> : null}

          <Pressable
            style={[estilos.boton, (cargando || !completo) && estilos.botonDesactivado]}
            onPress={iniciarSesion}
            disabled={cargando || !completo}
          >
            {cargando ? <ActivityIndicator color="#fff" /> : <Text style={estilos.textoBoton}>Iniciar sesión</Text>}
          </Pressable>

          <Pressable onPress={() => router.push('/recuperar')} style={estilos.enlaceCaja} hitSlop={6}>
            <Text style={estilos.enlace}>¿Olvidaste tu contraseña?</Text>
          </Pressable>

          <View style={estilos.separador} />

          <Pressable onPress={() => router.push('/registro')} style={estilos.enlaceCaja} hitSlop={6}>
            <Text style={estilos.textoRegistro}>
              ¿No tienes cuenta? <Text style={estilos.enlace}>Crear una</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: colores.primario },

  portada: { alignItems: 'center', paddingBottom: espacio.xxl + espacio.m, paddingHorizontal: espacio.xl },
  logo: { width: 96, height: 96, borderRadius: 24, borderWidth: 3, borderColor: '#fff', marginBottom: espacio.m },
  titulo: { fontSize: 34, fontWeight: '800', color: '#fff' },
  subtitulo: { fontSize: 16, color: colores.primarioClaro, marginTop: 4 },

  formulario: {
    flex: 1,
    backgroundColor: colores.superficie,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: espacio.xl,
    paddingTop: espacio.xl,
  },
  bienvenida: { fontSize: 22, fontWeight: '700', color: colores.texto, marginBottom: espacio.l },
  etiqueta: { fontSize: 14, fontWeight: '600', color: colores.texto, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: colores.borde, borderRadius: radio.m, padding: 14,
    fontSize: 16, marginBottom: espacio.l, color: colores.texto,
  },
  campoClave: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colores.borde,
    borderRadius: radio.m, paddingRight: 14, marginBottom: espacio.l,
  },
  inputClave: { flex: 1, padding: 14, fontSize: 16, color: colores.texto },
  verClave: { color: colores.primario, fontWeight: '600', fontSize: 14 },

  error: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.5 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '700' },

  enlaceCaja: { marginTop: espacio.l, alignItems: 'center' },
  enlace: { color: colores.primario, fontWeight: '700', fontSize: 15 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colores.borde, marginTop: espacio.l },
  textoRegistro: { color: colores.textoSecundario, fontSize: 15 },
});