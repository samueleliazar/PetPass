import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, guardarToken } from '../api';
import { color, espacio, fuente } from '../tema';
import { Boton } from '../componentes/Boton';
import { Campo } from '../componentes/Campo';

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

  const botonVerClave = (
    <Pressable
      onPress={() => setVerClave((v) => !v)}
      style={estilos.ojo}
      accessibilityRole="button"
      accessibilityLabel={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
    >
      <MaterialCommunityIcons
        name={verClave ? 'eye-off-outline' : 'eye-outline'}
        size={22}
        color={color.textoSuave}
      />
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        {/* Portada verde: medalla, nombre y lema */}
        <View style={[estilos.portada, { paddingTop: insets.top + 48 }]}>
          <View style={estilos.medalla} accessible accessibilityLabel="Logo de PetScope">
            <MaterialCommunityIcons name="paw" size={54} color={color.marca} />
            <View style={estilos.cruz}>
              <MaterialCommunityIcons name="plus" size={16} color={color.blanco} />
            </View>
          </View>
          <Text style={estilos.titulo}>PetScope</Text>
          <Text style={estilos.lema}>La libreta clínica de tu mascota, con medalla de emergencia.</Text>
        </View>

        {/* Formulario */}
        <View style={estilos.formulario}>
          <Text style={estilos.saludo}>Hola de nuevo</Text>

          <Campo
            etiqueta="Correo"
            placeholder="nombre@correo.cl"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />

          <Campo
            etiqueta="Contraseña"
            placeholder="Tu contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!verClave}
            autoCapitalize="none"
            accion={botonVerClave}
          />

          <Pressable onPress={() => router.push('/recuperar')} style={estilos.olvido} hitSlop={6}>
            <Text style={estilos.enlace}>¿Olvidaste tu contraseña?</Text>
          </Pressable>

          {error ? <Text style={estilos.error}>{error}</Text> : null}

          <Boton texto="Iniciar sesión" onPress={iniciarSesion} cargando={cargando} desactivado={!completo} />
        </View>

        {/* Pie */}
        <Pressable
          onPress={() => router.push('/registro')}
          style={[estilos.pie, { paddingBottom: insets.bottom + espacio.xxl }]}
          hitSlop={6}
        >
          <Text style={estilos.textoPie}>
            ¿Primera vez en PetScope? <Text style={estilos.enlaceFuerte}>Crear cuenta</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },

  portada: {
    backgroundColor: color.marca,
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingBottom: 48,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    gap: 12,
  },
  medalla: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: color.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cruz: {
    position: 'absolute',
    right: 2,
    top: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: color.alerta,
    borderWidth: 3,
    borderColor: color.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { fontFamily: fuente.titulo, fontSize: 38, color: color.blanco, letterSpacing: -0.5 },
  lema: {
    fontFamily: fuente.texto,
    fontSize: 16,
    lineHeight: 22,
    color: color.marcaSuave,
    textAlign: 'center',
    maxWidth: 280,
  },

  formulario: { paddingHorizontal: 28, paddingTop: 32 },
  saludo: { fontFamily: fuente.titulo, fontSize: 24, color: color.texto, marginBottom: espacio.l },
  ojo: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  olvido: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginTop: -espacio.m },
  enlace: { fontFamily: fuente.negrita, fontSize: 14, color: color.marca },
  error: {
    fontFamily: fuente.seminegrita,
    color: color.error,
    textAlign: 'center',
    marginBottom: espacio.m,
  },

  pie: { marginTop: 'auto', alignItems: 'center', paddingTop: espacio.xl },
  textoPie: { fontFamily: fuente.texto, fontSize: 15, color: color.textoSuave },
  enlaceFuerte: { fontFamily: fuente.titulo, color: color.marca },
});