import { useState } from 'react';
import { Text } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AuthFrame } from '../../src/components/AuthFrame';
import { Field, GoldButton } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { api } from '../../src/lib/api';
import { C, F } from '../../src/theme';
export default function Login() {
  const router = useRouter();
  const login = useAuth((s) => s.login);
  const needsSetup = useQuery({ queryKey: ['staff-setup-status'], queryFn: () => api<{ needsSetup: boolean }>('/auth/setup-status'), staleTime: 30_000 });
  const [phone, setPhone] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => { setErr(''); setBusy(true); try { await login(phone.trim(), pw); router.replace(useAuth.getState().user?.role === 'customer' ? '/(tabs)' : '/(staff)'); } catch (e: any) { setErr(e.message); } setBusy(false); };
  return (
    <AuthFrame title="Welcome back" subtitle="Log in to plan your celebration feast">
      <Field label="Mobile number or username" value={phone} onChangeText={setPhone} autoCapitalize="none" autoCorrect={false} placeholder="10-digit mobile (staff: username)" />
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry placeholder="Your password" onSubmitEditing={go} />
      {err ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginBottom: 10 }}>{err}</Text> : null}
      <GoldButton title="Log in" onPress={go} loading={busy} disabled={!phone || !pw} />
      <Link href="/(auth)/register" style={{ marginTop: 16, textAlign: 'center', fontFamily: F.bodyMed, color: C.maroon, fontSize: 13 }}>New here? Create an account</Link>
      {needsSetup.data?.needsSetup && <Link href="/(auth)/staff-setup" style={{ marginTop: 10, textAlign: 'center', fontFamily: F.bodyMed, color: C.inkSoft, fontSize: 12 }}>Set up the staff account</Link>}
    </AuthFrame>
  );
}
