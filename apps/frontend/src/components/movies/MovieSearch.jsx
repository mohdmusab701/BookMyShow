import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FaSearch } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getAllMovies } from "../../apis";
import fallbackPoster from "../../assets/bookMyScreen.png";

const MovieSearch = ({ className = "" }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchId = useId();
  const suggestionsId = `movie-suggestions-${searchId}`;
  const searchContainerRef = useRef(null);
  const [searchValue, setSearchValue] = useState(searchParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    setSearchValue(searchParams.get("search") || "");
    setActiveIndex(-1);
  }, [searchParams]);

  useEffect(() => {
    setActiveIndex(-1);
    const timeout = window.setTimeout(
      () => setDebouncedSearch(searchValue.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [searchValue]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutsidePointer = (event) => {
      if (!searchContainerRef.current?.contains(event.target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () => document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [isOpen]);

  const suggestionsQuery = useQuery({
    queryKey: ["movies", debouncedSearch.toLowerCase()],
    queryFn: async () => {
      const response = await getAllMovies(debouncedSearch);
      if (!Array.isArray(response.data?.movies)) {
        throw new Error("The movie search response was invalid.");
      }
      return response.data.movies;
    },
    enabled: isOpen && debouncedSearch.length >= 2,
    retry: 1,
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (showResults && activeIndex >= 0 && movies[activeIndex]) {
      handleSelectMovie(movies[activeIndex]);
      return;
    }
    const search = searchValue.trim();
    setIsOpen(false);
    navigate(search ? `/movies?search=${encodeURIComponent(search)}` : "/movies");
  };

  const handleSelectMovie = (movie) => {
    if (!movie?._id) {
      return;
    }
    setIsOpen(false);
    navigate(`/movies/${movie._id}/ticket`);
  };

  const showResults =
    isOpen && searchValue.trim().length >= 2 &&
    debouncedSearch === searchValue.trim();
  const movies = (suggestionsQuery.data || []).slice(0, 7);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!showResults || movies.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % movies.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? movies.length - 1 : index - 1));
    }
  };

  return (
    <div ref={searchContainerRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} role="search">
        <input
          type="search"
          name="search"
          value={searchValue}
          onChange={(event) => {
            setSearchValue(event.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search movies"
          aria-label="Search movies"
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls={suggestionsId}
          aria-activedescendant={activeIndex >= 0 ? `${suggestionsId}-${activeIndex}` : undefined}
          className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-4 pr-11 text-sm outline-none transition focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-50"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-gray-500 transition hover:bg-rose-50 hover:text-[var(--bms-primary)]"
        >
          <FaSearch aria-hidden="true" />
        </button>
      </form>

      {showResults && (
        <div
          role="listbox"
          aria-label="Movie search suggestions"
          id={suggestionsId}
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[360px] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-2 shadow-[0_20px_50px_rgba(20,20,30,0.16)]"
        >
          {suggestionsQuery.isFetching ? (
            <p className="px-3 py-4 text-sm text-gray-500" role="status">
              Searching movies...
            </p>
          ) : suggestionsQuery.isError ? (
            <div className="px-3 py-3 text-sm text-red-600">
              <p role="status">Could not load movie suggestions.</p>
              <button
                type="button"
                onClick={() => suggestionsQuery.refetch()}
                className="mt-1 underline"
              >
                Retry
              </button>
            </div>
          ) : movies.length === 0 ? (
            <p className="px-3 py-4 text-sm text-gray-500">No movies found.</p>
          ) : (
            movies.map((movie, index) => (
              <button
                key={movie._id}
                type="button"
                role="option"
                id={`${suggestionsId}-${index}`}
                aria-selected={index === activeIndex}
                onClick={() => handleSelectMovie(movie)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${index === activeIndex ? "bg-rose-50" : "hover:bg-gray-50"}`}
              >
                <span className="grid h-12 w-9 shrink-0 place-items-center overflow-hidden rounded-md bg-gray-100 text-gray-400">
                  <img
                    src={movie.posterUrl || fallbackPoster}
                    alt=""
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = fallbackPoster;
                    }}
                    className="h-full w-full object-cover"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gray-900">{movie.title}</span>
                  <span className="block truncate text-xs text-gray-500">
                    {[...(movie.languages || []), ...(movie.genre || [])].join(" · ")}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default MovieSearch;
