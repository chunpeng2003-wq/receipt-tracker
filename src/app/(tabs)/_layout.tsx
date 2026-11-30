import { router, Tabs } from 'expo-router';
import { BarChart3, Camera, History, Home, Settings } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/constants/palette';

type CustomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

function CustomTabBar({ state, descriptors, emitter, navigateToTab }: CustomTabBarProps) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  const renderTabButton = (routeName: string, index: number) => {
    const route = state.routes[index];
    if (!route) return null;
    const { options } = descriptors[route.key];
    const label =
      typeof options.tabBarLabel === 'string'
        ? options.tabBarLabel
        : options.title ?? routeName;
    const isFocused = state.index === index;
    const color = isFocused ? palette.primary : palette.textMuted;

    const icon = (() => {
      switch (route.name) {
        case 'index':
          return <Home size={20} color={color} />;
        case 'history':
          return <History size={20} color={color} />;
        case 'analytics':
          return <BarChart3 size={20} color={color} />;
        case 'settings':
          return <Settings size={20} color={color} />;
        default:
          return null;
      }
    })();

    return (
      <Pressable
        key={route.key}
        onPress={() => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        }}
        style={styles.tabItem}>
        {icon}
        <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2);

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}>
      {leftRoutes.map((r, i) => renderTabButton(r.name, i))}

      <Pressable
        onPress={() => router.push('/scan')}
        accessibilityLabel="Scan Receipt"
        style={({ pressed }) => [
          styles.scanFab,
          {
            backgroundColor: palette.primary,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}>
        <Camera size={24} color={palette.primaryText} />
      </Pressable>

      {rightRoutes.map((r, i) => renderTabButton(r.name, i + 2))}
    </View>
  );
}

export default function TabsLayout() {
  const palette = usePalette();

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: palette.surface },
        headerTintColor: palette.text,
        headerShadowVisible: false,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="analytics" options={{ title: 'Analytics' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  scanFab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    marginHorizontal: 6,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
});
