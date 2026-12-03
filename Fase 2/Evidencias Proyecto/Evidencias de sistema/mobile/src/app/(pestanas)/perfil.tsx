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
import { Stack, router } from 'expo-router';
import { api, borrarToken, ErrorApi } from '../../api';
import { quitarPush } from '../../push';
import { limpiarTelefono, validarTelefono } from '../../validaciones';
import { colores, espacio, radio } from '../../tema';

type Perfil = {
  nombre_completo: string;
  email: string;
  telefono: string;
  contacto_alterno?: string;
};

type Campo = 'telefono' | 'alterno';

export default function PantallaPerfil() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [telefono, setTelefono] = useState('');
  const [contactoAlterno, setContactoAlterno] = useState('');
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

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

  useEffect(() => {
    api<Perfil>('/auth/perfil')
      .then((datos) => {
        setPerfil(datos);
        setTelefono(datos.telefono);
        setContactoAlterno(datos.contacto_alterno ?? '');
      })
      .catch(manejarError)
      .finally(() => setCargando(false));
  }, []);

  // Quitamos espacios: "+569 1234 5678" → "+56912345678"
  const tel = limpiarTelefono(telefono);
  const alterno = limpiarTelefono(contactoAlterno);
  const hayCambios =
    !!perfil && (tel !== perfil.telefono || alterno !== (perfil.contacto_alterno ?? ''));

  // HU04: validación de formato telefónico
  function validar() {
    const e: Partial<Record<Campo, string>> = {};

    const errTel = validarTelefono(tel);
    if (errTel) e.telefono = errTel;

    const errAlterno = validarTelefono(alterno, true); // opcional: vacío = quitarlo
    if (errAlterno) e.alterno = errAlterno;
    else if (alterno && alterno === tel) e.alterno = 'Debe ser distinto de tu celular';

    setErrores(e);
    const ok = Object.keys(e).length === 0;
    setErrorGeneral(ok ? '' : 'Revisa los campos marcados en rojo');
    return ok;
  }

  async function guardar() {
    if (!validar()) return;

    setGuardando(true);
    try {
      // contacto_alterno vacío = quitarlo (el backend lo borra)
      const actualizado = await api<Perfil>('/auth/perfil', {
        metodo: 'PATCH',
        cuerpo: { telefono: tel, contacto_alterno: alterno },
      });
      // HU04: el cambio se refleja de inmediato
      setPerfil(actualizado);
      setTelefono(actualizado.telefono);
      setContactoAlterno(actualizado.contacto_alterno ?? '');
      Alert.alert('Datos actualizados', 'Tus datos de contacto quedaron guardados.');
    } catch (e) {
      await manejarError(e);
    } finally {
      setGuardando(false);
    }
  }

  async function cerrarSesion() {
    setSaliendo(true);
    // HU02: primero se quita el token push, mientras la sesión sigue activa,
    // para que este teléfono deje de recibir avisos de esta cuenta
    await quitarPush();

    try {
      await api<unknown>('/auth/logout', { metodo: 'POST' });
    } catch {
      // Si falla (por ejemplo, sin conexión), igual cerramos la sesión en el teléfono
    }
    await borrarToken();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/login');
  }

  function confirmarCierre() {
    Alert.alert('Cerrar sesión', 'Este teléfono dejará de recibir los avisos de tus mascotas.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: cerrarSesion },
    ]);
  }

  if (cargando) {
    return <ActivityIndicator size="large" color={colores.primario} style={{ marginTop: 40 }} />;
  }

  const inicial = perfil?.nombre_completo.trim().charAt(0).toUpperCase() || '?';

  return (
    <KeyboardAvoidingView style={estilos.pantalla} behavior="padding">
      <Stack.Screen options={{ title: 'Mi perfil' }} />

      <ScrollView contentContainerStyle={estilos.contenedor} keyboardShouldPersistTaps="handled">
        {perfil && (
          <View style={[estilos.tarjeta, estilos.cabecera]}>
            <View style={estilos.avatar}>
              <Text style={estilos.avatarTexto}>{inicial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={estilos.nombre}>{perfil.nombre_completo}</Text>
              <Text style={estilos.detalle}>{perfil.email}</Text>
            </View>
          </View>
        )}

        <View style={estilos.tarjeta}>
          <Text style={estilos.tituloSeccion}>Datos de contacto</Text>
          <Text style={estilos.ayuda}>
            Si alguien encuentra a tu mascota, podrá llamarte a estos números desde su ficha de
            emergencia (solo si tienes el teléfono visible).
          </Text>

          <View style={estilos.grupo}>
            <Text style={estilos.etiqueta}>Celular</Text>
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
              maxLength={16}
            />
            {errores.telefono ? <Text style={estilos.errorCampo}>{errores.telefono}</Text> : null}
          </View>

          <View style={estilos.grupo}>
            <Text style={estilos.etiqueta}>Contacto alterno (opcional)</Text>
            <TextInput
              style={[estilos.input, !!errores.alterno && estilos.inputError]}
              placeholder="Otro celular, por si no contestas"
              placeholderTextColor={colores.textoTenue}
              value={contactoAlterno}
              onChangeText={(v) => {
                setContactoAlterno(v);
                limpiar('alterno');
              }}
              keyboardType="phone-pad"
              maxLength={16}
            />
            {errores.alterno ? (
              <Text style={estilos.errorCampo}>{errores.alterno}</Text>
            ) : (
              <Text style={estilos.ayudaChica}>Formato +569XXXXXXXX. Déjalo vacío para quitarlo.</Text>
            )}
          </View>

          {errorGeneral ? <Text style={estilos.errorGeneral}>{errorGeneral}</Text> : null}

          <Pressable
            style={[estilos.boton, (guardando || !hayCambios) && estilos.botonDesactivado]}
            onPress={guardar}
            disabled={guardando || !hayCambios}
          >
            {guardando ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={estilos.textoBoton}>{hayCambios ? 'Guardar cambios' : 'Sin cambios'}</Text>
            )}
          </Pressable>
        </View>

        <Pressable
          style={[estilos.botonSalir, saliendo && estilos.botonDesactivado]}
          onPress={confirmarCierre}
          disabled={saliendo}
        >
          {saliendo ? (
            <ActivityIndicator color={colores.peligro} />
          ) : (
            <Text style={estilos.botonSalirTexto}>Cerrar sesión</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenedor: { padding: espacio.l, paddingBottom: 48 },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.m,
    padding: espacio.l,
    marginBottom: espacio.l,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radio.total,
    backgroundColor: colores.primarioClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: { fontSize: 22, fontWeight: '700', color: colores.primarioOscuro },
  nombre: { fontSize: 19, fontWeight: '700', color: colores.texto },
  detalle: { color: colores.textoSecundario, marginTop: espacio.xs },
  tituloSeccion: { fontSize: 17, fontWeight: '700', color: colores.texto, marginBottom: espacio.xs },
  ayuda: { color: colores.textoSecundario, marginBottom: espacio.l, fontSize: 13, lineHeight: 18 },
  grupo: { marginBottom: espacio.l },
  etiqueta: { fontSize: 15, fontWeight: '600', color: colores.texto, marginBottom: espacio.s },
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
  ayudaChica: { color: colores.textoTenue, fontSize: 12, marginTop: espacio.xs },
  errorGeneral: { color: colores.peligro, marginBottom: espacio.m, textAlign: 'center' },
  boton: { backgroundColor: colores.primario, padding: 16, borderRadius: radio.m, alignItems: 'center' },
  botonDesactivado: { opacity: 0.5 },
  textoBoton: { color: '#fff', fontSize: 16, fontWeight: '600' },
  botonSalir: {
    padding: 16,
    borderRadius: radio.m,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.peligro,
    backgroundColor: colores.superficie,
  },
  botonSalirTexto: { color: colores.peligro, fontSize: 16, fontWeight: '600' },
});