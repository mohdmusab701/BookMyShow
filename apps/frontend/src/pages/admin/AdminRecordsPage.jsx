import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiSearch } from "react-icons/fi";
import toast from "react-hot-toast";
import {
  getAdminAuditLogs,
  getAdminBookings,
  getAdminPayments,
  getAdminUsers,
  setAdminUserStatus,
} from "../../apis";
import { useAuth } from "../../context/AuthContext";

const pageConfig = {
  bookings: {
    title: "Bookings",
    subtitle: "Customer booking records. Only successful verified payments create confirmed bookings.",
    get: getAdminBookings,
    statuses: ["CONFIRMED", "CANCELLED", "FAILED"],
  },
  payments: {
    title: "Payments",
    subtitle: "Captured payment records backed by confirmed bookings. Failed attempts and refunds are not persisted.",
    get: getAdminPayments,
    statuses: [],
  },
  users: {
    title: "Customers",
    subtitle: "Review registered accounts and suspend or restore standard customer access.",
    get: getAdminUsers,
    statuses: ["ACTIVE", "SUSPENDED"],
  },
  "audit-logs": {
    title: "Audit log",
    subtitle: "Successful administrator write operations are recorded with actor and route details.",
    get: getAdminAuditLogs,
    statuses: [],
  },
};

