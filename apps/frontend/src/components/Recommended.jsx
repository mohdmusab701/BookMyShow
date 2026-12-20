import React from "react";
import { useQuery } from "@tanstack/react-query";
import { getRecommendedMovies } from "../apis";
import { useNavigate } from "react-router-dom";
import fallbackPoster from "../assets/bookMyScreen.png";

const Recommended = () => {

  const navigate = useNavigate();
  // API CALL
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

  if (isLoading) {
    return <p className="py-8 text-center text-gray-500">Loading recommended movies...</p>;
  }
  if (isError) {
    return (
      <p role="alert" className="py-8 text-center text-red-600">
        Could not load recommended movies.
        <button
          type="button"
          disabled={isFetching}
          onClick={() => refetch()}
          className="ml-2 underline disabled:opacity-60"
        >
          Retry
        </button>
      </p>
    );
  }

  return (
    <div className="w-full py-6 bg-white">
      <div className="max-w-screen-xl mx-auto px-4">
        <div className="items-center flex justify-between mb-4">
          <h2 className="text-2xl font-semibold">Recommende Movies</h2>
          <button
            type="button"
            onClick={() => navigate("/movies")}
            className="text-md text-red-500 hover:underline font-medium"
          >
            See All
          </button>
        </div>

        <div
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4
             xl:grid-cols-5 gap-4"
        >
          {movies.length === 0 ? (
            <p className="text-gray-500">No recommended movies are available.</p>
          ) : movies.map((movie, i) => (
            <button type="button" key={movie._id || i} onClick={() => movie._id && navigate(`/movies/${movie._id}/ticket`)} className="rounded overflow-hidden text-left">
              <div className="relative">
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = fallbackPoster;
                  }}
                  className="w-full h-[300px] object-cover rounded"
                />
              </div>
              <div
                className="bg-black text-white text-sm px-2 py-1 flex items-center
              justify-between "
              >
                <span>⭐ {movie.rating}/10</span>
                <span>{movie.votes} Votes</span>
              </div>
              <div className="px-2 py-1">
                <h3 className="font-semibold text-lg">{movie.title}</h3>
                <p className="text-md text-gray-500">
                  {(movie.genre || []).join(" | ")}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Recommended;
