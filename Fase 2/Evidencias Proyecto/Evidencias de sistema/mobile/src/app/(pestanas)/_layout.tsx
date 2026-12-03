import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { color, fuente, radio } from '../../tema';

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Ícono de la pestaña: la activa va dentro de una píldora verde suave (guía Pasaporte, sección 4.8)
function icono(nombre: NombreIcono) {
  return ({ focused }: { focused: boolean }) => (
    <View style={[estilos.pildora, focused && estilos.pildoraActiva]}>
      <MaterialCommunityIcons name={nombre} size={24} color={focused ? color.marca : color.textoSuave} />
    </View>
  );
}

// Texto de la pestaña: verde y más grueso cuando está activa
function etiqueta(texto: string) {
  return ({ focused }: { focused: boolean }) => (
    <Text
      style={[
        estilos.etiqueta,
        { color: focused ? color.marca : color.textoSuave, fontFamily: focused ? fuente.titulo : fuente.negrita },
      ]}
    >
      {texto}
    </Text>
  );
}

export default function LayoutPestanas() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        // Barra superior de Recordatorios y Perfil (igual que en el resto de la app)
        headerTintColor: color.marca,
        headerStyle: { backgroundColor: color.fondo },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: fuente.negrita, color: color.texto },
        // Barra inferior: blanca, con borde arriba y sin quedar bajo la barra de Android
        tabBarStyle: {
          backgroundColor: color.tarjeta,
          borderTopColor: color.borde,
          borderTopWidth: 1,
          height: 70 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 6,
        },
      }}
    >
      <Tabs.Screen
        name="mascotas"
        options={{ title: 'Mis mascotas', headerShown: false, tabBarLabel: etiqueta('Mascotas'), tabBarIcon: icono('paw') }}
      />
      <Tabs.Screen
        name="recordatorios"
        options={{ title: 'Recordatorios', tabBarLabel: etiqueta('Recordatorios'), tabBarIcon: icono('bell-outline') }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Mi perfil', tabBarLabel: etiqueta('Perfil'), tabBarIcon: icono('account-outline') }}
      />
    </Tabs>
  );
}

const estilos = StyleSheet.create({
  pildora: { width: 60, height: 30, borderRadius: radio.pildora, alignItems: 'center', justifyContent: 'center' },
  pildoraActiva: { backgroundColor: color.marcaSuave },
  etiqueta: { fontSize: 12, marginTop: 2 },
});