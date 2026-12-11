import { useOwnedShop } from './data';
import { NotificationPreviewButton } from './NotificationPreviewButton';

export function ShopNotificationButton() {
  const shop = useOwnedShop();
  return <NotificationPreviewButton shopMode shopName={shop.data?.shopName} />;
}
