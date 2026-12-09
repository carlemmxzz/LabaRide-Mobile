import { View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { RiderHeader } from './RiderHeader';
import { Button, Card, Screen, Txt, styles } from './ui';
import { RiderPerformanceOverview } from './RiderPerformanceOverview';
import { useRiderJobUpdates } from './useRiderJobUpdates';
import { useAuthStore } from '../store/authStore';

export function RiderOverviewDashboardDesign() {
  const user = useAuthStore(state => state.user);
  useRiderJobUpdates(!!user?.isRider);
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const buttonStyle = { minHeight: 48, minWidth: wide ? 220 : undefined };
  return <Screen header={<RiderHeader />} back={false}>
    <View style={styles.stack}>
      <RiderPerformanceOverview />
      <Card style={{ gap: 12 }}>
        <Txt style={styles.heading}>Ready for your next trip?</Txt>
        <Txt style={styles.muted}>Go online, accept a pickup or delivery, and follow the trip steps in My deliveries. Each trip ends at its destination; you do not wait while laundry is washed.</Txt>
        <View testID="rider-dashboard-actions" style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', justifyContent: 'flex-start', gap: 10 }}>
          <Button title="Browse order requests" style={buttonStyle} onPress={() => router.push('/rider/available')} />
          <Button title="Open my deliveries" style={buttonStyle} outline onPress={() => router.push('/rider/jobs')} />
        </View>
      </Card>
    </View>
  </Screen>;
}
