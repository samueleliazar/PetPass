import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { api } from './api';

// Se carga "a pedido" (como nfc.ts): en Expo Go o en un APK antiguo sin la librería,
// la app no se cae; simplemente no registra el push.
function cargarNotificaciones(): typeof import('expo-notifications') | null {
  try {
    return require('expo-notifications');
  } catch {
    return null;
  }
}

const Notifications = cargarNotificaciones();

// Mostrar la notificación aunque la app esté abierta
Notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Pide permiso, obtiene el token de push del teléfono y lo guarda en el backend.
// Solo Android (en iPhone se necesita una cuenta de Apple Developer pagada).
export async function registrarPush() {
  if (!Notifications || Platform.OS !== 'android') return;

  try {
    // Canal de Android: define cómo suena y se muestra el aviso
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Avisos de PetScope',
      importance: Notifications.AndroidImportance.HIGH,
    });

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return; // el usuario no dio permiso: la app sigue igual

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

    await api('/push/token', { metodo: 'PUT', cuerpo: { token } });
  } catch (e) {
    // Si falla (por ejemplo, en Expo Go), no molestamos al usuario
    console.log('No se pudo registrar el push:', e);
  }
}


// HU02: al cerrar sesión, quita el token de este teléfono en el backend.
// Debe llamarse ANTES de borrar la sesión, porque la ruta necesita el JWT.
export async function quitarPush() {
  if (!Notifications || Platform.OS !== 'android') return;

  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return; // si nunca dio permiso, no hay token registrado

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

    await api('/push/token', { metodo: 'DELETE', cuerpo: { token } });
  } catch (e) {
    // Sin internet u otro error: la sesión se cierra igual
    console.log('No se pudo quitar el push:', e);
  }
}

// Para no abrir dos veces la misma notificación
let ultimaAtendida: string | null = null;

function abrirSegunNotificacion(datos: Record<string, unknown> | undefined, idNotificacion: string) {
  if (idNotificacion === ultimaAtendida) return;
  ultimaAtendida = idNotificacion;
  
  // Recta final: compartieron la ubicación → se abre Google Maps directamente
  if (typeof datos?.mapa === 'string' && datos.mapa.startsWith('https://www.google.com/maps')) {
    Linking.openURL(datos.mapa).catch(() => {});
    return;
  }

  if (typeof datos?.idRecordatorio === 'string') {
    // HU16: aviso de un recordatorio → lista de recordatorios
    router.push('/recordatorios');
  } else if (typeof datos?.idMascota === 'string') {
    // HU25: escanearon la medalla → ficha de esa mascota
    router.push({ pathname: '/mascota/[id]', params: { id: datos.idMascota } });
  }
}

// Escucha cuando el usuario TOCA una notificación. Devuelve una función para dejar de escuchar.
export function escucharToquesDeNotificacion(): () => void {
  if (!Notifications) return () => {};

  // Caso 1: la app estaba cerrada y se abrió tocando la notificación
  Notifications.getLastNotificationResponseAsync()
    .then((r) => {
      if (!r) return;
      abrirSegunNotificacion(r.notification.request.content.data, r.notification.request.identifier);
      // Se "olvida" para que no vuelva a abrirse la próxima vez que se inicie la app
      Notifications?.clearLastNotificationResponseAsync?.();
    })
    .catch(() => {});

  // Caso 2: la app estaba abierta o en segundo plano
  const suscripcion = Notifications.addNotificationResponseReceivedListener((r) => {
    abrirSegunNotificacion(r.notification.request.content.data, r.notification.request.identifier);
  });

  return () => suscripcion.remove();
}