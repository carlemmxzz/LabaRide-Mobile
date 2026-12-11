import { themes } from './theme-tokens';

export type ReadFilter = 'All' | 'Unread' | 'Read';
export type TimeFilter = 'Any time' | 'Today' | 'Last 7 days';
type Item = { title: string; message: string; transactionId: number; createdAt: string; readAt?: string | null };
type IconName = 'clipboard' | 'clock' | 'bike' | 'package' | 'washing' | 'check';
type Tone = 'neutral' | 'amber' | 'blue' | 'purple' | 'green';
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const events: [string, IconName, Tone, string[]][] = [
  ['BookingPending', 'clipboard', 'neutral', ['Booking submitted', 'New laundry order', 'Booking awaiting approval', 'New booking']],
  ['Accepted', 'clipboard', 'neutral', ['Booking accepted', 'Order accepted', 'Booking confirmed']],
  ['ReadyEstimateUpdated', 'clipboard', 'neutral', ['Ready time updated', 'Ready estimate saved', 'Ready time changed', 'Ready estimate updated']],
  ['PickupQueued', 'clock', 'amber', ['Pickup awaiting rider', 'Pickup available', 'Pickup queued']],
  ['ReadyForDelivery', 'clock', 'amber', ['Laundry ready for delivery', 'Awaiting delivery rider', 'Delivery job available']],
  ['ReadyForCollection', 'clock', 'amber', ['Ready for collection', 'Awaiting customer collection', 'Customer collection selected', 'Ready for customer collection']],
  ['DeliveryAssigned', 'bike', 'blue', ['Delivery rider assigned', 'New delivery assignment', 'Delivery assigned']],
  ['DeliveryAccepted', 'bike', 'blue', ['Rider heading to laundry shop', 'Rider is on the way to the shop', 'Delivery job accepted', 'Delivery rider confirmed']],
  ['LaundryPickedUp', 'bike', 'blue', ['Laundry picked up', 'Laundry heading to shop', 'Pickup confirmed', 'Customer pickup complete']],
  ['CleanLaundryCollected', 'bike', 'blue', ['Rider collected your laundry', 'Rider collected the laundry', 'Shop collection confirmed', 'Clean laundry collected']],
  ['HandoffArrived', 'package', 'blue', ['Rider arrived at laundry shop', 'Rider arrived at the shop', 'Shop arrival recorded', 'Rider reached laundry shop', 'Your rider has arrived', 'Rider reached the customer', 'Customer arrival recorded', 'Rider reached delivery address', 'Your pickup rider has arrived', 'Rider reached pickup address', 'Pickup arrival recorded']],
  ['AtPartner', 'package', 'blue', ['Laundry reached the shop', 'Laundry has arrived', 'Shop drop-off recorded', 'Laundry at shop']],
  ['HandoffReleased', 'package', 'blue', ['Laundry handed to rider', 'Shop handover confirmed', 'Shop confirmed handover', 'Shop released laundry', 'Receipt confirmed', 'Customer confirmed receipt', 'Customer handover confirmed', 'Laundry handed over', 'Customer handed over laundry', 'Customer confirmed handover', 'Customer released laundry']],
  ['TripCompleted', 'package', 'amber', ['Rider delivered laundry to shop', 'Confirm laundry receipt', 'Pickup trip completed', 'Confirm your laundry receipt', 'Rider completed return delivery', 'Delivery trip completed']],
  ['LaundryReceived', 'washing', 'purple', ['Shop received your laundry', 'Laundry added to queue', 'Shop receipt confirmed', 'Laundry received', 'Queued']],
  ['Washing', 'washing', 'purple', ['Your laundry is being washed', 'Washing started', 'Laundry is being washed', 'Washing in progress']],
  ['Drying', 'washing', 'purple', ['Your laundry is being dried', 'Drying started', 'Laundry is being dried', 'Drying in progress']],
  ['Folding', 'washing', 'purple', ['Your laundry is being folded', 'Folding started', 'Laundry is being folded', 'Folding in progress']],
  ['Completed', 'check', 'green', ['Order complete', 'Order completed', 'Delivery complete', 'Order fulfilled']],
  ['PickupAssigned', 'bike', 'blue', ['Pickup rider assigned', 'New pickup assignment', 'Pickup assigned']],
  ['PickupAccepted', 'bike', 'blue', ['Pickup rider confirmed', 'Customer pickup confirmed', 'Pickup job accepted', 'Pickup accepted']],
  ['PickupEnRoute', 'bike', 'blue', ['Rider is on the way', 'Rider heading to customer', 'Pickup trip started']],
  ['OutForDelivery', 'bike', 'blue', ['Your laundry is on the way', 'Laundry out for delivery', 'Delivery trip started', 'Delivery in progress']],
  ['Delivered', 'package', 'blue', ['Your laundry has arrived', 'Laundry delivered', 'Delivery recorded']],
  ['Processing', 'washing', 'purple', ['Your laundry is being processed', 'Processing started', 'Order being processed', 'Processing in progress']],
];
const colors = {
  neutral: { background: '#ECEAF3', foreground: '#4A4560' },
  amber: { background: themes.shop.warningSoft, foreground: themes.shop.warning },
  blue: { background: themes.shop.infoSoft, foreground: themes.shop.info },
  purple: { background: themes.shop.soft, foreground: themes.shop.primary },
  green: { background: themes.shop.successSoft, foreground: themes.shop.successInk },
};
export function notificationPresentation(item: Pick<Item, 'title' | 'message'>) {
  const title = normalize(item.title);
  const found = title === 'bookingaccepted' && /arranging your laundry pickup/i.test(item.message)
    ? events.find(event => event[0] === 'PickupQueued')
    : events.find(([key, , , titles]) => normalize(key) === title || titles.some(alias => normalize(alias) === title));
  const [event, icon, tone] = found || ['Unknown', 'clipboard', 'neutral'] as const;
  return { event, icon, tone, ...colors[tone] };
}
export function matchesNotification(item: Item, search: string, read: ReadFilter, time: TimeFilter, now = new Date()) {
  if (read === 'Unread' && item.readAt || read === 'Read' && !item.readAt) return false;
  const query = search.trim().toLowerCase();
  if (query && !`${item.title} ${item.message} #${item.transactionId}`.toLowerCase().includes(query)) return false;
  if (time !== 'Any time') {
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    if (time === 'Last 7 days') start.setDate(start.getDate() - 6);
    const created = new Date(item.createdAt).getTime();
    if (created < start.getTime() || created > now.getTime() || !Number.isFinite(created)) return false;
  }
  return true;
}
export async function markNotificationsRead(ids: number[], mark: (id: number) => Promise<unknown>) {
  const successful: number[] = [], failed: number[] = [];
  for (let offset = 0; offset < ids.length; offset += 4) {
    const batch = ids.slice(offset, offset + 4);
    const results = await Promise.allSettled(batch.map(id => Promise.resolve().then(() => mark(id))));
    results.forEach((result, index) => (result.status === 'fulfilled' ? successful : failed).push(batch[index]));
  }
  return { successful, failed };
}
