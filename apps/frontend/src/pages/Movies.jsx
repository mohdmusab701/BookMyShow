import BannerSlider from "../components/shared/BannerSlider";
import MovieFilters from "../components/movies/MovieFilters";
import MovieList from "../components/movies/MovieList";
import { getAllMovies } from "../apis/index";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMemo, useState } from "react";

const Movies = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const searchTerm = (searchParams.get("search") || "").trim();
  const { data: allMovies, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["movies", searchTerm.toLowerCase()],
    queryFn: async () => {
      const response = await getAllMovies(searchTerm);
      if (!Array.isArray(response.data?.movies)) {
        throw new Error("The movies response was invalid.");
      }
      return response.data.movies;
    },
    placeholderData: keepPreviousData,
    retry: 1,
  });

  const availableLanguages = useMemo(
    () => [...new Set((allMovies || []).flatMap((movie) => movie.languages || []))].sort(),
    [allMovies],
  );
  const visibleMovies = (allMovies || []).filter((movie) => {
    const matchesLanguage =
      selectedLanguages.length === 0 ||
      selectedLanguages.some((language) => movie.languages?.includes(language));
    return matchesLanguage;
  });

  return (
    <main className="min-h-screen bg-[var(--bms-background)]">
      <BannerSlider />
      <div className="bms-page-width pb-14 pt-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Find your next film</p>
            <h1 className="text-3xl font-extrabold tracking-[-0.05em] text-gray-900 sm:text-4xl">
              {searchTerm ? `Results for “${searchTerm}”` : "Now showing"}
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              {isLoading ? "Finding movies..." : `${visibleMovies.length} ${visibleMovies.length === 1 ? "movie" : "movies"} to explore`}
            </p>
          </div>
          {searchTerm && (
            <button type="button" onClick={() => navigate("/movies")} className="bms-button-secondary text-sm">
              Clear search
            </button>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
          <MovieFilters
            availableLanguages={availableLanguages}
            selectedLanguages={selectedLanguages}
            onToggleLanguage={(language) =>
              setSelectedLanguages((current) =>
                current.includes(language)
                  ? current.filter((value) => value !== language)
                  : [...current, language]
              )
            }
            onClear={() => setSelectedLanguages([])}
          />
          <section aria-label="Movie results" aria-busy={isLoading || isFetching}>
          {isLoading ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} aria-hidden="true">
                  <div className="bms-skeleton aspect-[2/3] rounded-2xl" />
                  <div className="bms-skeleton mt-3 h-4 w-4/5 rounded" />
                  <div className="bms-skeleton mt-2 h-3 w-2/3 rounded" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div role="alert" className="bms-surface flex flex-col items-center gap-3 p-8 text-center">
              <p className="font-semibold text-gray-800">Could not load movies</p>
              <p className="text-sm text-gray-500">Check your connection and try again.</p>
              <button type="button" disabled={isFetching} onClick={() => refetch()} className="bms-button-secondary text-sm disabled:opacity-60">
                {isFetching ? "Retrying..." : "Try again"}
              </button>
            </div>
          ) : (
            <MovieList allMovies={visibleMovies} />
          )}
          </section>
        </div>
      </div>
    </main>
  );
};

export default Movies;
