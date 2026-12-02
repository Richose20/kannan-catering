import { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthFrame } from '../../src/components/AuthFrame';
import { Field, GoldButton } from '../../src/components/ui';
import { useAuth } from '../../src/store/auth';
import { C, F } from '../../src/theme';

export default function StaffSetup() {
  const router = useRouter();
  const setupStaff = useAuth((s) => s.setupStaff);
  const [form, setForm] = useState({ name: '', phone: '', username: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async () => {
    setError('');
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      await setupStaff({ name: form.name.trim(), phone: form.phone.trim(), username: form.username.trim().toLowerCase(), password: form.password });
      router.replace('/(staff)');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not set up the staff account.'); }
    finally { setBusy(false); }
  };
  return (
    <AuthFrame title="Set up the staff account" subtitle="Create the first Super Admin for this catering business">
      <Field label="Your name" value={form.name} onChangeText={set('name')} autoCapitalize="words" placeholder="Name" />
      <Field label="Mobile number" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={10} placeholder="10-digit mobile" />
      <Field label="Username" value={form.username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false} placeholder="Choose a staff username" />
      <Field label="Password (10+ characters)" value={form.password} onChangeText={set('password')} secureTextEntry placeholder="Create a strong password" />
      <Field label="Confirm password" value={form.confirm} onChangeText={set('confirm')} secureTextEntry placeholder="Re-enter password" onSubmitEditing={submit} />
      {error ? <Text style={{ color: C.danger, fontFamily: F.body, fontSize: 12, marginBottom: 10 }}>{error}</Text> : null}
      <GoldButton title="Create Super Admin" onPress={submit} loading={busy} disabled={!form.name || !form.phone || !form.username || form.password.length < 10 || !form.confirm} />
    </AuthFrame>
  );
}
