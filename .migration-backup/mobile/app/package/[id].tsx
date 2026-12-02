import { View, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Screen, Card, Tamil, GoldButton, VegMark, Empty } from '../../src/components/ui';
import { Thumb } from '../../src/components/Cards';
import { SelectionBar } from '../../src/components/SelectionBar';
import { Skeleton } from '../../src/components/Motifs';
import { api } from '../../src/lib/api';
import { useMenu } from '../../src/store/menu';
import { C, F, themeFor, inr } from '../../src/theme';

export default function PackageDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(); const r = useRouter(); const { pkg, setPackage } = useMenu();
  const q = useQuery({ queryKey: ['pkg', id], queryFn: () => api<any>(`/menu/packages/${id}`) });
  const p = q.data; const t = themeFor(p?.foodType ?? 'veg'); const chosen = pkg?.id === p?.id;
  return (
    <View style={{ flex: 1 }}>
      <Screen title="Package" tint={t.main} back={() => r.back()} padBottom={160}>
        {q.isLoading ? <Skeleton h={240} /> : q.isError || !p ? <Empty title="Package unavailable" /> : <View style={{ maxWidth: 700, width: '100%', alignSelf: 'center' }}>
          <View style={{ borderRadius: 24, overflow: 'hidden', marginBottom: 14 }}><Thumb url={p.imageUrl} type={p.foodType} h={170} cat={p.code?.startsWith('CB') ? 'combo' : p.code?.startsWith('BF') ? 'breakfast' : p.code?.startsWith('ET') ? 'evening_tiffin' : p.code?.startsWith('LN') ? 'lunch' : p.code?.startsWith('DN') ? 'dinner' : p.code?.startsWith('SM') ? 'seemantham' : null} id={p.id} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><VegMark type={p.foodType} /><Text style={{ fontFamily: F.bodyMed, color: t.main }}>{t.label} · {p.packageType}</Text></View>
          <Tamil size={26} bold color={C.maroon}>{p.nameTa}</Tamil>
          <Text style={{ fontFamily: F.display, fontSize: 34, color: C.deepGreen }}>{inr(p.price)}<Text style={{ fontFamily: F.body, fontSize: 13, color: C.inkSoft }}>{p.priceBasis === 'per_plate' ? ' per plate' : ' for the full package'}</Text></Text>
          {p.sections.map((s: any, i: number) => (
            <Card key={s.id} delay={i * 80} style={{ marginTop: 14 }}>
              {s.labelTa ? <Tamil size={17} bold color={C.maroon}>{s.labelTa}</Tamil> : null}
              {s.items.map((it: any, n: number) => <View key={it.dishId + '-' + n} style={{ flexDirection: 'row', gap: 10, paddingVertical: 3, alignItems: 'center' }}><Text style={{ fontFamily: F.bodyMed, color: C.gold, width: 24 }}>{n + 1}.</Text><Tamil size={15}>{it.nameTa}</Tamil></View>)}
            </Card>))}
        </View>}
      </Screen>
      {p && <View style={{ position: 'absolute', left: 14, right: 14, bottom: SELBAR, gap: 8 }}><GoldButton title={chosen ? '✓ Selected — tap to remove' : 'Select this package'} variant={chosen ? 'ghost' : 'gold'} style={chosen ? { backgroundColor: C.cream } : undefined}
        onPress={() => setPackage(chosen ? null : { id: p.id, nameTa: p.nameTa, price: p.price, priceBasis: p.priceBasis, foodType: p.foodType })} /></View>}
      <SelectionBar />
    </View>
  );
}
const SELBAR = 80;
