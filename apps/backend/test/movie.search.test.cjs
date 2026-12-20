const assert = require("node:assert/strict");
const { test } = require("node:test");
const { MovieModel } = require("../dist/modules/movie/movie.model.js");
const { getAllMovies } = require("../dist/modules/movie/movie.service.js");
const { MovieSearchSchema } = require("../dist/modules/movie/movie.validation.js");

test("movie search trims input and matches title fragments case-insensitively", async () => {
  const originalFind = MovieModel.find;
  let filter;
  MovieModel.find = (query) => {
    filter = query;
    return {
      sort: (order) => {
        assert.deepEqual(order, { releaseDate: -1 });
        return Promise.resolve([]);
      },
    };
  };

  try {
    const { search } = MovieSearchSchema.parse({ search: "  F1.*  " });
    await getAllMovies(search);
    assert.deepEqual(filter, {
      status: { $ne: "INACTIVE" },
      title: { $regex: "F1\\.\\*", $options: "i" },
    });
  } finally {
    MovieModel.find = originalFind;
  }
});

test("movie search rejects overlong query terms", () => {
  assert.throws(
    () => MovieSearchSchema.parse({ search: "x".repeat(101) }),
    /Search term is too long/,
  );
});
