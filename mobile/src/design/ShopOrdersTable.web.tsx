import type { CSSProperties } from "react";
import { CustomerAvatar, OrderStatusPill } from "./RecentOrdersTable.web";
import { money, usePalette } from "./ui";
import { shopOrderStatus, shopOrderTiming, shopOrderTransport } from "./shop-orders";
import type { ShopOrderSortColumn } from "./shop-orders";
import type { ShopOrdersTableProps } from "./ShopOrdersTable";
import { useOrderRowMotion } from "./useOrderRowMotion.web";
import "./shop-orders-table.css";

const columns = [
  ["id", "Order"], ["customer", "Customer"], ["service", "Service / weight"],
  ["status", "Status / progress"], ["schedule", "Schedule (PHT)"], ["total", "Total"],
] as const;

export function ShopOrdersTable({ orders, onOrder, formatTime, renderProgress, sort, onSort, footer }: ShopOrdersTableProps) {
  const palette = usePalette();
  const { body, captureRows } = useOrderRowMotion(JSON.stringify([orders.map(order => order.id), sort]));
  function animateSort(column: ShopOrderSortColumn) {
    captureRows();
    onSort(column);
  }
  const colors = {
    "--recent-accent": palette.primary, "--recent-soft": palette.soft, "--recent-line": palette.line,
    "--recent-surface": palette.surface, "--recent-ink": palette.ink, "--recent-muted": palette.muted,
  } as CSSProperties;
  return <section className="recent-orders shop-orders-table" style={colors} aria-label="Order results">
    <div className="shop-orders-compact-sort">
      <label>Sort by <select value={sort?.column || ""} onChange={event => animateSort(event.currentTarget.value as ShopOrderSortColumn)}>
        <option value="" disabled>Date placed</option>
        {columns.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      {sort && <button type="button" onClick={() => animateSort(sort.column)} aria-label="Reverse sort direction">{sort.descending ? "↓ Descending" : "↑ Ascending"}</button>}
    </div>
    <div role="table" aria-label="Laundry orders">
      <div role="row" className="recent-orders-row recent-orders-header">
        {columns.map(([id, label]) => <div role="columnheader" key={id} data-column={id}
          aria-sort={sort?.column === id ? sort.descending ? "descending" : "ascending" : "none"}>
          <button type="button" onClick={() => animateSort(id)}>
            {label}{sort?.column === id && <span aria-hidden="true" className={sort.descending ? "descending" : ""}>↑</span>}
          </button>
        </div>)}
      </div>
      <div role="rowgroup" className="recent-orders-body" ref={body}>
        {orders.map(order => {
          const timing = shopOrderTiming(order);
          const reference = order.orderReference || `#${order.id}`;
          const name = order.userName.trim() || "Customer";
          return <div role="row" className="recent-orders-row" key={order.id} data-order-row={order.id} data-testid={`shop-order-${order.id}`} onClick={() => onOrder(order)}>
            <div role="cell" data-column="id" title={reference}>{reference}</div>
            <div role="cell" data-column="customer">
              <button type="button" aria-label={`View order ${order.id}, ${order.userName}`} onClick={event => { event.stopPropagation(); onOrder(order); }}>
                <CustomerAvatar name={name} userId={order.userId} photoUrl={order.customerPhotoUrl} /><span>{name}</span>
              </button>
            </div>
            <div role="cell" data-column="service"><strong>{order.serviceName} · {Number(order.kiloAmount)} kg</strong><small>{shopOrderTransport(order)}</small></div>
            <div role="cell" data-column="status"><OrderStatusPill status={shopOrderStatus(order)} />{renderProgress(order)}</div>
            <div role="cell" data-column="schedule"><small>{timing.label}</small>{formatTime(timing.value)}</div>
            <div role="cell" data-column="total">{money(order.totalAmount)}</div>
          </div>;
        })}
      </div>
    </div>
    <div className="shop-orders-table-footer">{footer}</div>
  </section>;
}
