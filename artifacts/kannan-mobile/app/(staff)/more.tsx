import { Redirect } from 'expo-router';
// The "Everything" app grid lives in the shell's More sheet; keep old links working.
export default function More() { return <Redirect href={'/(staff)' as never} />; }
