import React from "react";
import BannerSlider from "../components/shared/BannerSlider";
import MovieFilters from "../components/movies/MovieFilters";
import MovieList from "../components/movies/MovieList";
import { getAllMovies } from "../apis/index";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";

const Movies = () => {
  const [searchParams] = useSearchParams();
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

  const visibleMovies = (allMovies || []).filter((movie) => {
    const matchesLanguage =
      selectedLanguages.length === 0 ||
      selectedLanguages.some((language) => movie.languages?.includes(language));
    return matchesLanguage;
  });

  return (
    <div>
      <BannerSlider />
      <div
        className="flex flex-col md:flex-row bg-[#f5f5f5] min-h-screen
        md:px-[100px] pb-10 pt-8"
      >
        <MovieFilters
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
        <div className="w-full md:w-3/4">
          {isLoading ? (
            <p className="p-6 text-center text-gray-500">Loading movies...</p>
          ) : isError ? (
            <p role="alert" className="p-6 text-center text-red-600">
              Could not load movies.{" "}
              <button
                type="button"
                disabled={isFetching}
                onClick={() => refetch()}
                className="underline disabled:opacity-60"
              >
                Retry
              </button>
            </p>
          ) : (
            <MovieList allMovies={visibleMovies} />
          )}
        </div>
      </div>
    </div>
  );
};

export default Movies;
