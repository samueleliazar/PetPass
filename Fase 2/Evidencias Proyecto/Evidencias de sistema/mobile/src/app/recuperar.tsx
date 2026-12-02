import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import { api } from '../api';
import { validarCorreo } from '../validaciones';
import { colores, espacio, radio } from '../tema';

export default function Recuperar() {
  const [email, setEmail] = useState('');
  const [errorCorreo, setErrorCorreo] = useState('');
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function enviar() {
    const problema = validarCorreo(email);
    if (problema) {
      setErrorCorreo(problema);
      return;
    }

    setErrorGeneral('');
    setEnviando(true);
    try {
      await api('/auth/recuperar', {
        metodo: 'POST',
        cuerpo: { email: email.trim().toLowerCase() },
      });
      setEnviado(true);
    } catch (e) {
      setErrorGeneral(e instanceof Error ? e.message : 'No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  }

  if (enviado) {
    return (
      <View style={estilos.fondo}>
        <View style={estilos.tarjeta}>
          <Text style={estilos.titulo}>📧 Revisa tu correo</Text>
          <Text style={estilos.texto}>
            Si {email.trim().toLowerCase()} está registrado, te enviamos un enlace para crear una
            nueva contraseña. Vence en 30 minutos.
          </Text>
          <Text style={estilos.texto}>Después de cambiarla, vuelve aquí e inicia sesión.</Text>
          <Pressable style={estilos.boton} onPress={() => router.back()}>
            <Text style={estilos.textoBoton}>Volver al inicio de sesión</Text>
          </Pressable>
          <Pressable style={estilos.enlace} onPress={() => setEnviado(false)} hitSlop={8}>
            <Text style={estilos.textoEnlace}>
              ¿No te llegó? Revisa la carpeta de spam o <Text style={estilos.enlaceVerde}>envíalo de nuevo</Text>
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView style={estilos.fondo} keyboardShouldPersistTaps="handled">
        <View style={estilos.tarjeta}>
          <Text style={estilos.titulo}>¿Olvidaste tu contraseña?</Text>
          <Text style={estilos.texto}>
            Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva.
          </Text>

          <Text style={estilos.etiqueta}>Correo</Text>
          <TextInput
            style={[estilos.input, !!errorCorreo && estilos.inputError]}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setErrorCorreo('');
              setErrorGeneral('');
            }}
            placeholder="tucorreo@ejemplo.com"
            placeholderTextColor={colores.textoTenue}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={100}
          />
          {errorCorreo ? <Text style={estilos.errorCampo}>{errorCorreo}</Text> : null}

          {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

          <Pressable
            style={[estilos.boton, enviando && estilos.botonDesactivado]}
            onPress={enviar}
            disabled={enviando}
          >
            {enviando ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={estilos.textoBoton}>Enviar enlace</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo, padding: espacio.l },
  tarjeta: { backgroundColor: colores.superficie, borderRadius: radio.l, padding: espacio.xl },
  titulo: { fontSize: 20, fontWeight: '700', color: colores.texto, marginBottom: espacio.s },
  texto: { fontSize: 15, color: colores.textoSecundario, marginBottom: espacio.m, lineHeight: 21 },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginTop: espacio.xs, marginBottom: espacio.s },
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
  errorGeneral: { color: colores.peligro, marginTop: espacio.m, textAlign: 'center' },
  boton: {
    backgroundColor: colores.primario,
    borderRadius: radio.m,
    padding: 16,
    alignItems: 'center',
    marginTop: espacio.l,
  },
  botonDesactivado: { opacity: 0.6 },
  textoBoton: { color: '#fff', fontWeight: '600', fontSize: 16 },
  enlace: { marginTop: espacio.l, alignItems: 'center' },
  textoEnlace: { color: colores.textoSecundario, fontSize: 14, textAlign: 'center' },
  enlaceVerde: { color: colores.primario, fontWeight: '600' },
});