import { createElement, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FiArrowUpRight, FiCalendar, FiCreditCard, FiFilm, FiRefreshCw, FiUsers, FiVideo } from "react-icons/fi";
import { getAdminOverview } from "../../apis";

const metricCards = [
  { key: "bookings", label: "Bookings", icon: FiCalendar },
  { key: "movies", label: "Active movies", icon: FiFilm },
  { key: "theaters", label: "Active theatres", icon: FiVideo },
  { key: "users", label: "Customers", icon: FiUsers },
];

const MetricCard = ({ label, value, icon: Icon, detail }) => (
  <article className="bms-surface p-5">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <p className="mt-3 text-2xl font-extrabold tracking-tight">{value}</p>
        {detail && <p className="mt-1 text-xs text-gray-400">{detail}</p>}
      </div>
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-[var(--bms-primary)]">
        {createElement(Icon, { "aria-hidden": true })}
      </span>
    </div>
  </article>
);

const LoadingPanel = () => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {Array.from({ length: 4 }, (_, index) => (
      <div key={index} className="bms-surface h-28 animate-pulse" />
    ))}
  </div>
);

const AdminDashboard = () => {
  const [days, setDays] = useState(30);
  const query = useQuery({
    queryKey: ["admin-overview", days],
    queryFn: async () => (await getAdminOverview({ days })).data,
  });
  const report = query.data;
  const trend = report?.bookingTrend ?? [];
  const maxBookings = Math.max(1, ...trend.map((day) => day.bookings));

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--bms-primary)]">Operations</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Dashboard overview</h1>
          <p className="mt-2 text-sm text-gray-500">A live view of bookings and confirmed payments in your platform.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="overview-days">Report period</label>
          <select
            id="overview-days"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            className="h-10 rounded-xl border border-[var(--bms-border)] bg-white px-3 text-sm"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button type="button" className="bms-button-secondary min-h-10 px-3" onClick={() => query.refetch()} aria-label="Refresh dashboard">
            <FiRefreshCw aria-hidden="true" />
          </button>
        </div>
      </div>

      {query.isLoading ? (
        <LoadingPanel />
      ) : query.isError ? (
        <div role="alert" className="bms-surface p-6">
          <p className="font-semibold">Dashboard data could not be loaded.</p>
          <p className="mt-1 text-sm text-gray-500">{query.error?.response?.data?.message || "Check your administrator session and try again."}</p>
          <button type="button" className="bms-button-primary mt-4" onClick={() => query.refetch()}>Try again</button>
        </div>
      ) : (
        <>
          <section aria-label="Platform metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metricCards.map((metric) => (
              <MetricCard key={metric.key} {...metric} value={report?.counts?.[metric.key] ?? 0} />
            ))}
            <MetricCard label="Show records" value={report?.counts?.shows ?? 0} icon={FiVideo} detail={`${report?.counts?.screens ?? 0} active screens`} />
            <MetricCard
              label="Captured payments"
              value={`₹${Number(report?.capturedPayments?.revenue ?? 0).toLocaleString("en-IN")}`}
              icon={FiCreditCard}
              detail={`${report?.capturedPayments?.count ?? 0} verified bookings · period`}
            />
          </section>

          <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <article className="bms-surface p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-bold">Booking activity</h2>
                  <p className="mt-1 text-xs text-gray-500">All recorded bookings for the selected period</p>
                </div>
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-[var(--bms-primary)]">
                  {days} days
                </span>
              </div>
              <div className="mt-7 flex h-48 items-end gap-1.5 overflow-x-auto pb-5 sm:gap-2">
                {trend.map((day) => (
                  <div key={day._id} className="flex h-full min-w-[22px] flex-1 flex-col items-center justify-end gap-2">
                    <span className="text-[10px] text-gray-400">{day.bookings || ""}</span>
                    <div
                      title={`${day._id}: ${day.bookings} bookings, ₹${Number(day.revenue || 0).toLocaleString("en-IN")} captured`}
                      className="w-full min-w-[12px] rounded-t-md bg-rose-400 transition-colors hover:bg-[var(--bms-primary)]"
                      style={{ height: `${day.bookings ? Math.max(4, (day.bookings / maxBookings) * 100) : 0}%` }}
                    />
                    {(days === 7 || new Date(`${day._id}T00:00:00`).getDate() % 5 === 1) && (
                      <span className="whitespace-nowrap text-[9px] text-gray-400">{day._id.slice(5)}</span>
                    )}
                  </div>
                ))}
              </div>
            </article>

            <article className="bms-surface p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold">Popular movies</h2>
                  <p className="mt-1 text-xs text-gray-500">By confirmed bookings</p>
                </div>
                <Link to="/admin/movies" className="text-xs font-semibold text-[var(--bms-primary)]">
                  Manage <FiArrowUpRight className="inline" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {report?.popularMovies?.length ? report.popularMovies.map((movie) => (
                  <div key={movie.movieId} className="flex items-center gap-3">
                    <img src={movie.posterUrl} alt="" className="h-12 w-9 rounded-lg object-cover" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{movie.title}</p>
                      <p className="text-xs text-gray-500">{movie.bookings} confirmed bookings</p>
                    </div>
                    <span className="text-xs font-semibold">₹{Number(movie.revenue).toLocaleString("en-IN")}</span>
                  </div>
                )) : <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">No confirmed bookings in this period.</p>}
              </div>
            </article>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <article className="bms-surface p-5 sm:p-6">
              <h2 className="font-bold">Popular theatres</h2>
              <p className="mt-1 text-xs text-gray-500">Ranked by confirmed bookings</p>
              <div className="mt-4 divide-y divide-gray-100">
                {report?.popularTheaters?.length ? report.popularTheaters.map((theater, index) => (
                  <div key={theater.theaterId} className="flex items-center gap-3 py-3">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-gray-50 text-xs font-bold text-gray-500">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{theater.name}</p>
                      <p className="text-xs text-gray-500">{theater.city}</p>
                    </div>
                    <span className="text-right text-xs font-semibold">{theater.bookings} bookings</span>
                  </div>
                )) : <p className="py-4 text-sm text-gray-500">No confirmed bookings in this period.</p>}
              </div>
            </article>
            <article className="bms-surface border-l-4 border-l-amber-400 p-5 sm:p-6">
              <h2 className="font-bold">Data coverage</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                Payment totals include only confirmed bookings with verified Razorpay captures. Failed payment attempts and refunds are not stored by the current payment flow, so they are not estimated here.
              </p>
              <p className="mt-3 text-sm leading-6 text-gray-600">
                Coupon, review, notification, and platform-settings records are not configured in this application yet.
              </p>
            </article>
          </section>
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
