import { Platform, ScrollView, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

type Props = ScrollViewProps & { bottomOffset?: number };

export function KeyboardAwareScrollViewCompat({
  bottomOffset = 36,
  keyboardShouldPersistTaps = 'handled',
  keyboardDismissMode = 'on-drag',
  ...props
}: Props) {
  const keyboardProps = { ...props, keyboardShouldPersistTaps, keyboardDismissMode };
  if (Platform.OS === 'web') return <ScrollView {...keyboardProps} />;
  return <KeyboardAwareScrollView {...keyboardProps} bottomOffset={bottomOffset} />;
}
