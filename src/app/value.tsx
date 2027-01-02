import { useLocalSearchParams } from 'expo-router';

import { ValueScreen } from '@/screens/value-screen';

export default function ValueRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ValueScreen id={id} />;
}
