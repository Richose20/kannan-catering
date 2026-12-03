import { Platform, ScrollView, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

type Props = ScrollViewProps & { bottomOffset?: number };

export function KeyboardAwareScrollViewCompat({ bottomOffset = 20, ...props }: Props) {
  if (Platform.OS === 'web') return <ScrollView {...props} />;
  return <KeyboardAwareScrollView {...props} bottomOffset={bottomOffset} />;
}
