import { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInRight, useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { LoopBanner, SlideImage } from '../../src/components/LoopBanner';
import { Logo } from '../../src/components/Logo';
import { PackageCard } from '../../src/components/Cards';
import { DepthRow, Press } from '../../src/components/Carousel';
import { SelectionBar } from '../../src/components/SelectionBar';
import { ClientWelcome } from '../../src/components/ClientWelcome';
import { Shimmer, Skeleton } from '../../src/components/Motifs';
import { Tamil } from '../../src/components/ui';
import { usePackages, type Pkg } from '../../src/lib/queries';
import { useMenu } from '../../src/store/menu';
import { useAuth } from '../../src/store/auth';
import { api } from '../../src/lib/api';
import { IMG, defaultPhoto } from '../../src/assets';
import { C, F, shadow, inr } from '../../src/theme';

const GREEN_BG: [string, string] = ['#0F4D2A', '#145A32'];
const FUNCS: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; to: { func?: string; category?: string } }[] = [
  { label: 'Wedding', icon: 'human-male-female', to: { func: 'wedding' } }, { label: 'Reception', icon: 'party-popper', to: { func: 'reception' } },
  { label: 'Engagement', icon: 'ring', to: { func: 'engagement' } }, { label: 'Seemantham', icon: 'flower-tulip-outline', to: { func: 'seemantham' } },
  { label: 'Birthday', icon: 'cake-variant-outline', to: { func: 'birthday' } }, { label: 'Corporate', icon: 'briefcase-outline', to: { func: 'corporate' } },
  { label: 'Breakfast', icon: 'coffee-outline', to: { category: 'breakfast' } }, { label: 'Lunch', icon: 'food-variant', to: { category: 'lunch' } },
  { label: 'Dinner', icon: 'silverware-fork-knife', to: { category: 'dinner' } }, { label: 'Combo', icon: 'package-variant-closed', to: { category: 'combo' } },
];
type Slide = { img: any; veg: boolean; title: string; sub: string; cta: string; to: { type?: string; q?: string; category?: string; mode?: string } };
// Veg and non-veg alternate. Tapping a slide opens the matching dish / combo in the menu (dish names are searched in Tamil, as stored).
const SLIDES: Slide[] = [
  { img: IMG.nvSlides[3], veg: false, title: 'Chicken 65\nCombo', sub: 'Crispy, spicy, party favourite', cta: 'View Combo', to: { type: 'non_veg', q: '65', mode: 'dishes' } },
  { img: IMG.vSlides[1], veg: true, title: 'Idli · Vada\nBreakfast Combo', sub: 'Soft idli, hot vada, sambar', cta: 'View Combo', to: { type: 'veg', q: 'இட்லி', mode: 'dishes' } },
  { img: IMG.biryani, veg: false, title: 'Dum Chicken\nBiryani', sub: 'Slow-cooked, seeraga samba', cta: 'View Menu', to: { type: 'non_veg', q: 'பிரியாணி', mode: 'dishes' } },
  { img: IMG.vSlides[4], veg: true, title: 'Poori Masala\nCombo', sub: 'Golden poori, potato masala', cta: 'View Combo', to: { type: 'veg', q: 'பூரி', mode: 'dishes' } },
  { img: IMG.nvSlides[0], veg: false, title: 'Crispy\nChicken Fry', sub: 'Fresh, marinated, fried hot', cta: 'View Menu', to: { type: 'non_veg', q: 'சிக்கன்', mode: 'dishes' } },
  { img: IMG.heroThali, veg: true, title: 'Banana-Leaf\nWedding Meals', sub: 'Full traditional sadhya', cta: 'View Menus', to: { type: 'veg', category: 'lunch' } },
  { img: IMG.nvSlides[1], veg: false, title: 'Golden\nFish Fry', sub: 'Coastal masala, crisp edges', cta: 'View Menu', to: { type: 'non_veg', q: 'மீன்', mode: 'dishes' } },
  { img: IMG.vSlides[0], veg: true, title: 'Tiffin Combo\nPacks', sub: 'Breakfast & evening tiffin', cta: 'View Combos', to: { type: 'veg', category: 'combo' } },
  { img: IMG.nvSlides[2], veg: false, title: 'Spicy\nCrab Masala', sub: 'Rich, peppery, fresh catch', cta: 'View Menu', to: { type: 'non_veg', q: 'நண்டு', mode: 'dishes' } },
];

