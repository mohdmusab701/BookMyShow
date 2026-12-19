import express from 'express';
import * as MovieController from './movie.controller';
import { validate } from '../../middlewares/validate';
import { MovieSchema } from './movie.validation';
import { isAdmin, isVerifiedUser } from '../../middlewares/auth.middleware';
import { csrfProtection } from '../../middlewares/csrf.middleware';

const router = express.Router();

router.post('/', isVerifiedUser, isAdmin, csrfProtection, validate(MovieSchema), MovieController.createMovie);
router.get('/', MovieController.getMovies);
router.get('/recommended', MovieController.getTopRecommendedMovies);
router.get('/:id', MovieController.getMovieById);

export default router;