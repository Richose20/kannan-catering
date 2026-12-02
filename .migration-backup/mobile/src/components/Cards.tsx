import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, useSharedValue, useAnimatedStyle, withSpring, withSequence } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { C, F, shadow, inr } from '../theme';
import { Tamil, VegMark } from './ui';
import { defaultPhoto } from '../assets';
import type { Pkg, Dish } from '../lib/queries';

const AP = Animated.createAnimatedComponent(Pressable);
/** Photo slot: admin-uploaded image first, otherwise the matching food photograph from the master design. */
export function Thumb({ url, type, h, cat, id }: { url: string | null; type: 'veg' | 'non_veg'; h: number; cat?: string | null; id?: number }) {
  return <Image source={url ? { uri: url } : defaultPhoto(cat, type, id)} style={{ height: h, width: '100%' }} contentFit="cover" transition={300} />;
}
export function PackageCard({ p, onPress, onAdd, added, index = 0, width }: { p: Pkg; onPress: () => void; onAdd?: () => void; added?: boolean; index?: number; width?: number }) {
  const sc = useSharedValue(1); const a = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }));
  const badge = p.popular ? 'Popular' : p.featured ? 'Featured' : null;
  const pop = useSharedValue(1); const ab = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 60).springify().damping(15)} style={{ width }}>
      <AP onPress={onPress} onPressIn={() => (sc.value = withSpring(0.97))} onPressOut={() => (sc.value = withSpring(1))} style={[a, { backgroundColor: '#FFFDF8', borderRadius: 18, padding: 7, borderWidth: 1, borderColor: '#EFE3C8', marginBottom: 6, ...shadow }]}>
        <View style={{ borderRadius: 13, overflow: 'hidden' }}>
          <Thumb url={p.imageUrl} type={p.foodType} h={84} cat={p.categoryCode} id={p.id} />
          {badge && <View style={{ position: 'absolute', top: 0, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.metallicGold, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, paddingHorizontal: 10, paddingVertical: 2 }}><Text style={{ fontFamily: F.bodyBold, fontSize: 10.5, color: '#3B2600' }}>{badge === 'Popular' ? '★ ' : ''}{badge}</Text></View>}
          <View style={{ position: 'absolute', top: 6, left: 6, backgroundColor: '#fff', borderRadius: 4, padding: 2 }}><VegMark type={p.foodType} size={12} /></View>
        </View>
        <View style={{ paddingHorizontal: 4, paddingTop: 8 }}>
          <Tamil size={14} bold numberOfLines={2} style={{ minHeight: 44 }}>{p.nameTa}</Tamil>
          <Text style={{ fontFamily: F.bodyBold, fontSize: 14, color: C.ink, marginVertical: 5 }}>{inr(p.price)}<Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>{p.priceBasis === 'per_plate' ? ' / Plate' : ' Package'}</Text></Text>
          {onAdd && <Animated.View style={ab}><Pressable onPress={() => { pop.value = withSequence(withSpring(1.12), withSpring(1)); onAdd(); }} accessibilityLabel={`Add ${p.nameTa}`} style={{ borderWidth: 1.4, borderColor: C.green, borderRadius: 20, paddingVertical: 6, alignItems: 'center', backgroundColor: added ? C.green : 'transparent' }}><Text style={{ fontFamily: F.bodyBold, fontSize: 13, color: added ? '#fff' : C.green }}>{added ? '✓ Added' : '+ Add'}</Text></Pressable></Animated.View>}
        </View>
      </AP>
    </Animated.View>
  );
}
export function DishRow({ d, qty, onAdd, onStep }: { d: Dish; qty: number; onAdd: () => void; onStep: (n: number) => void }) {
  const pop = useSharedValue(1); const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const add = () => { pop.value = withSequence(withSpring(1.18), withSpring(1)); onAdd(); };
  return (
    <Animated.View entering={FadeInDown.springify().damping(16)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFDF5', borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 10, marginBottom: 10, gap: 10 }}>
      <View style={{ width: 54, height: 54, borderRadius: 14, overflow: 'hidden' }}><Thumb url={d.imageUrl} type={d.foodType} h={54} cat={d.categoryCode} id={d.id} /></View>
      <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><VegMark type={d.foodType} size={13} /><Text style={{ fontFamily: F.body, fontSize: 10.5, color: C.inkSoft }}>{d.categoryName}</Text></View>
        <Tamil size={14.5} bold>{d.nameTa}</Tamil><Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>{d.price ? inr(d.price) : 'Priced on quotation'}</Text></View>
      <Animated.View style={a}>{qty === 0 ? <Pressable onPress={add} accessibilityLabel={`Add ${d.nameTa}`} style={{ borderWidth: 1.5, borderColor: C.deepGreen, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 7 }}><Text style={{ fontFamily: F.bodyBold, color: C.deepGreen, fontSize: 12 }}>ADD</Text></Pressable>
        : <Stepper qty={qty} onStep={onStep} />}</Animated.View>
    </Animated.View>
  );
}
export function Stepper({ qty, onStep }: { qty: number; onStep: (n: number) => void }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.deepGreen, borderRadius: 12 }}>
    <Pressable onPress={() => onStep(qty - 1)} hitSlop={6} style={{ paddingHorizontal: 11, paddingVertical: 6 }}><Text style={{ color: '#fff', fontSize: 16 }}>−</Text></Pressable>
    <Text style={{ color: '#fff', fontFamily: F.bodyBold, minWidth: 18, textAlign: 'center' }}>{qty}</Text>
    <Pressable onPress={() => onStep(qty + 1)} hitSlop={6} style={{ paddingHorizontal: 11, paddingVertical: 6 }}><Text style={{ color: '#fff', fontSize: 16 }}>+</Text></Pressable></View>;
}
