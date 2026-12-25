import { useLocalSearchParams } from 'expo-router';

import { CompanyScreen } from '@/screens/company-screen';

export default function CompanyRoute() {
  const { company } = useLocalSearchParams<{ company: string }>();
  return <CompanyScreen companyKey={company} />;
}
