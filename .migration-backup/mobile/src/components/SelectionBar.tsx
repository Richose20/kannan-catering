import { Pressable, Text, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useMenu, estimate } from '../store/menu';
import { C, F, shadow, inr } from '../theme';
export function SelectionBar() {
  const r = useRouter(); const { pkg, dishes, guests } = useMenu();
  const list = Object.values(dishes); const n = list.length + (pkg ? 1 : 0); const e = estimate(pkg, list, guests);
  if (!n) return null;
  return (
    <Animated.View entering={SlideInDown.springify().damping(15)} exiting={SlideOutDown} style={{ position: 'absolute', left: 14, right: 14, bottom: 10 }}>
      <Pressable onPress={() => r.push('/selected')} style={{ backgroundColor: C.maroon, borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: C.metallicGold, ...shadow }}>
        <View style={{ flex: 1 }}><Text style={{ fontFamily: F.bodyBold, color: '#FFE9A8', fontSize: 14 }}>{n} item{n > 1 ? 's' : ''} in your menu</Text>
          <Text style={{ fontFamily: F.body, color: '#F5E6C8', fontSize: 11 }}>{e.total ? `Est. ${inr(e.total)}${e.unpriced ? '+' : ''}` : 'Quoted after review'}</Text></View>
        <Text style={{ fontFamily: F.bodyBold, color: '#FFE9A8' }}>VIEW MENU ›</Text></Pressable>
    </Animated.View>
  );
}
