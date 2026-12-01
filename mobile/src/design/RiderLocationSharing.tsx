import { toast } from "./toast-service";
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';
import { Bike, ChevronDown, ChevronUp, MapPin, Power } from 'lucide-react-native';
import * as Location from 'expo-location';
import { useQuery } from '@tanstack/react-query';
import { API_URL } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { api, message } from './data';
import { Button, Card, Txt, usePalette } from './ui';

const travellingStages = ['PickupAccepted', 'PickupEnRoute', 'LaundryPickedUp', 'DeliveryAccepted', 'CleanLaundryCollected', 'OutForDelivery'];
type SharingState = { enabled: boolean; busy: boolean; activeJobs: number; paused: boolean; lastSent: string; error: string; start: () => Promise<void>; stop: () => void };
const SharingContext = createContext<SharingState | null>(null);

export function RiderLocationSharingProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore(state => state.user);
  const token = useAuthStore(state => state.token);
  const jobs = useQuery({ queryKey: ['delivery', 'rider', user?.id], queryFn: () => api.get<{ rider: { online: boolean }; jobs: { id: number; status: string; order: { status: string } }[] }>('/delivery/rider'), enabled: !!user?.isRider, refetchInterval: 15000 });
  const active = jobs.data?.jobs.filter(job => job.status === 'Accepted' && travellingStages.includes(job.order.status)) || [];
  const assignmentKey = active.map(job => job.id).sort((a, b) => a - b).join(',');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const [lastSent, setLastSent] = useState('');
  const [error, setError] = useState('');
  const starting = useRef(false);
  const announceStart = useRef(false);
  useEffect(() => { const listener = AppState.addEventListener('change', state => setForeground(state === 'active')); return () => listener.remove(); }, []);
  useEffect(() => { setEnabled(false); setLastSent(''); setError(''); }, [user?.id]);
  useEffect(() => { if (enabled && jobs.isSuccess && !assignmentKey) { setEnabled(false); setLastSent(''); } }, [enabled, jobs.isSuccess, assignmentKey]);
  async function start() {
    if (starting.current || !active.length) return;
    starting.current = true; setBusy(true); setError('');
    try {
      if (Platform.OS === 'web' && !window.isSecureContext) throw new Error('Browser location sharing needs HTTPS or localhost. Use the mobile app when testing over an HTTP Wi-Fi address.');
      if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') throw new Error('Allow location access to share your position with the customer and laundry shop. You can enable it in your device or browser settings.');
      announceStart.current = true;
      setEnabled(true);
    } catch (failure) { setError(message(failure)); }
    finally { starting.current = false; setBusy(false); }
  }
  useEffect(() => {
    if (!enabled || !foreground || !assignmentKey || !token) return;
    let live = true, gpsPending = false, lastAttempt = 0;
    let subscription: Location.LocationSubscription | undefined;
    let uploading: Promise<void> | null = null;
    const sessionId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
    async function send(body: object) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(`${API_URL}/api/delivery/location`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body), signal: controller.signal, ...(Platform.OS === 'web' ? { keepalive: true } : {}) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || 'Could not share location. Check your connection.');
        return result.data;
      } finally { clearTimeout(timeout); }
    }
    function publish(position: Location.LocationObject) {
      if (!live || uploading || Date.now() - lastAttempt < 10000) return;
      lastAttempt = Date.now();
      uploading = (async () => {
        try {
          const result = await send({ sharing: true, sessionId, latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, capturedAt: Math.round(position.timestamp) });
          if (live && result.sharedJobs > 0) { setLastSent(result.receivedAt); setError('');
            if (announceStart.current) { announceStart.current = false; toast.info({ title: 'Location sharing on', message: 'Customers can follow your delivery.' }); }
          }
        } catch (failure) { if (live) setError(`Location was not shared. ${message(failure)}`); }
        finally { uploading = null; }
      })();
    }
    async function sample() {
      if (!live || gpsPending || uploading) return;
      gpsPending = true;
      try { const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }); if (live) publish(position); }
      catch (failure) { if (live) setError(`Could not get a current GPS reading. ${message(failure)}`); }
      finally { gpsPending = false; }
    }
    void Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 }, publish, reason => { if (live) setError(`GPS updates paused. ${reason}`); })
      .then(result => { if (live) subscription = result; else result.remove(); })
      .catch(failure => { if (live) setError(message(failure)); });
    void sample();
    const timer = setInterval(() => { void sample(); }, 15000);
    return () => {
      live = false; subscription?.remove(); clearInterval(timer);
      // Stop after the last upload; a session-scoped stop cannot erase a newer watcher.
      void (async () => { try { await uploading; await send({ sharing: false, sessionId }); } catch {} })();
    };
  }, [enabled, foreground, assignmentKey, token]);
  const state: SharingState = { enabled, busy, activeJobs: active.length, paused: !foreground || !active.length, lastSent, error, start, stop: () => { announceStart.current = false; setEnabled(false); setLastSent(''); setError(''); toast.info({ title: 'Location sharing off' }); } };
  return <SharingContext.Provider value={state}>{children}</SharingContext.Provider>;
}

