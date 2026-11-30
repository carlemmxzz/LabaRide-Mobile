import type { Order } from "./data";

export type OrderSection = "Active" | "Past";
export type ShopOrderFilter = "All" | "In progress" | Order["status"];
export const activeStatuses: Order["status"][] = ["Pending", "Accepted", "Queued", "Processing", "Ready"];
export const pastStatuses: Order["status"][] = ["Completed", "Cancelled"];

export function shopOrderStatus(order: Pick<Order, "status" | "workflowStatus">): Order["status"] {
  const stage = order.workflowStatus;
  if (!stage) return order.status;
  if (stage === "Completed" || stage === "Cancelled") return stage;
  if (stage === "BookingPending") return "Pending";
  if (stage === "LaundryReceived") return "Queued";
  if (["Processing", "Washing", "Drying", "Folding"].includes(stage)) return "Processing";
  if (["ReadyForCollection", "ReadyForDelivery", "DeliveryAssigned", "DeliveryAccepted", "CleanLaundryCollected", "OutForDelivery", "Delivered"].includes(stage)) return "Ready";
  return "Accepted";
}

type ShopOrderAction = { title: string } & ({ action: string; status?: never } | { status: Order["status"]; action?: never });
const managedActions: Record<string, ShopOrderAction> = {
  BookingPending: { action: "confirmBooking", title: "Accept order" },
  AtPartner: { action: "receive", title: "Confirm laundry received" },
  LaundryReceived: { action: "startProcessing", title: "Start processing" },
  Processing: { action: "ready", title: "Mark laundry ready" },
  ReadyForCollection: { action: "completeCollection", title: "Confirm customer collected laundry" },
};

export function shopOrderAction(order: Pick<Order, "workflowStatus" | "status" | "deliveryType">): ShopOrderAction | undefined {
  if (order.workflowStatus) {
    return managedActions[shopOrderStatus(order) === "Processing" ? "Processing" : order.workflowStatus];
  }
  switch (order.status) {
    case "Pending": return { status: "Accepted", title: "Accept order" };
    case "Accepted": return { status: "Queued", title: "Confirm laundry received" };
    case "Queued": return { status: "Processing", title: "Start processing" };
    case "Processing": return { status: "Ready", title: "Mark laundry ready" };
    case "Ready": return { status: "Completed", title: order.deliveryType === "Deliver" ? "Confirm delivered to customer" : "Confirm customer collected laundry" };
  }
}

export function orderIsPast(order: Order) {
  return pastStatuses.includes(shopOrderStatus(order));
}

export function matchesOrderFilter(order: Order, filter: ShopOrderFilter) {
  const status = shopOrderStatus(order);
  return filter === "All" || (filter === "In progress" ? ["Accepted", "Queued", "Processing"].includes(status) : status === filter);
}

export type ShopOrderSortColumn = "id" | "customer" | "service" | "status" | "schedule" | "total";
export type ShopOrderSort = { column: ShopOrderSortColumn; descending: boolean };
const naturalOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function sortValue(order: Order, column: ShopOrderSortColumn) {
  switch (column) {
    case "id": return order.orderReference || String(order.id);
    case "customer": return order.userName;
    case "service": return order.serviceName;
    case "status": return shopOrderStatus(order);
    case "schedule": return Date.parse(shopOrderTiming(order).value);
    case "total": return Number(order.totalAmount);
  }
}

export function visibleShopOrders(orders: Order[], section: OrderSection, filter: ShopOrderFilter, query: string, oldestFirst = false, sort?: ShopOrderSort) {
  const search = query.trim().toLowerCase().replace(/^#/, "");
  return orders.filter(order => orderIsPast(order) === (section === "Past") && matchesOrderFilter(order, filter) &&
    `${order.id} ${order.orderReference || ""} ${order.userName} ${order.serviceName}`.toLowerCase().includes(search))
    .sort((a, b) => {
      if (sort) {
        const left = sortValue(a, sort.column);
        const right = sortValue(b, sort.column);
        const result = typeof left === "number" && typeof right === "number"
          ? left - right : naturalOrder.compare(String(left), String(right));
        if (result) return result * (sort.descending ? -1 : 1);
      }
      return (Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id) * (oldestFirst ? 1 : -1);
    });
}

export function shopOrderProgress(order: Order) {
  const labels: Record<string, string> = {
    BookingPending: "Awaiting your approval", PickupQueued: "Awaiting a pickup rider", PickupAssigned: "Pickup rider assigned",
    PickupAccepted: "Pickup rider confirmed", PickupEnRoute: "Pickup en route", LaundryPickedUp: "Laundry on the way to shop",
    AtPartner: order.collectionMethod === "ShopPickup" ? "Awaiting shop receipt" : "Awaiting customer drop-off",
    LaundryReceived: "Received · in queue", Processing: "Laundry in progress", Washing: "Laundry in progress", Drying: "Laundry in progress", Folding: "Laundry in progress",
    ReadyForCollection: "Awaiting customer collection", ReadyForDelivery: "Awaiting a delivery rider", DeliveryAssigned: "Delivery rider assigned",
    DeliveryAccepted: "Delivery rider confirmed", CleanLaundryCollected: "Collected by delivery rider", OutForDelivery: "Out for delivery",
    Delivered: "Awaiting delivery confirmation", Completed: "Order completed", Cancelled: "Order cancelled",
  };
  if (order.workflowStatus) return labels[order.workflowStatus] || order.workflowStatus.replace(/([a-z])([A-Z])/g, "$1 $2");
  return { Pending: "Awaiting your approval", Accepted: "Awaiting laundry arrival", Queued: "Received · in queue", Processing: "Laundry in progress",
    Ready: order.deliveryType === "Deliver" ? "Arrange return delivery" : "Awaiting customer collection", Completed: "Order completed", Cancelled: "Order cancelled" }[order.status];
}

export function shopOrderTiming(order: Order) {
  if (shopOrderStatus(order) === "Completed" && order.completedAt) return { label: "Completed", value: order.completedAt };
  if (shopOrderStatus(order) === "Cancelled" && order.cancelledAt) return { label: "Cancelled", value: order.cancelledAt };
  if (orderIsPast(order)) return { label: order.updatedAt ? "Last updated" : "Placed", value: order.updatedAt || order.createdAt };
  if (order.requestedPickupAt && ["Pending", "Accepted"].includes(shopOrderStatus(order)) && !order.receivedAt)
    return { label: "Requested pickup", value: order.confirmedPickupAt || order.requestedPickupAt };
  if (order.estimatedReadyAt && ["Queued", "Processing"].includes(shopOrderStatus(order)))
    return { label: "Estimated ready", value: order.estimatedReadyAt };
  if (shopOrderStatus(order) === "Ready" && order.readyAt) return { label: "Ready since", value: order.readyAt };
  return { label: "Placed", value: order.createdAt };
}

export function shopOrderTransport(order: Order) {
  return `${order.collectionMethod === "ShopPickup" ? "Rider pickup" : "Drop-off"} → ${order.deliveryType === "Deliver" ? "Delivery" : "Customer collection"}`;
}
