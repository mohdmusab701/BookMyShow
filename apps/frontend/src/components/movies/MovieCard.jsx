import React from 'react'
import { useLocation } from '../../context/LocationContext';
import { useNavigate } from 'react-router-dom';
import fallbackPoster from '../../assets/bookMyScreen.png'

const MovieCard = ({movie}) => {
  const navigate = useNavigate();
  const { location } = useLocation();
  
  const handleNavigate = (movie) => {
      const originalTitle = movie.title;
      const cleanedTitle = originalTitle.includes(":") ? originalTitle.replace(/:/g, "") : originalTitle;
      const formattedTitle = cleanedTitle.replace(/\s+/g, "-").toLowerCase();
      navigate(`/movies/${location}/${formattedTitle}/${movie._id}/ticket`)
  }

  return (
    <button type="button" onClick={() =>handleNavigate(movie)} className='w-40 md:w-52 text-left'>
        <img
          src={movie.posterUrl}
          alt={movie.title}
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = fallbackPoster;
          }}
          className='rounded-lg shadow-md'
        />
        <p className='mt-2 font-medium'>{movie.title}</p>
        <p className='text-xs text-gray-500'>{movie.rating} | {movie.votes}</p>
        <p className='text-sm text-gray-600'>{movie.age}</p>
        <p className='text-sm text-gray-500 truncate'>{movie.languages.join(" | ")}</p>
    </button>
  )
}

export default MovieCard