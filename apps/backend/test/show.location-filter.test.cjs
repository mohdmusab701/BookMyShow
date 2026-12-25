const assert = require("node:assert/strict");
const { test } = require("node:test");
const { Types } = require("mongoose");
const { MovieModel } = require("../dist/modules/movie/movie.model.js");
const { TheaterModel } = require("../dist/modules/theater/theater.model.js");
const { ShowModel } = require("../dist/modules/show/show.model.js");
const { getShowsByMovieDateLocation } = require("../dist/modules/show/show.service.js");

test("public showtimes filter theatres by state rather than street location", async (t) => {
  const movieId = new Types.ObjectId().toString();
  const theaterId = new Types.ObjectId();
  let theaterFilter;
  let showFilter;
  const originalMovieFindOne = MovieModel.findOne;
  const originalTheaterFind = TheaterModel.find;
  const originalShowFind = ShowModel.find;

  t.after(() => {
    MovieModel.findOne = originalMovieFindOne;
    TheaterModel.find = originalTheaterFind;
    ShowModel.find = originalShowFind;
  });

  MovieModel.findOne = async () => ({ _id: movieId });
  TheaterModel.find = (filter) => {
    theaterFilter = filter;
    return { select: async () => [{ _id: theaterId }] };
  };
  ShowModel.find = (filter) => {
    showFilter = filter;
    return {
      populate() {
        return this;
      },
      sort() {
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve([]).then(resolve, reject);
      },
    };
  };

  const shows = await getShowsByMovieDateLocation(
    movieId,
    "28-12-2026",
    "Uttar Pradesh",
  );

  assert.equal(theaterFilter.state.$regex.source, "Uttar Pradesh");
  assert.equal(theaterFilter.state.$regex.flags, "i");
  assert.deepEqual(theaterFilter.status, { $ne: "INACTIVE" });
  assert.deepEqual(showFilter.theater, { $in: [theaterId] });
  assert.equal(showFilter.date, "28-12-2026");
  assert.equal("location" in showFilter, false);
  assert.deepEqual(shows, []);
});