const dateTime = (value) => value ? new Date(value).toLocaleString() : "—";
const amount = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const AdminRecordsPage = ({ type }) => {
  const config = pageConfig[type];
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [stableSearch, setStableSearch] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStableSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = useQuery({
    queryKey: ["admin-records", type, page, stableSearch, status, date],
    queryFn: async () => (await config.get({
      page,
      limit: 15,
      search: stableSearch || undefined,
      status: status || undefined,
      date: date || undefined,
    })).data,
  });
  const userStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }) => setAdminUserStatus(id, nextStatus),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-records", "users"] });
      toast.success("Customer status updated");
    },
    onError: (error) => toast.error(error?.response?.data?.message || "Could not update customer status"),
  });

  const columns = {
    bookings: [
      { label: "Reference", render: (item) => <><p className="font-semibold">{item.bookingRef}</p><p className="mt-1 text-xs text-gray-500">{item.seats?.join(", ")}</p></> },
      { label: "Customer", render: (item) => <><p>{item.userId?.name || "User unavailable"}</p><p className="mt-1 text-xs text-gray-500">{item.userId?.email}</p></> },
      { label: "Screening", render: (item) => <><p>{item.showId?.movie?.title || "Movie unavailable"}</p><p className="mt-1 text-xs text-gray-500">{item.showId?.theater?.name} · {item.showId?.date} {item.showId?.startTime}</p></> },
      { label: "Total", render: (item) => amount(item.bookingFee?.total) },
      { label: "Status / date", render: (item) => <><StatusBadge status={item.status} /><p className="mt-1 text-xs text-gray-500">{dateTime(item.bookingDateTime)}</p></> },
    ],
    payments: [
      { label: "Booking", render: (item) => <><p className="font-semibold">{item.bookingRef}</p><p className="mt-1 text-xs text-gray-500">{item.paymentMethod}</p></> },
      { label: "Customer", render: (item) => <><p>{item.userId?.name || "User unavailable"}</p><p className="mt-1 text-xs text-gray-500">{item.userId?.email}</p></> },
      { label: "Payment IDs", render: (item) => <><p className="max-w-[200px] truncate text-xs">Payment: {item.paymentId}</p><p className="mt-1 max-w-[200px] truncate text-xs text-gray-500">Order: {item.orderId}</p></> },
      { label: "Captured", render: (item) => amount(item.bookingFee?.total) },
      { label: "Date", render: (item) => dateTime(item.bookingDateTime) },
    ],
    users: [
      { label: "Customer", render: (item) => <><p className="font-semibold">{item.name || "New customer"}</p><p className="mt-1 text-xs text-gray-500">{item.email}</p></> },
      { label: "Phone", render: (item) => item.phone || "—" },
      { label: "Role", render: (item) => <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold uppercase text-gray-600">{item.role}</span> },
      { label: "Account", render: (item) => <><StatusBadge status={item.status || "ACTIVE"} /><p className="mt-1 text-xs text-gray-500">{item.activateUser ? "Profile complete" : "Profile incomplete"}</p></> },
      { label: "Joined", render: (item) => dateTime(item.createdAt) },
    ],
    "audit-logs": [
      { label: "Administrator", render: (item) => <><p className="font-semibold">{item.actorId?.name || "Administrator"}</p><p className="mt-1 text-xs text-gray-500">{item.actorEmail}</p></> },
      { label: "Action", render: (item) => <><span className="rounded-md bg-gray-100 px-2 py-1 text-[10px] font-bold">{item.method}</span><p className="mt-2 max-w-[300px] break-all text-xs">{item.path}</p></> },
      { label: "Result", render: (item) => item.statusCode },
      { label: "Timestamp", render: (item) => dateTime(item.createdAt) },
    ],
  }[type];

  const items = query.data?.items || [];
  const pageCount = query.data?.pages || 1;
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--bms-primary)]">Platform data</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{config.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-500">{config.subtitle}</p>
      </div>

      <div className="bms-surface flex flex-wrap items-center gap-3 p-3">
        <label className="relative min-w-[220px] flex-1">
          <FiSearch aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${config.title.toLowerCase()}...`} className="h-10 w-full rounded-xl border border-gray-200 pl-9 pr-3 text-sm" />
        </label>
        {config.statuses.length > 0 && (
          <>
            <label htmlFor="record-status" className="sr-only">Filter by status</label>
            <select id="record-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm">
              <option value="">All statuses</option>
              {config.statuses.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </>
        )}
        {(type === "bookings" || type === "payments") && (
          <label className="text-xs text-gray-500">Date <input aria-label="Filter by date" type="date" value={date} onChange={(event) => { setDate(event.target.value); setPage(1); }} className="ml-2 h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-800" /></label>
        )}
      </div>

      <div className="bms-surface overflow-hidden">
        {query.isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="bms-skeleton h-12 rounded-lg" />)}</div>
        ) : query.isError ? (
          <div role="alert" className="p-6"><p className="font-semibold">Could not load {config.title.toLowerCase()}.</p><p className="mt-1 text-sm text-gray-500">{query.error?.response?.data?.message || "Try again."}</p><button className="bms-button-secondary mt-4" onClick={() => query.refetch()}>Retry</button></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center"><p className="font-semibold">No records found</p><p className="mt-1 text-sm text-gray-500">Try another search or date range.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>{columns.map((column) => <th key={column.label} className="px-5 py-3">{column.label}</th>)}{type === "users" && <th className="px-5 py-3 text-right">Access</th>}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item) => (
                  <tr key={item._id} className="hover:bg-gray-50/70">
                    {columns.map((column) => <td key={column.label} className="px-5 py-4 align-middle">{column.render(item)}</td>)}
                    {type === "users" && <td className="px-5 py-4 text-right"><button type="button" disabled={item.role === "admin" || item._id === user?._id || userStatusMutation.isPending} onClick={() => userStatusMutation.mutate({ id: item._id, nextStatus: item.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED" })} className="bms-button-secondary min-h-9 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40">{item.status === "SUSPENDED" ? "Restore" : "Suspend"}</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
          <span>{query.data?.total ?? 0} records</span>
          <div className="flex items-center gap-2">
            <button type="button" className="bms-button-secondary min-h-8 px-3 text-xs" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" className="bms-button-secondary min-h-8 px-3 text-xs" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Next</button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatusBadge = ({ status }) => {
  const colors = {
    CONFIRMED: "bg-emerald-50 text-emerald-700",
    ACTIVE: "bg-emerald-50 text-emerald-700",
    CAPTURED: "bg-emerald-50 text-emerald-700",
    SUSPENDED: "bg-rose-50 text-rose-700",
    CANCELLED: "bg-gray-100 text-gray-600",
    FAILED: "bg-amber-50 text-amber-700",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${colors[status] || "bg-gray-100 text-gray-600"}`}>{status}</span>;
};

export default AdminRecordsPage;
