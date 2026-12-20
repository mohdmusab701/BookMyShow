import MovieCard from "./MovieCard";

const MovieList = ({ allMovies = [] }) => {
  return (
    <>
      {allMovies.length === 0 ? (
        <div className="bms-surface px-6 py-12 text-center">
          <p className="text-lg font-semibold text-gray-800">No movies found</p>
          <p className="mt-2 text-sm text-gray-500">Try another search or clear the language filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
          {allMovies.map((movie) => <MovieCard key={movie._id} movie={movie} className="w-full" />)}
        </div>
      )}
    </>
  );
};

export default MovieList;