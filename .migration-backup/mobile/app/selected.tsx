import { View, Text, Pressable, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { SlideInDown, FadeIn } from 'react-native-reanimated';
import { useMenu, estimate } from '../src/store/menu';
import { Tamil, GoldButton, VegMark } from '../src/components/ui';
import { Stepper } from '../src/components/Cards';
import { Field } from '../src/components/ui';
import { C, F, inr } from '../src/theme';

/** Selected-menu bottom sheet. */
export default function Selected() {
  const r = useRouter(); const { pkg, dishes, guests, setGuests, setQty, removeDish, setPackage, clear } = useMenu();
  const list = Object.values(dishes); const e = estimate(pkg, list, guests);
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Animated.View entering={FadeIn} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(30,10,0,0.55)' } as never}><Pressable style={{ flex: 1 }} onPress={() => r.back()} /></Animated.View>
      <Animated.View entering={SlideInDown.springify().damping(18)} style={{ backgroundColor: C.cream, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '85%', width: '100%', maxWidth: 640, alignSelf: 'center', borderTopWidth: 3, borderColor: C.metallicGold, padding: 18 }}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.gold, marginBottom: 10 }} />
        <Text style={{ fontFamily: F.display, fontSize: 28, color: C.maroon }}>Your selected menu</Text>
        <ScrollView style={{ marginVertical: 8 }}>
          {pkg && <View style={{ backgroundColor: '#FFFDF5', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.line, marginBottom: 10 }}>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 11, color: C.inkSoft }}>PACKAGE</Text><Tamil size={16} bold>{pkg.nameTa}</Tamil>
            <Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}>{inr(pkg.price)} {pkg.priceBasis === 'per_plate' ? '/ plate' : 'fixed'}</Text>
            <Pressable onPress={() => setPackage(null)}><Text style={{ color: C.danger, fontFamily: F.bodyMed, fontSize: 12, marginTop: 4 }}>Remove package</Text></Pressable></View>}
          {list.length > 0 && <Text style={{ fontFamily: F.bodyMed, fontSize: 11, color: C.inkSoft, marginBottom: 6 }}>EXTRA / CUSTOM DISHES</Text>}
          {list.map((d) => <View key={d.dishId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}><VegMark type={d.foodType} size={13} /><View style={{ flex: 1 }}><Tamil size={14.5} bold>{d.nameTa}</Tamil><Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>{d.price ? inr(d.price * d.quantity) : 'Priced on quotation'}</Text></View><Stepper qty={d.quantity} onStep={(n) => setQty(d.dishId, n)} /><Pressable onPress={() => removeDish(d.dishId)} hitSlop={8}><Text style={{ color: C.danger, fontSize: 18 }}>✕</Text></Pressable></View>)}
          {!pkg && !list.length && <Text style={{ fontFamily: F.body, color: C.inkSoft, padding: 20, textAlign: 'center' }}>Nothing selected yet.</Text>}
          <View style={{ marginTop: 12 }}><Field label="Approximate guests (for estimate)" keyboardType="number-pad" value={String(guests)} onChangeText={(v) => setGuests(Math.min(Number(v.replace(/\D/g, '')) || 0, 20000))} /></View>
        </ScrollView>
        <View style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 10, marginBottom: 12 }}>
          <Text style={{ fontFamily: F.display, fontSize: 26, color: C.deepGreen }}>{e.total ? `${inr(e.total)}${e.unpriced ? ' +' : ''}` : 'Quoted after review'}</Text>
          <Text style={{ fontFamily: F.body, fontSize: 11, color: C.inkSoft }}>Indicative estimate only. {e.unpriced ? 'Dishes without a listed price are quoted by our team. ' : ''}The final amount is confirmed in your quotation.</Text></View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <GoldButton title="Clear" variant="ghost" onPress={() => { clear(); r.back(); }} style={{ flex: 1 }} />
          <GoldButton title="Continue to request" disabled={!e.hasAny} onPress={() => { r.back(); setTimeout(() => r.push('/request/new'), 50); }} style={{ flex: 2 }} /></View>
      </Animated.View>
    </View>
  );
}
