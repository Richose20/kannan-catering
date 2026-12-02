import { useState } from 'react';
import { Text } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { AuthFrame } from '../../src/components/AuthFrame';
import { Field, GoldButton } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { C, F } from '../../src/theme';
export default function Register() {
  const router = useRouter();
  const register = useAuth((s) => s.register);
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' });
  const [errs, setErrs] = useState<Record<string, string>>({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const go = async () => {
    setErr(''); setErrs({}); setBusy(true);
    try { await register({ ...f, email: f.email || undefined }); router.replace('/(tabs)'); }
    catch (e: any) { setErr(e.message); if (e.details) setErrs(Object.fromEntries(Object.entries(e.details).map(([k, v]) => [k, (v as string[])[0]]))); }
    setBusy(false);
  };
  return (
    <AuthFrame title="Create account" subtitle="Register with your mobile number">
      <Field label="Full name" value={f.name} onChangeText={set('name')} error={errs.name} />
      <Field label="Mobile number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={10} error={errs.phone} />
      <Field label="Email (optional)" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={errs.email} />
      <Field label="Password (min 8 characters)" value={f.password} onChangeText={set('password')} secureTextEntry error={errs.password} />
      {err && !Object.keys(errs).length ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginBottom: 10 }}>{err}</Text> : null}
      <GoldButton title="Create account" onPress={go} loading={busy} disabled={!f.name || !f.phone || !f.password} />
      <Link href="/(auth)/login" style={{ marginTop: 16, textAlign: 'center', fontFamily: F.bodyMed, color: C.maroon, fontSize: 13 }}>Already registered? Log in</Link>
    </AuthFrame>
  );
}
