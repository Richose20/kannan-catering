import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StaffFrame } from '../../src/components/StaffFrame';
import { Card, Empty } from '../../src/components/ui';
import { availableStaffModules } from '../../src/lib/staffModules';
import { useAuth } from '../../src/store/auth';
import { C, F } from '../../src/theme';

export default function StaffMore() {
  const router = useRouter();
  const permissions = useAuth((s) => s.user?.permissions ?? []);
  const modules = availableStaffModules(permissions).filter((module) => !['bookings', 'customers'].includes(module.key));
  return <StaffFrame title="Staff tools">
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }}>
      <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 12 }}>Only features allowed for your staff role are shown.</Text>
      {modules.length === 0 ? <Empty title="No additional tools" hint="Your role can use the Home, Requests, or Calendar tabs." /> :
        <View style={{ gap: 9 }}>{modules.map((module) => <Pressable key={module.key} accessibilityRole="button" onPress={() => router.push({ pathname: '/(staff)/module/[key]', params: { key: module.key } })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E7F0E4', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="arrow-forward" size={19} color={C.deepGreen} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bodyBold, color: C.ink }}>{module.title}</Text>
              <Text style={{ fontFamily: F.body, color: C.inkSoft, fontSize: 10 }}>{module.permission.replaceAll('.', ' ')}</Text>
            </View>
          </Card>
        </Pressable>)}</View>}
    </ScrollView>
  </StaffFrame>;
}