export function RiderLocationSharingControl({ online, availabilityBusy = false, onToggleOnline, onUpdatePosition }: {
  online?: boolean; availabilityBusy?: boolean; onToggleOnline?: () => void; onUpdatePosition?: () => void;
}) {
  const sharing = useContext(SharingContext);
  const palette = usePalette();
  const [expanded, setExpanded] = useState(false);
  if (!sharing) return null;
  const status = !sharing.enabled ? 'Off' : sharing.error ? 'Needs attention' : sharing.paused ? 'Paused' : sharing.lastSent ? 'On' : 'Getting location…';
  const sharingColor = sharing.enabled && !sharing.paused && !sharing.error ? palette.success : palette.warning;
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingHorizontal: 14, paddingVertical: 12 };
  return <Card style={{ padding: 0, gap: 0, borderRadius: 20, overflow: 'hidden' }}>
    {onToggleOnline && <View style={[row, { backgroundColor: online ? palette.successSoft : palette.surface }]}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: online ? '#DDF3E9' : palette.line, alignItems: 'center', justifyContent: 'center' }}>
        <Bike size={21} color={online ? palette.successInk : palette.muted} />
        <View style={{ position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: 'white', backgroundColor: online ? palette.success : palette.muted }} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Txt style={{ fontSize: 15, fontWeight: '700' }}>{online ? "You're online" : "You're offline"}</Txt><Txt style={{ fontSize: 12, lineHeight: 16, color: palette.muted }}>{online ? 'Ready for pickups & deliveries' : 'Go online to receive jobs'}</Txt></View>
      <Button title={online ? 'Go offline' : 'Go online'} compact outline busy={availabilityBusy} onPress={onToggleOnline} icon={<Power size={14} color={palette.primary} />} style={{ minHeight: 44, paddingHorizontal: 10 }} />
    </View>}
    <View style={[row, { borderTopWidth: onToggleOnline ? 1 : 0, borderColor: palette.line }]}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center' }}><MapPin size={21} color={palette.muted} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Txt style={{ fontSize: 14, fontWeight: '600' }}>Location sharing</Txt><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: sharingColor }} /><Txt style={{ fontSize: 12, color: palette.muted }}>{status}</Txt></View></View>
      <Button title={sharing.enabled ? 'Stop sharing' : 'Start sharing'} accessibilityLabel={sharing.enabled ? 'Stop sharing location' : 'Start sharing location'} compact busy={sharing.busy} disabled={!sharing.enabled && !sharing.activeJobs} onPress={() => { if (sharing.enabled) sharing.stop(); else void sharing.start(); }} style={{ minHeight: 44, paddingHorizontal: 10 }} />
    </View>
    {!!sharing.error && <Txt accessibilityRole="alert" style={{ paddingHorizontal: 14, paddingBottom: 12, fontSize: 12, color: palette.danger }}>{sharing.error}</Txt>}
    <Pressable accessibilityRole="button" accessibilityLabel="How location sharing works" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ minHeight: 44, paddingHorizontal: 14, borderTopWidth: 1, borderColor: palette.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Txt style={{ fontSize: 12, fontWeight: '600', color: palette.primary }}>How location sharing works</Txt>{expanded ? <ChevronUp size={16} color={palette.primary} /> : <ChevronDown size={16} color={palette.primary} />}
    </Pressable>
    {expanded && <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
      <Txt style={{ fontSize: 12, lineHeight: 18, color: palette.muted }}>Shares with the customer and laundry shop for your {sharing.activeJobs} active {sharing.activeJobs === 1 ? 'job' : 'jobs'}. Keep LabaRide open in the foreground. Switching to another app or locking the phone pauses updates. Sharing ends when your jobs finish.</Txt>
      {!sharing.activeJobs && <Txt style={{ fontSize: 12, color: palette.muted }}>Accept a trip to start sharing your location.</Txt>}
      {!!sharing.lastSent && sharing.enabled && <Txt style={{ fontSize: 12, color: palette.muted }}>Last sent {new Date(sharing.lastSent).toLocaleTimeString()}</Txt>}
      {onUpdatePosition && <Button title="Update dispatch position" outline compact busy={availabilityBusy} onPress={onUpdatePosition} style={{ alignSelf: 'flex-start', minHeight: 44 }} />}
    </View>}
  </Card>;
}
