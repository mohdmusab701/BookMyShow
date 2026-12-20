import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { FiMapPin } from "react-icons/fi";
import { getShowsByMovieAndLocation } from "../../apis";
import { useLocation } from "../../context/LocationContext";
import { useNavigate } from "react-router-dom";

const TheaterTimings = ({ movieId }) => {
  const navigate = useNavigate();
  const { location } = useLocation();
  const today = dayjs();
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedFormat, setSelectedFormat] = useState("All formats");
  const formattedDate = selectedDate.format("DD-MM-YYYY");
  const next7days = Array.from({ length: 7 }, (_, index) => today.add(index, "day"));

  useEffect(() => {
    setSelectedFormat("All formats");
  }, [formattedDate, location, movieId]);

  const {
    data: showData = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["show", movieId, location, formattedDate],
    queryFn: async () => {
      const response = await getShowsByMovieAndLocation(movieId, location, formattedDate);
      if (!Array.isArray(response.data)) {
        throw new Error("The showtimes response was invalid.");
      }
      return response.data;
    },
    retry: 1,
  });

  const groups = Array.isArray(showData) ? showData : [];
  const availableFormats = [...new Set(
    groups.flatMap((group) =>
      (Array.isArray(group.theater?.shows) ? group.theater.shows : [])
        .map((show) => show.format)
        .filter(Boolean),
    ),
  )].sort();
  const visibleShows = groups
    .map((group) => ({
      ...group,
      theater: {
        ...group.theater,
        shows: (Array.isArray(group.theater?.shows) ? group.theater.shows : [])
          .filter((show) => selectedFormat === "All formats" || show.format === selectedFormat),
      },
    }))
    .filter((group) => group.theater.shows.length > 0);

  if (isLoading) {
    return (
      <div className="space-y-4" aria-label="Loading showtimes">
        <div className="flex gap-2">
          {Array.from({ length: 7 }, (_, index) => <div key={index} className="bms-skeleton h-[74px] w-[62px] rounded-xl" />)}
        </div>
        <div className="bms-skeleton h-32 rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="bms-surface flex flex-col items-center gap-3 p-8 text-center">
        <p className="font-semibold text-gray-800">Could not load showtimes</p>
        <p className="text-sm text-gray-500">Please try again in a moment.</p>
        <button type="button" disabled={isFetching} onClick={() => refetch()} className="bms-button-secondary text-sm disabled:opacity-60">
          {isFetching ? "Retrying..." : "Try again"}
        </button>
      </div>
    );
  }

  return (
    <div aria-busy={isFetching}>
      <div className="scrollbar-hide mb-6 flex gap-2 overflow-x-auto pb-2" aria-label="Select show date">
        {next7days.map((date) => {
          const isSelected = selectedDate.isSame(date, "day");
          return (
            <button
              type="button"
              key={date.format("YYYY-MM-DD")}
              aria-pressed={isSelected}
              onClick={() => setSelectedDate(date)}
              className={`flex min-w-[68px] flex-col items-center rounded-xl border px-3 py-2.5 transition ${
                isSelected
                  ? "border-[var(--bms-primary)] bg-[var(--bms-primary)] text-white shadow-md shadow-rose-200"
                  : "border-gray-200 bg-white text-gray-600 hover:border-rose-200 hover:bg-rose-50/50"
              }`}
            >
              <span className="text-xs font-semibold uppercase">{date.format("ddd")}</span>
              <span className="mt-0.5 text-lg font-bold leading-5">{date.format("D")}</span>
              <span className={`mt-0.5 text-[10px] uppercase ${isSelected ? "text-white/80" : "text-gray-400"}`}>{date.format("MMM")}</span>
            </button>
          );
        })}
      </div>

      {availableFormats.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-gray-400">Format</span>
          {["All formats", ...availableFormats].map((format) => (
            <button
              key={format}
              type="button"
              aria-pressed={selectedFormat === format}
              onClick={() => setSelectedFormat(format)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                selectedFormat === format
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-400"
              }`}
            >
              {format}
            </button>
          ))}
        </div>
      )}

      {visibleShows.length === 0 ? (
        <div className="bms-surface px-6 py-10 text-center">
          <p className="font-semibold text-gray-800">No showtimes available</p>
          <p className="mt-2 text-sm text-gray-500">
            There are no screenings for {selectedDate.format("D MMM")} in {location || "your location"}. Try another date.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleShows.map((group) => {
            const theater = group.theater.theaterDetails || {};
            return (
              <article key={theater._id || theater.name} className="bms-surface p-5 sm:p-6">
                <div className="mb-5 flex items-start gap-3">
                  {theater.logo ? (
                    <img src={theater.logo} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg bg-gray-50 object-contain p-1" />
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-rose-50 text-[var(--bms-primary)]"><FiMapPin aria-hidden="true" /></span>
                  )}
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-gray-900">{theater.name || "Theatre"}</h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                      <FiMapPin aria-hidden="true" className="shrink-0" />
                      {[theater.location, theater.city, theater.state].filter(Boolean).join(", ")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {group.theater.shows.map((show) => (
                    <button
                      type="button"
                      key={show._id}
                      onClick={() => navigate(`/movies/${movieId}/${encodeURIComponent(group.movie.title)}/${encodeURIComponent(location)}/theater/${theater._id}/show/${show._id}/seat-layout`)}
                      className="min-w-[110px] rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-center transition hover:border-[var(--bms-primary)] hover:bg-rose-50/50"
                    >
                      <span className="block font-bold text-gray-800">{show.startTime}</span>
                      <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                        {[show.format, show.audioType].filter(Boolean).join(" · ")}
                      </span>
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TheaterTimings;
