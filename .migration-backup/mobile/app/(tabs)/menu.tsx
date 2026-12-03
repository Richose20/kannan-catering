import { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, interpolateColor } from 'react-native-reanimated';
import { Screen, Chip, Empty, VegMark } from '../../src/components/ui';
import { PackageCard, DishRow } from '../../src/components/Cards';
import { SelectionBar } from '../../src/components/SelectionBar';
import { Skeleton } from '../../src/components/Motifs';
import { useCategories, usePackages, useDishes } from '../../src/lib/queries';
import { useMenu } from '../../src/store/menu';
import { C, F, themeFor } from '../../src/theme';

export default function MenuTab() {
  const params = useLocalSearchParams<{ type?: string; q?: string; category?: string; mode?: string }>(); const r = useRouter(); const { width } = useWindowDimensions();
  const [type, setType] = useState<'all' | 'veg' | 'non_veg'>('all'); const [cat, setCat] = useState<string | undefined>(); const [q, setQ] = useState(''); const [mode, setMode] = useState<'packages' | 'dishes'>('packages');
  useEffect(() => { if (params.type === 'veg' || params.type === 'non_veg') setType(params.type); if (params.q) { setQ(params.q); } if (params.category) setCat(params.category); if (params.mode === 'dishes' || params.mode === 'packages') setMode(params.mode); }, [params.type, params.q, params.category, params.mode]);
  const cats = useCategories(); const f = { type: type === 'all' ? undefined : type, category: cat, q: q || undefined };
  const pk = usePackages(f); const ds = useDishes({ ...f, limit: '120' });
  const { dishes, addDish, setQty } = useMenu();
  const tint = type === 'all' ? C.deepGreen : themeFor(type).main;
  const t = useSharedValue(type === 'non_veg' ? 1 : 0); useEffect(() => { t.value = withTiming(type === 'non_veg' ? 1 : 0, { duration: 450 }); }, [type]);
  const bar = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.value, [0, 1], [C.deepGreen, C.maroon]) }));
  const cols = width > 900 ? 3 : width > 560 ? 2 : 2; const cw = (Math.min(width, 1000) - 32 - 12 * (cols - 1)) / cols;
  const list = mode === 'packages' ? pk : ds;
  return (
    <View style={{ flex: 1 }}>
      <Screen title="Menu" tint={tint} padBottom={100}>
        <View style={{ maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
          <TextInput value={q} onChangeText={setQ} placeholder="Search Tamil dish or menu name" placeholderTextColor="#A8957B" style={{ backgroundColor: '#FFFDF5', borderRadius: 16, borderWidth: 1.2, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 11, fontFamily: F.body, fontSize: 14, marginBottom: 12 }} />
          <View style={{ flexDirection: 'row', marginBottom: 12, backgroundColor: C.sandal, borderRadius: 16, padding: 4 }}>
            {(['all', 'veg', 'non_veg'] as const).map((k) => <Pressable key={k} onPress={() => setType(k)} style={{ flex: 1, paddingVertical: 9, borderRadius: 12, backgroundColor: type === k ? (k === 'non_veg' ? C.maroon : C.deepGreen) : 'transparent', alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}>{k !== 'all' && <VegMark type={k} size={12} />}<Text style={{ fontFamily: F.bodyBold, fontSize: 12.5, color: type === k ? '#FFF8E1' : C.ink }}>{k === 'all' ? 'All' : k === 'veg' ? 'Veg' : 'Non-Veg'}</Text></Pressable>)}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10, height: 42, flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center' }}>
            <Chip label="All categories" active={!cat} onPress={() => setCat(undefined)} color={tint} />
            {!cats.data && [64, 80, 72, 90].map((w, i) => <Skeleton key={i} h={32} r={16} style={{ width: w, marginRight: 8 }} />)}
            {cats.data?.map((c) => <Chip key={c.code} label={c.nameEn} active={cat === c.code} onPress={() => setCat(c.code)} color={tint} />)}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}><Chip label="Packages" active={mode === 'packages'} onPress={() => setMode('packages')} color={C.maroon} /><Chip label="Individual dishes" active={mode === 'dishes'} onPress={() => setMode('dishes')} color={C.maroon} /></View>
          {list.isLoading ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={mode === 'packages' ? 216 : 76} r={18} style={{ width: mode === 'packages' ? cw : '100%' }} />)}</View> : list.isError ? <Empty title="Could not load the menu" hint={(list.error as Error).message} /> : !list.data?.length ? <Empty title="Nothing matches" hint="Try another filter or search." /> :
            mode === 'packages' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{pk.data!.map((p, i) => <PackageCard key={p.id} p={p} index={i} width={cw} onPress={() => r.push(`/package/${p.id}`)} />)}</View>
              : ds.data!.map((d) => <DishRow key={d.id} d={d} qty={dishes[d.id]?.quantity ?? 0} onAdd={() => addDish({ dishId: d.id, nameTa: d.nameTa, foodType: d.foodType, price: d.price, isExtra: true })} onStep={(n) => setQty(d.id, n)} />)}
        </View>
      </Screen>
      <SelectionBar />
    </View>
  );
}
