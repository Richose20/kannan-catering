import { useState } from 'react';
import { Text } from 'react-native';
import { Link } from 'expo-router';
import { AuthFrame } from '../../src/components/AuthFrame';
import { Field, GoldButton } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { C, F } from '../../src/theme';
export default function Login() {
  const login = useAuth((s) => s.login);
  const [phone, setPhone] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => { setErr(''); setBusy(true); try { await login(phone.trim(), pw); } catch (e: any) { setErr(e.message); } setBusy(false); };
  return (
    <AuthFrame title="Welcome back" subtitle="Log in to plan your celebration feast">
      <Field label="Mobile number or username" value={phone} onChangeText={setPhone} autoCapitalize="none" autoCorrect={false} placeholder="10-digit mobile (staff: username)" />
      <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry placeholder="Your password" onSubmitEditing={go} />
      {err ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginBottom: 10 }}>{err}</Text> : null}
      <GoldButton title="Log in" onPress={go} loading={busy} disabled={!phone || !pw} />
      <Link href="/(auth)/register" style={{ marginTop: 16, textAlign: 'center', fontFamily: F.bodyMed, color: C.maroon, fontSize: 13 }}>New here? Create an account</Link>
    </AuthFrame>
  );
}
