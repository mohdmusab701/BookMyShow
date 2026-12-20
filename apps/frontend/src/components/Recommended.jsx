import { useQuery } from "@tanstack/react-query";
import { getRecommendedMovies } from "../apis";
import { useNavigate } from "react-router-dom";
import MovieCard from "./movies/MovieCard";

const Recommended = () => {
  const navigate = useNavigate();
  const { data: movies = [], isError, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["recommendedMovies"],
    queryFn: async () => {
      const response = await getRecommendedMovies();
      if (!Array.isArray(response.data?.topMovies)) {
        throw new Error("The recommended movies response was invalid.");
      }
      return response.data.topMovies;
    },
    retry: 1,
  });

  return (
    <section className="bms-section bg-white" aria-labelledby="recommended-title">
      <div className="bms-page-width">
        <div className="bms-section-heading">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Picked for movie lovers</p>
            <h2 id="recommended-title" className="bms-section-title">Recommended movies</h2>
            <p className="bms-section-subtitle">A selection of the most loved titles right now.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/movies")}
            className="bms-button-secondary shrink-0 text-sm"
          >
            Explore all
          </button>
        </div>

        {isLoading ? (
          <div className="scrollbar-hide flex gap-5 overflow-x-auto pb-5" aria-label="Loading recommended movies">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="w-[158px] shrink-0 sm:w-[190px]" aria-hidden="true">
                <div className="bms-skeleton aspect-[2/3] rounded-2xl" />
                <div className="bms-skeleton mt-3 h-4 w-4/5 rounded" />
                <div className="bms-skeleton mt-2 h-3 w-2/3 rounded" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="bms-surface flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-600">Could not load recommended movies. Please try again.</p>
            <button type="button" disabled={isFetching} onClick={() => refetch()} className="bms-button-secondary text-sm disabled:opacity-60">
              {isFetching ? "Retrying..." : "Retry"}
            </button>
          </div>
        ) : movies.length === 0 ? (
          <p className="bms-surface px-5 py-8 text-center text-sm text-gray-500">No recommended movies are available right now.</p>
        ) : (
          <div className="scrollbar-hide flex gap-5 overflow-x-auto px-1 pb-5" aria-label="Recommended movies">
            {movies.map((movie) => <MovieCard key={movie._id} movie={movie} className="w-[158px] sm:w-[190px]" />)}
          </div>
        )}
        </div>
    </section>
  );
};

export default Recommended;
