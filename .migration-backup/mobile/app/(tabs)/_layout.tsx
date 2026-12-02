import { Redirect, Tabs } from 'expo-router';
import { ReactElement, useEffect } from 'react';
import { registerPush } from '../../src/lib/push';
import { View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence, withTiming } from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/store/auth';
import { C, F } from '../../src/theme';
function Pill({ focused, render }: { focused: boolean; render: (c: string) => ReactElement }) {
  const f = useSharedValue(focused ? 1 : 0); const pop = useSharedValue(1);
  useEffect(() => { f.value = withSpring(focused ? 1 : 0, { damping: 15, stiffness: 190 }); if (focused) pop.value = withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 260 })); }, [focused]);
  const bg = useAnimatedStyle(() => ({ opacity: f.value, transform: [{ scaleX: 0.5 + f.value * 0.5 }, { scaleY: 0.7 + f.value * 0.3 }] }));
  const ic = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { translateY: -f.value * 1.5 }] }));
  return (<View style={{ width: 56, height: 34, alignItems: 'center', justifyContent: 'center' }}>
    <Animated.View style={[{ position: 'absolute', width: 56, height: 34, borderRadius: 17, backgroundColor: '#E1F0E1' }, bg]} />
    <Animated.View style={ic}>{render(focused ? C.green : '#5B4B3E')}</Animated.View></View>);
}
const pill = (render: (c: string) => ReactElement) => ({ focused }: { focused: boolean }) => <Pill focused={focused} render={render} />;
export default function TabsLayout() {
  const { user, ready } = useAuth();
  useEffect(() => { if (user) registerPush(); }, [user?.id]);
  if (ready && user && user.role !== 'customer') return <Redirect href="/(staff)" />;
  return (
    <Tabs screenOptions={{ headerShown: false, animation: 'shift', tabBarActiveTintColor: C.green, tabBarInactiveTintColor: '#5B4B3E', tabBarLabelStyle: { fontFamily: F.bodyMed, fontSize: 11 },
      tabBarStyle: { backgroundColor: '#fff', borderTopWidth: 0, height: 72, paddingTop: 8, paddingBottom: 10, borderTopLeftRadius: 26, borderTopRightRadius: 26, shadowColor: '#5B3A00', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 12 } }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: pill((c) => <Ionicons name="home" size={22} color={c} />) }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu', tabBarIcon: pill((c) => <MaterialCommunityIcons name="silverware-fork-knife" size={22} color={c} />) }} />
      <Tabs.Screen name="requests" options={{ href: user ? undefined : null, title: 'My Requests', tabBarIcon: pill((c) => <MaterialCommunityIcons name="clipboard-text-outline" size={22} color={c} />) }} />
      <Tabs.Screen name="bookings" options={{ href: user ? undefined : null, title: 'Bookings', tabBarIcon: pill((c) => <MaterialCommunityIcons name="calendar-month-outline" size={22} color={c} />) }} />
      <Tabs.Screen name="profile" options={{ title: user ? 'Profile' : 'Sign in', tabBarIcon: pill((c) => <Ionicons name={user ? 'person-outline' : 'log-in-outline'} size={22} color={c} />) }} />
    </Tabs>
  );
}
