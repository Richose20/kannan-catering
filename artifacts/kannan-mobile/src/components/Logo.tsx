import { View } from 'react-native';
import { Image } from 'expo-image';
// The uploaded logo with its white background removed (transparent PNG). Aspect ratio preserved, never stretched or recoloured.
export const logoSource = require('../../assets/kannan-logo.png');
export const LOGO_RATIO = 809 / 803;
export function Logo({ height = 56 }: { height?: number; framed?: boolean; blend?: boolean }) {
  return <View><Image source={logoSource} contentFit="contain" style={{ height, width: height * LOGO_RATIO }} accessibilityLabel="Kannan A to Z Catering logo" /></View>;
}
