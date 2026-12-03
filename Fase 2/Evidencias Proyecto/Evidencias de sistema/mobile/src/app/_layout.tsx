import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import { color, fuente } from '../tema';

// Mantener la pantalla de carga hasta que la fuente Nunito esté lista
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fuentesListas, errorFuentes] = useFonts({
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  useEffect(() => {
    if (fuentesListas || errorFuentes) SplashScreen.hideAsync().catch(() => {});
  }, [fuentesListas, errorFuentes]);

  // Si la fuente no se pudo cargar, la app sigue igual con la fuente del sistema
  if (!fuentesListas && !errorFuentes) return null;

  return (
    <Stack
      screenOptions={{
        headerTintColor: color.marca,
        headerTransparent: false,
        headerStyle: { backgroundColor: color.fondo },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal', // botón volver: solo la flecha (como en el mockup)
        headerTitleStyle: { fontFamily: fuente.negrita, color: color.texto },
        contentStyle: { backgroundColor: color.fondo },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(pestanas)" options={{ headerShown: false, title: 'Mis mascotas' }} />
      <Stack.Screen name="documentos" options={{ title: 'Carnets y documentos' }} />
      <Stack.Screen name="escanear" options={{ title: 'Escanear' }} />
      <Stack.Screen name="documento" options={{ title: 'Documento' }} />
      <Stack.Screen name="por-clinica" options={{ title: 'Historial por clínica' }} />
      <Stack.Screen name="escaneos" options={{ title: 'Escaneos de la medalla' }} />
      <Stack.Screen name="privacidad" options={{ title: 'Privacidad de la ficha' }} />
      <Stack.Screen name="medalla" options={{ title: 'Medalla' }} />
      <Stack.Screen name="recuperar" options={{ title: 'Recuperar contraseña' }} />
      <Stack.Screen name="convertir" options={{ title: 'Agregar al historial' }} />
    </Stack>
  );
}