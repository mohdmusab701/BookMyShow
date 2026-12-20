import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { FiCalendar, FiMapPin, FiTag } from "react-icons/fi";
import { Link } from "react-router-dom";
import { getUserBookings } from "../../apis";
import fallbackPoster from "../../assets/bookMyScreen.png";

dayjs.extend(customParseFormat);

const BookingHistory = () => {
  const { data, isError, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["bookings"],
    queryFn: getUserBookings,
    placeholderData: keepPreviousData,
    retry: 1,
  });

  if (isLoading) {
    return (
      <section aria-label="Loading bookings" className="mx-auto max-w-4xl space-y-4">
        <div className="bms-skeleton h-8 w-48 rounded" />
        {Array.from({ length: 2 }, (_, index) => <div key={index} className="bms-skeleton h-44 rounded-2xl" />)}
      </section>
    );
  }

  if (isError) {
    return (
      <section aria-labelledby="bookings-title" className="mx-auto max-w-4xl">
        <h1 id="bookings-title" className="bms-section-title mb-5">Your bookings</h1>
        <div role="alert" className="bms-surface flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-600">Failed to load your bookings.</p>
          <button type="button" disabled={isFetching} onClick={() => refetch()} className="bms-button-secondary text-sm disabled:opacity-60">
            {isFetching ? "Retrying..." : "Try again"}
          </button>
        </div>
      </section>
    );
  }

  const bookings = Array.isArray(data?.data?.bookings) ? data.data.bookings : [];
  if (bookings.length === 0) {
    return (
      <section aria-labelledby="bookings-title" className="mx-auto max-w-4xl">
        <h1 id="bookings-title" className="bms-section-title mb-5">Your bookings</h1>
        <div className="bms-surface px-6 py-14 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-50 text-2xl text-[var(--bms-primary)]">
            <FiTag aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold">No bookings yet</h2>
          <p className="mt-2 text-sm text-gray-500">Your confirmed tickets will appear here.</p>
          <Link to="/movies" className="bms-button-primary mt-5 no-underline">Explore movies</Link>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="bookings-title" className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Your tickets</p>
          <h1 id="bookings-title" className="bms-section-title">Booking history</h1>
        </div>
        <span className="text-sm text-gray-500">{bookings.length} {bookings.length === 1 ? "booking" : "bookings"}</span>
      </div>

      <div className="space-y-5">
        {bookings.map((booking) => {
          const show = booking.showId || {};
          const movie = show.movie || {};
          const theater = show.theater || {};
          const showDate = show.date
            ? dayjs(show.date, "DD-MM-YYYY").format("ddd, D MMM YYYY")
            : "Date unavailable";
          const status = booking.status || "CONFIRMED";

          return (
            <article key={booking._id || booking.bookingRef} className="bms-surface overflow-hidden">
              <div className="flex flex-col sm:flex-row">
                <div className="flex gap-4 p-5 sm:flex-1 sm:p-6">
                  <img
                    src={movie.posterUrl || fallbackPoster}
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = fallbackPoster;
                    }}
                    alt={movie.title ? `${movie.title} poster` : "Movie poster"}
                    loading="lazy"
                    className="h-28 w-[74px] shrink-0 rounded-xl object-cover sm:h-32 sm:w-[86px]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="text-lg font-bold leading-tight text-gray-900">{movie.title || "Movie details unavailable"}</h2>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                        status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"
                      }`}>
                        {status}
                      </span>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                      <FiCalendar aria-hidden="true" />
                      {showDate}{show.startTime ? ` · ${show.startTime}` : ""}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                      <FiMapPin aria-hidden="true" />
                      {[theater.name, theater.location, theater.city].filter(Boolean).join(", ") || "Theatre details unavailable"}
                    </p>
                    <p className="mt-3 text-xs font-semibold text-gray-700">
                      {booking.seats?.length || 0} {booking.seats?.length === 1 ? "seat" : "seats"} · {booking.seats?.join(", ") || "Seat details unavailable"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-dashed border-gray-200 bg-gray-50/70 px-5 py-4 sm:w-52 sm:flex-col sm:items-start sm:justify-center sm:border-l sm:border-t-0 sm:px-6">
                  <div>
                    <p className="text-xs text-gray-500">Total paid</p>
                    <p className="mt-1 text-xl font-extrabold text-gray-900">₹{booking.bookingFee?.total ?? "—"}</p>
                  </div>
                  <div className="text-right sm:text-left">
                    <p className="text-xs text-gray-500">Booking ID</p>
                    <p className="mt-1 max-w-[130px] truncate text-xs font-semibold text-gray-700">{booking.bookingRef || "Unavailable"}</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-gray-100 px-5 py-3 text-xs text-gray-500 sm:px-6">
                {booking.bookingDateTime && <span>Booked {dayjs(booking.bookingDateTime).format("D MMM YYYY, h:mm A")}</span>}
                {booking.paymentMethod && <span>Payment: {booking.paymentMethod.toUpperCase()}</span>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default BookingHistory;
