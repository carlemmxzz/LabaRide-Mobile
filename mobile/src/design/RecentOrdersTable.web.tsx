import { useRef, useState, type CSSProperties } from "react";
import { API_URL } from "../api/client";
import { money, usePalette } from "./ui";
import { shopOrderStatus } from "./shop-orders";
import type { RecentOrdersTableProps } from "./RecentOrdersTable";
import { useOrderRowMotion } from "./useOrderRowMotion.web";
import "./recent-orders.css";

const recentOrderLimit = 8;
const columns = [
  { key: "id", label: "Order", numeric: true },
  { key: "customer", label: "Customer" },
  { key: "date", label: "Date", numeric: true },
  { key: "service", label: "Service" },
  { key: "status", label: "Status" },
  { key: "total", label: "Total", numeric: true },
] as const;
type Column = (typeof columns)[number];
type SortKey = Column["key"];
const filters = ["All", "Pending", "Ready", "Completed"] as const;
const dateFormat = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });

export function CustomerAvatar({ name, userId, photoUrl }: { name: string; userId: number; photoUrl?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  const src = photoUrl && new RegExp(`^/api/users/${userId}/photo\\?v=\\d+$`).test(photoUrl) ? `${API_URL.replace(/\/$/, "")}${photoUrl}` : undefined;
  return <span className="recent-orders-avatar" aria-hidden="true">
    {src && src !== failedUrl ? <img src={src} alt="" onError={() => setFailedUrl(src)} /> : initials}
  </span>;
}

export function OrderStatusPill({ status }: { status: string }) {
  return <span className="recent-orders-status" data-status={status}>{status}</span>;
}

export function RecentOrdersTable({ orders, onOrder, onViewAll }: RecentOrdersTableProps) {
  const palette = usePalette();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: "date", descending: true });
  const scroll = useRef<HTMLDivElement>(null);

  const query = search.trim().toLowerCase().replace(/^#/, "");
  const recent = [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id).slice(0, recentOrderLimit);
  const matches = recent.map(order => ({
    id: order.id, reference: order.orderReference || `#${order.id}`, customer: order.userName, date: Date.parse(order.createdAt),
    service: order.serviceName, status: shopOrderStatus(order), total: Number(order.totalAmount),
    userId: order.userId, photoUrl: order.customerPhotoUrl,
  })).filter(row => `${row.id} ${row.reference} ${row.customer} ${row.service} ${row.status}`.toLowerCase().includes(query));
  const rows = matches.filter(row => filter === "All" || row.status === filter);
  rows.sort((a, b) => {
    const left = sort.key === "id" ? a.reference : a[sort.key];
    const right = sort.key === "id" ? b.reference : b[sort.key];
    const order = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), undefined, { numeric: sort.key === "id" });
    return order * (sort.descending ? -1 : 1) || b.id - a.id;
  });
  const { body, captureRows } = useOrderRowMotion(JSON.stringify([rows.map(row => row.id), sort, search, filter]));

  function update(change: () => void) {
    captureRows();
    change();
    if (scroll.current) scroll.current.scrollTop = 0;
  }

  const colors = {
    "--recent-accent": palette.primary, "--recent-soft": palette.soft, "--recent-line": palette.line,
    "--recent-surface": palette.surface, "--recent-ink": palette.ink, "--recent-muted": palette.muted,
  } as CSSProperties;
  const sortLabel = columns.find(column => column.key === sort.key)?.label;

  return <section aria-label="Recent orders" className="recent-orders" style={colors}>
    <div className="recent-orders-title">
      <div><h2>Recent orders</h2><p>{recent.length ? `Latest ${recent.length} ${recent.length === 1 ? "order" : "orders"}` : "No orders yet"}</p></div>
      <button type="button" className="recent-orders-view" onClick={onViewAll}>View all</button>
    </div>
    <div className="recent-orders-tools">
      <div className="recent-orders-chips" aria-label="Filter by order status">{filters.map(value =>
        <button type="button" key={value} aria-pressed={value === filter} onClick={() => update(() => setFilter(value))}>
          {value} <span>{value === "All" ? matches.length : matches.filter(row => row.status === value).length}</span>
        </button>)}</div>
      <input className="recent-orders-search" type="search" aria-label="Search recent orders" placeholder="Search recent orders" value={search}
        onChange={event => { const value = event.currentTarget.value; update(() => setSearch(value)); }} />
      <span className="recent-orders-sort-note">Sorted by {sortLabel}, {sort.key === "date" ? sort.descending ? "newest first" : "oldest first" : sort.descending ? "descending" : "ascending"}</span>
    </div>
    <div className="recent-orders-scroll" ref={scroll}>
      <div role="table" aria-label="Shop orders">
        <div role="row" className="recent-orders-row recent-orders-header">{columns.map(column =>
          <div role="columnheader" key={column.key} data-column={column.key} aria-sort={sort.key === column.key ? sort.descending ? "descending" : "ascending" : "none"}>
            <button type="button" onClick={() => update(() => setSort(current => ({
              key: column.key, descending: current.key === column.key ? !current.descending : "numeric" in column,
            })))}>
              {column.label}{sort.key === column.key && <span aria-hidden="true" className={sort.descending ? "descending" : ""}>↑</span>}
            </button>
          </div>)}</div>
        <div role="rowgroup" ref={body} className="recent-orders-body">{rows.map(row => {
          const name = row.customer.trim() || "Customer";
          return <div role="row" key={row.id} data-order-row={row.id} className="recent-orders-row" onClick={() => onOrder(row.id)}>
            <div role="cell" data-column="id">{row.reference}</div>
            <div role="cell" data-column="customer"><button type="button" aria-label={`Open order ${row.reference} for ${name}`} onClick={event => { event.stopPropagation(); onOrder(row.id); }}>
              <CustomerAvatar name={name} userId={row.userId} photoUrl={row.photoUrl} /><span title={name}>{name}</span>
            </button></div>
            <div role="cell" data-column="date">{Number.isFinite(row.date) ? dateFormat.format(row.date) : "—"}</div>
            <div role="cell" data-column="service" title={row.service}>{row.service}</div>
            <div role="cell" data-column="status"><OrderStatusPill status={row.status} /></div>
            <div role="cell" data-column="total">{money(row.total)}</div>
          </div>;
        })}</div>
      </div>
      {!rows.length && <p className="recent-orders-empty">{orders.length ? "No orders match these filters." : "No orders yet."}</p>}
    </div>
    <div className="recent-orders-footer">
      <span role="status">{`Showing ${rows.length} of ${recent.length} recent ${recent.length === 1 ? "order" : "orders"}`}</span>
    </div>
  </section>;
}
