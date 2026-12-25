import { useLocalSearchParams } from 'expo-router';

import { EditScreen } from '@/screens/edit-screen';

export default function EditRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditScreen id={id} />;
}
