import { axiosWrapper } from "./axiosWrapper";

let csrfToken;

axiosWrapper.interceptors.request.use((config) => {
  if (csrfToken && ["post", "put", "patch", "delete"].includes(config.method?.toLowerCase())) {
    config.headers.set("X-CSRF-Token", csrfToken);
  }
  return config;
});

axiosWrapper.interceptors.response.use((response) => {
  if (response.data?.csrfToken) {
    csrfToken = response.data.csrfToken;
  }
  return response;
});

// List all the endpoints;
export const getRecommendedMovies = () =>
  axiosWrapper.get("/movies/recommended");
export const getAllMovies = (search) =>
  axiosWrapper.get("/movies", {
    params: search ? { search } : undefined,
  });
export const getMovieById = (data) => axiosWrapper.get(`/movies/${data}`);
export const getShowsByMovieAndLocation = (movieId, state, date) =>
  axiosWrapper.get("/shows", {
    params: {
      movieId,
      state,
      date,
    },
  });
export const getShowById = (data) => axiosWrapper.get(`/shows/${data}`);
export const getAllTheaters = () => axiosWrapper.get("/theaters");
export const getCsrfToken = () => axiosWrapper.get("/auth/csrf-token");

// Authentication APIS
export const sendOTP = (data) => axiosWrapper.post("/auth/send-otp", data);
export const verifyOTP = (data) => axiosWrapper.post("/auth/verify-otp", data);
export const activate = ({ id, ...data }) =>
  axiosWrapper.put(`/users/activate/${id}`, data);
export const logout = () => axiosWrapper.post("/auth/logout");
export const getUser = () => axiosWrapper.get("/users/me");


// Payment Endpoints
export const createOrderRazorpay = (data) => axiosWrapper.post("/payment/create-order", data);
export const verifyPaymentRazorpay = (data) => axiosWrapper.post("/payment/verify-payment", data);

// Booking Endpoints
export const bookShow = (data) => axiosWrapper.post("/book", data);
export const getUserBookings = () => axiosWrapper.get("/book");

// Administrator APIs
export const getAdminOverview = (params) => axiosWrapper.get("/admin/overview", { params });
export const getAdminMovies = (params) => axiosWrapper.get("/admin/movies", { params });
export const createAdminMovie = (data) => axiosWrapper.post("/admin/movies", data);
export const updateAdminMovie = (id, data) => axiosWrapper.patch(`/admin/movies/${id}`, data);
export const setAdminMovieStatus = (id, status) =>
  axiosWrapper.patch(`/admin/movies/${id}/status`, { status });
export const getAdminTheaters = (params) => axiosWrapper.get("/admin/theaters", { params });
export const createAdminTheater = (data) => axiosWrapper.post("/admin/theaters", data);
export const updateAdminTheater = (id, data) => axiosWrapper.patch(`/admin/theaters/${id}`, data);
export const setAdminTheaterStatus = (id, status) =>
  axiosWrapper.patch(`/admin/theaters/${id}/status`, { status });
export const getAdminScreens = (params) => axiosWrapper.get("/admin/screens", { params });
export const createAdminScreen = (data) => axiosWrapper.post("/admin/screens", data);
export const updateAdminScreen = (id, data) => axiosWrapper.patch(`/admin/screens/${id}`, data);
export const setAdminScreenStatus = (id, status) =>
  axiosWrapper.patch(`/admin/screens/${id}/status`, { status });
export const getAdminShows = (params) => axiosWrapper.get("/admin/shows", { params });
export const createAdminShow = (data) => axiosWrapper.post("/admin/shows", data);
export const updateAdminShow = (id, data) => axiosWrapper.patch(`/admin/shows/${id}`, data);
export const setAdminShowStatus = (id, status) =>
  axiosWrapper.patch(`/admin/shows/${id}/status`, { status });
export const deleteAdminShow = (id) => axiosWrapper.delete(`/admin/shows/${id}`);
export const getAdminBookings = (params) => axiosWrapper.get("/admin/bookings", { params });
export const getAdminPayments = (params) => axiosWrapper.get("/admin/payments", { params });
export const getAdminUsers = (params) => axiosWrapper.get("/admin/users", { params });
export const setAdminUserStatus = (id, status) =>
  axiosWrapper.patch(`/admin/users/${id}/status`, { status });
export const getAdminAuditLogs = (params) => axiosWrapper.get("/admin/audit-logs", { params });

// Interceptor

axiosWrapper.interceptors.response.use(
  (config) => {
    return config;
  },
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response &&
      error.response.status === 401 &&
      originalRequest &&
      !originalRequest._isRetry &&
      !originalRequest.url?.includes("/auth/refresh-token")
    ) {
      originalRequest._isRetry = true;

      try {
        await axiosWrapper.post("/auth/refresh-token");

        return axiosWrapper.request(originalRequest);
      } catch (error) {
        return Promise.reject(error);
      }
    }

    throw error;
  },
);