export default function Home() {
  const r = useRouter(); const user = useAuth((s) => s.user); const { width } = useWindowDimensions(); const W = Math.min(width, 520);
  const popular = usePackages(); const { pkg, setPackage } = useMenu();
  const notifs = useQuery({ queryKey: ['notifs'], queryFn: () => api<any[]>('/notifications'), refetchInterval: 20_000, enabled: !!user });
  const unread = notifs.data?.filter((n) => !n.readAt).length ?? 0;

  const pk = popular.data ?? [];
  const nonveg = pk.filter((p) => p.foodType === 'non_veg');
  // Popular = admin-flagged first, otherwise the first veg menu of each meal category (breakfast, lunch, evening, dinner).
  const flagged = pk.filter((p) => p.popular);
  const firstOfEach = ['breakfast', 'lunch', 'evening_tiffin', 'dinner'].map((c) => pk.find((p) => p.categoryCode === c && p.foodType === 'veg')).filter(Boolean) as Pkg[];
  const popularList = (flagged.length ? flagged : firstOfEach).slice(0, 8);
  const special = nonveg.find((p) => p.featured) ?? nonveg[0];
  const select = (p: Pkg) => setPackage(pkg?.id === p.id ? null : { id: p.id, nameTa: p.nameTa, price: p.price, priceBasis: p.priceBasis, foodType: p.foodType });
  const go = (t: { func?: string; category?: string }) => (t.func ? r.push({ pathname: '/request/new', params: { func: t.func } }) : r.push({ pathname: '/(tabs)/menu', params: { category: t.category } }));

  return (
    <View style={{ flex: 1, backgroundColor: '#FBF6EA', alignItems: 'center' }}>
      <View style={{ flex: 1, width: W }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 }}>
          {/* Header + search + hero */}
          <LinearGradient colors={GREEN_BG} style={{ paddingTop: 34, paddingBottom: 66, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
              <Logo height={54} />
              <View style={{ flex: 1 }}><Text style={{ fontFamily: F.bodyBold, color: '#fff', fontSize: 14, letterSpacing: 1 }}>KANNAN A TO Z</Text><Text style={{ fontFamily: F.bodyBold, color: '#fff', fontSize: 15, letterSpacing: 1 }}>CATERING</Text></View>
              <Pressable onPress={() => r.push('/(tabs)/profile')} accessibilityLabel="Notifications" hitSlop={8}>
                <Ionicons name="notifications-outline" size={27} color="#fff" />
                {unread > 0 && <View style={{ position: 'absolute', top: -4, right: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#E53935', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}><Text style={{ color: '#fff', fontSize: 10.5, fontFamily: F.bodyBold }}>{unread > 9 ? '9+' : unread}</Text></View>}
              </Pressable>
              <Pressable onPress={() => r.push('/(tabs)/profile')} accessibilityLabel="Profile" hitSlop={8}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={20} color={C.deepGreen} /></View></Pressable>
            </View>
            <Pressable onPress={() => r.push('/(tabs)/menu')} style={{ marginHorizontal: 14, marginTop: 14, backgroundColor: '#fff', borderRadius: 28, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 10, ...shadow }}>
              <Ionicons name="search" size={22} color="#222" /><Text numberOfLines={1} style={{ flex: 1, fontFamily: F.body, fontSize: 14, color: '#7A6B5D' }}>Search menus, packages and dishes...</Text><Ionicons name="options-outline" size={22} color={C.green} />
            </Pressable>
            <View style={{ marginTop: 10 }}>
              <LoopBanner data={SLIDES} width={W} cardW={W - 96} cardH={196} gap={10} every={2600}
                render={(s, i, d) => (
                  <Pressable onPress={() => r.push({ pathname: '/(tabs)/menu', params: s.to as any })} accessibilityLabel={s.title.replace('\n', ' ')} style={{ flex: 1, backgroundColor: '#0F4D2A' }}>
                    <SlideImage d={d} w={W - 96}><Image source={s.img} contentFit="cover" style={{ width: '100%', height: '100%' }} /></SlideImage>
                    <LinearGradient colors={['rgba(10,50,28,0.95)', 'rgba(10,50,28,0.6)', 'rgba(10,50,28,0.05)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', inset: 0 }} />
                    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 14, width: '72%' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, marginBottom: 6 }}>
                        <View style={{ width: 11, height: 11, borderWidth: 1.4, borderColor: s.veg ? '#1E8A3C' : '#B3202B', alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: s.veg ? '#1E8A3C' : '#B3202B' }} /></View>
                        <Text style={{ fontFamily: F.bodyBold, fontSize: 9.5, color: '#2A1B10' }}>{s.veg ? 'VEG' : 'NON-VEG'}</Text>
                      </View>
                      <Text style={{ fontFamily: F.serif, fontSize: Math.min(21, W * 0.052), lineHeight: Math.min(27, W * 0.067), color: '#fff' }}>{s.title}</Text>
                      <Text style={{ fontFamily: F.body, fontSize: 11, color: '#E8F0E0', marginTop: 3, lineHeight: 15 }}>{s.sub}</Text>
                      <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
                        <LinearGradient colors={['#F6DC84', C.metallicGold]} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text numberOfLines={1} style={{ fontFamily: F.bodyBold, color: '#3B2600', fontSize: 12.5 }}>{s.cta}</Text><Ionicons name="arrow-forward" size={16} color="#3B2600" /></LinearGradient>
                      </View>
                    </View>
                  </Pressable>)} />
            </View>
          </LinearGradient>

          {/* Function categories (overlaps hero) */}
          <Animated.View entering={FadeInDown.springify().damping(16)} style={{ marginHorizontal: 14, marginTop: -44, backgroundColor: '#FFFDF8', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 6, flexDirection: 'row', flexWrap: 'wrap', ...shadow }}>
            {FUNCS.map((f) => (
              <Pressable key={f.label} onPress={() => go(f.to)} style={{ width: '20%', alignItems: 'center', paddingVertical: 6 }} accessibilityLabel={f.label}>
                <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: '#FFF4DC', borderWidth: 1, borderColor: '#EBD9A8', alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name={f.icon} size={27} color="#8A5A12" /></View>
                <Text numberOfLines={1} style={{ fontFamily: F.bodyMed, fontSize: 10.5, color: C.ink, marginTop: 5 }}>{f.label}</Text>
              </Pressable>))}
          </Animated.View>

          {/* Explore menus */}
          <Animated.View entering={FadeInDown.delay(120).springify().damping(16)}><Head title="Explore Menus" onAll={() => r.push('/(tabs)/menu')} /></Animated.View>
          <Animated.View entering={FadeInDown.delay(200).springify().damping(16)} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 14 }}>
            <ExploreCard img={IMG.veg} title="Pure Veg Menus" sub={'Traditional South Indian\nVeg Catering'} colors={['#145A32', '#0E4526']} onPress={() => r.push({ pathname: '/(tabs)/menu', params: { type: 'veg' } })} />
            <ExploreCard img={IMG.nonVeg} title="Non-Veg Menus" sub={'Authentic Non-Veg\nCatering'} colors={['#9B111E', '#6A0A12']} onPress={() => r.push({ pathname: '/(tabs)/menu', params: { type: 'non_veg' } })} />
          </Animated.View>

          {/* Popular packages */}
          <Head title="Popular Packages" icon={<MaterialCommunityIcons name="fire" size={26} color="#F4511E" />} onAll={() => r.push('/(tabs)/menu')} />
          {popular.isLoading ? <View style={{ paddingHorizontal: 14 }}><Skeleton h={220} /></View> :
            <DepthRow data={popularList} itemW={150} render={(p, i) => <Animated.View entering={FadeInRight.delay(i * 70).springify().damping(15)}><PackageCard p={p} width={150} index={i} onPress={() => r.push(`/package/${p.id}`)} onAdd={() => select(p)} added={pkg?.id === p.id} /></Animated.View>} />}

          {/* Today's special */}
          {special && <Animated.View entering={FadeInDown.springify().damping(16)} style={{ marginHorizontal: 14, marginTop: 22, borderRadius: 20, overflow: 'hidden', ...shadow }}>
            <LinearGradient colors={['#A3121F', '#6E0A12']} style={{ padding: 10, paddingTop: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 46 }}><MaterialCommunityIcons name="room-service-outline" size={26} color="#F6DC84" /><Text style={{ fontFamily: F.serif, fontSize: 21, color: '#fff' }}>Today's Special</Text></View>
              <View style={{ position: 'absolute', right: 0, top: 0, width: 130, height: 56 }}><Image source={IMG.jasmineCorner} contentFit="cover" style={{ width: '100%', height: '100%' }} /><LinearGradient colors={['#A3121F', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 0 }} style={{ position: 'absolute', inset: 0 } as never} /></View>
              <View style={{ backgroundColor: '#FFFBF0', borderRadius: 14, padding: 10, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Image source={special.imageUrl ? { uri: special.imageUrl } : IMG.biryani} contentFit="cover" style={{ width: 104, height: 84, borderRadius: 12 }} />
                <View style={{ flex: 1 }}>
                  <Tamil size={16} bold numberOfLines={2}>{special.nameTa}</Tamil>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                    <Text style={{ fontFamily: F.bodyBold, fontSize: 18, color: C.ink }}>{inr(special.price)}<Text style={{ fontFamily: F.body, fontSize: 12, color: C.inkSoft }}> / Plate</Text></Text>
                    <Pressable onPress={() => select(special)} style={{ borderWidth: 1.4, borderColor: C.green, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 7, backgroundColor: pkg?.id === special.id ? C.green : 'transparent' }}><Text style={{ fontFamily: F.bodyBold, fontSize: 13, color: pkg?.id === special.id ? '#fff' : C.green }}>{pkg?.id === special.id ? '✓ Added' : '+ Add'}</Text></Pressable>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </Animated.View>}

          {/* Service highlights */}
          <View style={{ marginHorizontal: 14, marginTop: 16, backgroundColor: '#FFFDF8', borderRadius: 18, paddingVertical: 12, flexDirection: 'row', ...shadow }}>
            {([['pencil-ruler', 'Custom Menu\nPlanning'], ['leaf', 'Quality\nIngredients'], ['timer-outline', 'On-Time\nService'], ['account-group-outline', 'Experienced\nTeam']] as const).map(([ic, t], i) => (
              <View key={t} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderColor: '#EADFC9' }}><MaterialCommunityIcons name={ic} size={28} color={C.green} /><Text style={{ fontFamily: F.bodyMed, fontSize: 11, color: C.ink, textAlign: 'center', marginTop: 4 }}>{t}</Text></View>))}
          </View>

          {/* Wedding visual */}
          <Image source={IMG.mandapam} contentFit="cover" style={{ marginHorizontal: 14, marginTop: 16, height: 150, borderRadius: 20 }} />
        </ScrollView>
        <SelectionBar />
      </View>
      <ClientWelcome />
    </View>
  );
}
function Dot({ active }: { active: boolean }) {
  const w = useSharedValue(active ? 20 : 8); useEffect(() => { w.value = withTiming(active ? 20 : 8, { duration: 250 }); }, [active]);
  const s = useAnimatedStyle(() => ({ width: w.value })); return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: active ? '#fff' : 'rgba(255,255,255,0.5)' }, s]} />;
}
const Head = ({ title, onAll, icon }: { title: string; onAll: () => void; icon?: React.ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 22, marginBottom: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{icon}<Text style={{ fontFamily: F.serif, fontSize: 23, color: '#2A1B10' }}>{title}</Text></View>
    <Pressable onPress={onAll} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Text style={{ fontFamily: F.bodyMed, fontSize: 13, color: C.deepGreen }}>View All</Text><Ionicons name="arrow-forward" size={15} color={C.deepGreen} /></Pressable>
  </View>);
function ExploreCard({ img, title, sub, colors, onPress }: { img: any; title: string; sub: string; colors: [string, string]; onPress: () => void }) {
  const s = useSharedValue(1); const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View style={[{ flex: 1 }, a]}>
      <Pressable onPress={onPress} onPressIn={() => (s.value = withSpring(0.97))} onPressOut={() => (s.value = withSpring(1))} style={{ borderRadius: 18, overflow: 'hidden', ...shadow }}>
        <LinearGradient colors={colors}>
          <Image source={img} contentFit="cover" style={{ width: '100%', height: 118 }} />
          <LinearGradient colors={['transparent', colors[0]]} style={{ position: 'absolute', left: 0, right: 0, top: 70, height: 50 }} />
          <View style={{ padding: 12, paddingTop: 4, flexDirection: 'row', alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: F.serif, fontSize: 17, color: '#fff' }}>{title}</Text><Text style={{ fontFamily: F.body, fontSize: 10.5, color: '#F2E6D0', marginTop: 2, lineHeight: 15 }}>{sub}</Text></View>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.metallicGold, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="arrow-forward" size={17} color="#3B2600" /></View>
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>);
}
