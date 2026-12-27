import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { NewsButton } from '@/components/news-button';
import { TAB_BAR_HEIGHT, type } from '@/theme';

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        // The default bar is 49 high, which cuts off the labels.
        tabBarStyle: { height: TAB_BAR_HEIGHT + bottom },
        tabBarLabelStyle: type.caption,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Overview',
          tabBarButtonTestID: 'tab-overview',
          tabBarIcon: ({ color }) => <Icon name="donut_large" color={color} />,
        }}
      />
      <Tabs.Screen
        name="investments"
        options={{
          title: 'Investments',
          tabBarButtonTestID: 'tab-investments',
          tabBarIcon: ({ color }) => <Icon name="list" color={color} />,
          headerRight: () => <NewsButton />,
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarButtonTestID: 'tab-insights',
          tabBarIcon: ({ color }) => <Icon name="bar_chart" color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarButtonTestID: 'tab-settings',
          tabBarIcon: ({ color }) => <Icon name="settings" color={color} />,
        }}
      />
    </Tabs>
  );
}
