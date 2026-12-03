import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AuthFrame } from '../../src/components/AuthFrame';
import { Field, GoldButton } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { api } from '../../src/lib/api';
import { C, F } from '../../src/theme';
export default function Login() {
  const [portal, setPortal] = useState<'customer' | 'staff' | 'admin'>('customer');
  const router = useRouter();
  const login = useAuth((s) => s.login);
  const needsSetup = useQuery({ queryKey: ['staff-setup-status'], queryFn: () => api<{ needsSetup: boolean }>('/auth/setup-status'), staleTime: 30_000 });
  const [phone, setPhone] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => { setErr(''); setBusy(true); try { await login(phone.trim(), pw); router.replace(useAuth.getState().user?.role === 'customer' ? '/(tabs)' : '/(staff)'); } catch (e: any) { setErr(e.message); } setBusy(false); };
  return (
    <AuthFrame title={portal === 'admin' ? 'Admin sign in' : portal === 'staff' ? 'Staff sign in' : 'Welcome back'} subtitle={portal === 'customer' ? 'Log in to plan your celebration feast' : 'Use your existing account to access your assigned tools'}>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16 }}>
        {(['customer', 'staff', 'admin'] as const).map((option) => (
          <Pressable key={option} accessibilityRole="button" accessibilityLabel={`${option[0].toUpperCase()}${option.slice(1)} sign in`} accessibilityState={{ selected: portal === option }} onPress={() => { setPortal(option); setErr(''); }} style={{ flex: 1, minHeight: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: portal === option ? C.deepGreen : C.line, backgroundColor: portal === option ? C.deepGreen : '#fff' }}>
            <Text style={{ fontFamily: F.bodyMed, fontSize: 12, color: portal === option ? '#fff' : C.inkSoft }}>{option[0].toUpperCase()}{option.slice(1)}</Text>
          </Pressable>
        ))}
      </View>
      <Field label={portal === 'customer' ? 'Mobile number' : 'Username or mobile number'} value={phone} onChangeText={setPhone} autoCapitalize="none" autoCorrect={false} placeholder={portal === 'customer' ? '10-digit mobile number' : `Your ${portal} username or mobile`} />
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry placeholder="Your password" onSubmitEditing={go} />
      {err ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginBottom: 10 }}>{err}</Text> : null}
      <GoldButton title={portal === 'customer' ? 'Log in' : portal === 'admin' ? 'Admin login' : 'Staff login'} onPress={go} loading={busy} disabled={!phone || !pw} />
      {portal !== 'customer' && <Text style={{ marginTop: 12, fontFamily: F.body, color: C.inkSoft, fontSize: 12 }}>Your account role determines access. Admin and Super Admin accounts open the admin workspace.</Text>}
      {portal === 'customer' && <Link href="/(auth)/register" style={{ marginTop: 16, textAlign: 'center', fontFamily: F.bodyMed, color: C.maroon, fontSize: 13 }}>New here? Create an account</Link>}
      {needsSetup.data?.needsSetup && portal !== 'customer' && <Link href="/(auth)/staff-setup" style={{ marginTop: 10, textAlign: 'center', fontFamily: F.bodyMed, color: C.inkSoft, fontSize: 12 }}>Set up the first admin account</Link>}
    </AuthFrame>
  );
}
