import { FaStar } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import fallbackPoster from "../../assets/bookMyScreen.png";

const MovieCard = ({ movie, className = "" }) => {
  const navigate = useNavigate();
  const rating = Number(movie?.rating);
  const genres = Array.isArray(movie?.genre) ? movie.genre : [];
  const languages = Array.isArray(movie?.languages) ? movie.languages : [];

  return (
    <button
      type="button"
      onClick={() => movie?._id && navigate(`/movies/${movie._id}/ticket`)}
      aria-label={`View ${movie?.title || "movie"} details`}
      className={`group w-full shrink-0 text-left ${className}`}
    >
      <span className="relative block aspect-[2/3] overflow-hidden rounded-2xl bg-gray-100 shadow-[0_8px_20px_rgba(20,20,30,0.10)]">
        <img
          src={movie?.posterUrl || fallbackPoster}
          alt={`${movie?.title || "Movie"} poster`}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = fallbackPoster;
          }}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
        {Number.isFinite(rating) && rating > 0 && (
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 to-transparent px-3 pb-3 pt-8 text-sm font-semibold text-white">
            <span className="flex items-center gap-1.5">
              <FaStar aria-hidden="true" className="text-amber-400" />
              {rating.toFixed(1)}
            </span>
            {movie?.votes ? <span className="text-xs font-medium text-white/80">{Number(movie.votes).toLocaleString()} votes</span> : null}
          </span>
        )}
      </span>

      <span className="mt-3 block truncate text-[15px] font-bold text-gray-900 transition group-hover:text-[var(--bms-primary)]">
        {movie?.title || "Untitled movie"}
      </span>
      <span className="mt-1 block min-h-5 truncate text-xs text-gray-500">
        {genres.length ? genres.join(" · ") : (movie?.certification || "Movie")}
      </span>
      {languages.length > 0 && (
        <span className="mt-1 block truncate text-xs text-gray-400">
          {languages.join(" · ")}
        </span>
      )}
    </button>
  );
};

export default MovieCard;