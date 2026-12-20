import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FaCalendarAlt, FaClock, FaStar } from "react-icons/fa";
import { FiShare2 } from "react-icons/fi";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { getMovieById } from "../apis/index";
import TheaterTimings from "../components/movies/TheaterTimings";
import fallbackPoster from "../assets/bookMyScreen.png";

const MovieDetails = () => {
  const { id } = useParams();
  const [posterFailed, setPosterFailed] = useState(false);

  const { data: movie, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["movie", id],
    queryFn: async () => {
      const response = await getMovieById(id);
      if (!response.data?.movie) {
        throw new Error("The movie details response was invalid.");
      }
      return response.data.movie;
    },
    retry: 1,
  });

  const handleShare = async () => {
    const shareData = {
      title: movie?.title || "BookMyScreen",
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareData.url);
        toast.success("Movie link copied");
      } else {
        toast.error("Sharing is not supported in this browser");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        toast.error("Could not share this movie");
      }
    }
  };

  if (isLoading) {
    return (
      <main className="bms-page-width py-10" aria-label="Loading movie details">
        <div className="bms-skeleton h-[380px] rounded-[28px]" />
        <div className="bms-skeleton mt-8 h-8 w-64 rounded" />
        <div className="bms-skeleton mt-5 h-28 rounded-2xl" />
      </main>
    );
  }

  if (isError || !movie) {
    return (
      <main className="bms-page-width py-16">
        <div role="alert" className="bms-surface flex flex-col items-center gap-3 p-8 text-center">
          <h1 className="text-xl font-bold">Could not load this movie</h1>
          <p className="text-sm text-gray-500">The movie details are temporarily unavailable.</p>
          <button type="button" disabled={isFetching} onClick={() => refetch()} className="bms-button-secondary text-sm disabled:opacity-60">
            {isFetching ? "Retrying..." : "Try again"}
          </button>
        </div>
      </main>
    );
  }

  const image = posterFailed ? fallbackPoster : movie.posterUrl || fallbackPoster;
  const releaseDateValue = movie.releaseDate ? new Date(movie.releaseDate) : null;
  const releaseDate = releaseDateValue && Number.isFinite(releaseDateValue.getTime())
    ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(releaseDateValue)
    : null;
  const genres = Array.isArray(movie.genre) ? movie.genre : [];
  const languages = Array.isArray(movie.languages) ? movie.languages : [];
  const formats = Array.isArray(movie.format) ? movie.format : [];
  const rating = Number(movie.rating);

  return (
    <main className="min-h-screen bg-[var(--bms-background)]">
      <section className="relative isolate overflow-hidden bg-[#18181d] text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 scale-110 bg-cover bg-center opacity-30 blur-2xl"
          style={{ backgroundImage: `url("${image}")` }}
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#141419] via-[#18181d]/95 to-[#18181d]/65" />

        <div className="bms-page-width relative grid gap-8 py-9 sm:py-12 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-center lg:gap-12 lg:py-14">
          <div className="mx-auto w-44 overflow-hidden rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.35)] sm:w-56 lg:mx-0 lg:w-full">
            <img
              src={image}
              onError={() => setPosterFailed(true)}
              alt={`${movie.title} poster`}
              className="aspect-[2/3] w-full object-cover"
            />
          </div>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {movie.certification && <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold">{movie.certification}</span>}
              {formats.map((format) => (
                <span key={format} className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-white/85">{format}</span>
              ))}
            </div>

            <div className="flex items-start justify-between gap-4">
              <h1 className="text-3xl font-extrabold tracking-[-0.05em] sm:text-4xl lg:text-5xl">{movie.title}</h1>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share movie"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 bg-white/10 text-lg transition hover:bg-white/20"
              >
                <FiShare2 aria-hidden="true" />
              </button>
            </div>

            {Number.isFinite(rating) && rating > 0 && (
              <div className="mt-5 inline-flex items-center gap-3 rounded-xl border border-white/10 bg-white/10 px-4 py-3">
                <FaStar aria-hidden="true" className="text-amber-400" />
                <span className="font-bold">{rating.toFixed(1)} / 10</span>
                {movie.votes ? <span className="text-sm text-white/65">{Number(movie.votes).toLocaleString()} votes</span> : null}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-white/75">
              {movie.duration && <span className="inline-flex items-center gap-2"><FaClock aria-hidden="true" className="text-white/50" />{movie.duration}</span>}
              {releaseDate && <span className="inline-flex items-center gap-2"><FaCalendarAlt aria-hidden="true" className="text-white/50" />{releaseDate}</span>}
              {languages.length > 0 && <span>{languages.join(" · ")}</span>}
            </div>

            {genres.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {genres.map((genre) => <span key={genre} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85">{genre}</span>)}
              </div>
            )}

            {movie.description && (
              <div className="mt-6 max-w-3xl">
                <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-white/60">About the movie</h2>
                <p className="mt-2 line-clamp-4 text-sm leading-6 text-white/80 sm:line-clamp-none">{movie.description}</p>
              </div>
            )}

            <a href="#showtimes" className="bms-button-primary mt-7 no-underline">
              Book tickets
            </a>
          </div>
        </div>
      </section>

      <section id="showtimes" className="bms-page-width scroll-mt-36 py-9 sm:py-12" aria-labelledby="showtimes-title">
        <div className="mb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Plan your visit</p>
          <h2 id="showtimes-title" className="bms-section-title">Theatres and showtimes</h2>
          <p className="bms-section-subtitle">Choose a date and a show near you.</p>
        </div>
        <TheaterTimings movieId={id} />
      </section>
    </main>
  );
};

export default MovieDetails;
