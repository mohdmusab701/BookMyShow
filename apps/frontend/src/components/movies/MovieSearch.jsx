import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FaSearch } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getAllMovies } from "../../apis";

const MovieSearch = ({ className = "" }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchValue, setSearchValue] = useState(searchParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setSearchValue(searchParams.get("search") || "");
  }, [searchParams]);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setDebouncedSearch(searchValue.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [searchValue]);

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
  const movies = suggestionsQuery.data || [];

  return (
    <div className={`relative ${className}`}>
      <form onSubmit={handleSubmit} role="search">
        <input
          type="search"
          name="search"
          value={searchValue}
          onChange={(event) => {
            setSearchValue(event.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search movies"
          aria-label="Search movies"
          aria-autocomplete="list"
          aria-expanded={showResults}
          className="border border-gray-300 rounded px-4 py-1.5 w-full text-sm outline-none"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-2 top-2.5 text-gray-500"
        >
          <FaSearch />
        </button>
      </form>

      {showResults && (
        <div
          role="listbox"
          aria-label="Movie search suggestions"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg"
        >
          {suggestionsQuery.isFetching ? (
            <p className="px-4 py-3 text-gray-500" role="status">
              Searching movies...
            </p>
          ) : suggestionsQuery.isError ? (
            <div className="px-4 py-3 text-red-600">
              <p>Could not load movie suggestions.</p>
              <button
                type="button"
                onClick={() => suggestionsQuery.refetch()}
                className="mt-1 underline"
              >
                Retry
              </button>
            </div>
          ) : movies.length === 0 ? (
            <p className="px-4 py-3 text-gray-500">No movies found.</p>
          ) : (
            movies.slice(0, 7).map((movie) => (
              <button
                key={movie._id}
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => handleSelectMovie(movie)}
                className="block w-full px-4 py-3 text-left hover:bg-gray-100"
              >
                <span className="block font-medium">{movie.title}</span>
                <span className="text-xs text-gray-500">
                  {(movie.languages || []).join(" · ")}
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
