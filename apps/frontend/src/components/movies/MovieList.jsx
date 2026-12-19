import React from 'react'
import MovieCard from './MovieCard'

const MovieList = ({allMovies}) => {

  return (
    <div className='w-full p-4'>
        <div className='flex justify-between items-center bg-white px-6 py-6 rounded mb-6'>
            <h3 className='font-semibold text-xl'>Movies</h3>
        </div>    

        <div className='flex flex-wrap gap-6'>
            {allMovies.length === 0 ? (
                <p className="text-gray-500">
                    No movies match your search or selected languages.
                </p>
            ) : (
                allMovies.map((movie, i) => (
                    <MovieCard key={i} movie={movie} />
                ))
            )}
        </div>

    </div>
  )
}

export default MovieList