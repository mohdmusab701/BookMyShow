import { lazy, Suspense } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation, useMatch } from "react-router-dom";
import Header from "./components/shared/Header";
import Footer from "./components/shared/Footer";
import { Toaster } from "react-hot-toast";
import { useLoadUser } from "./hooks/useLoadUser";
import FullScreenLoader from "./components/shared/FullScreenLoader";
import { useAuth } from "./context/AuthContext";
import SignInModel from "./components/shared/SignInModel";
import ErrorBoundary from "./components/shared/ErrorBoundary";

const Home = lazy(() => import("./pages/Home"));
const Movies = lazy(() => import("./pages/Movies"));
const MovieDetails = lazy(() => import("./pages/MovieDetails"));
const Profile = lazy(() => import("./pages/Profile"));
const SeatLayout = lazy(() => import("./pages/SeatLayout"));
const Checkout = lazy(() => import("./pages/Checkout"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminEntityPage = lazy(() => import("./pages/admin/AdminEntityPage"));
const AdminRecordsPage = lazy(() => import("./pages/admin/AdminRecordsPage"));
const AdminUnavailable = lazy(() => import("./pages/admin/AdminUnavailable"));


const PrivateRoute = () => {
  const { auth }  = useAuth();
  return auth ? <Outlet /> : <Navigate to="/" replace />;
}

const AdminRoute = () => {
  const { auth, user, toggleModal } = useAuth();
  if (!auth) {
    return (
      <section className="bms-page-width flex min-h-[65vh] flex-col items-center justify-center py-16 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Administrator access</p>
        <h1 className="mt-3 text-2xl font-extrabold text-gray-900">Sign in to continue</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-gray-500">Use your existing BookMyScreen account. Administrator access is granted by an existing administrator; public sign-up cannot assign this role.</p>
        <button type="button" className="bms-button-primary mt-6" onClick={toggleModal}>Sign in</button>
      </section>
    );
  }
  if (user?.role !== "admin") {
    return (
      <section className="bms-page-width flex min-h-[65vh] flex-col items-center justify-center py-16 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Access denied</p>
        <h1 className="mt-3 text-2xl font-extrabold text-gray-900">Administrator role required</h1>
        <p className="mt-2 text-sm text-gray-500">Your account does not have permission to open this area.</p>
        <Link to="/" className="bms-button-primary mt-6 no-underline">Back to BookMyScreen</Link>
      </section>
    );
  }
  return <Outlet />;
};

function  App() {
  
  const { isLoading } = useLoadUser();
  

   // Hide header/footer only on seat layout page
  const isSeatLayoutPage = useMatch(
    "/movies/:movieId/:movieName/:state/theater/:theaterId/show/:showId/seat-layout"
  );

  const isCheckoutPage = useMatch("/shows/:showId/:state/checkout");
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  if(isLoading) {
    return <FullScreenLoader />
  }

  return (
    <>
      <Toaster 
        position="top-right"
        toastOptions={{
          style : {
            fontSize : "14px",
          }
        }}
      />
      <div className="flex flex-col min-h-screen">
        {!isAdminRoute && !isSeatLayoutPage && !isCheckoutPage && <Header />}
        <main className="flex-grow">
          <ErrorBoundary>
            <Suspense fallback={<FullScreenLoader />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/movies" element={<Movies />} />
                <Route path="/movies/:id/ticket" element={<MovieDetails />} />
                <Route path="/movies/:state/:movieName/:id/ticket" element={<MovieDetails />} />
                <Route path="/movies/:movieId/:movieName/:state/theater/:theaterId/show/:showId/seat-layout" element={<SeatLayout />} />
                <Route path="/shows/:showId/:state/checkout" element={<Checkout />} />
                <Route path="/admin" element={<AdminRoute />}>
                  <Route element={<AdminLayout />}>
                    <Route index element={<AdminDashboard />} />
                    <Route path="movies" element={<AdminEntityPage type="movies" />} />
                    <Route path="theaters" element={<AdminEntityPage type="theaters" />} />
                    <Route path="screens" element={<AdminEntityPage type="screens" />} />
                    <Route path="shows" element={<AdminEntityPage type="shows" />} />
                    <Route path="bookings" element={<AdminRecordsPage type="bookings" />} />
                    <Route path="payments" element={<AdminRecordsPage type="payments" />} />
                    <Route path="users" element={<AdminRecordsPage type="users" />} />
                    <Route path="audit-logs" element={<AdminRecordsPage type="audit-logs" />} />
                    <Route path="coupons" element={<AdminUnavailable type="coupons" />} />
                    <Route path="reviews" element={<AdminUnavailable type="reviews" />} />
                    <Route path="notifications" element={<AdminUnavailable type="notifications" />} />
                    <Route path="settings" element={<AdminUnavailable type="settings" />} />
                    <Route path="refunds" element={<AdminUnavailable type="refunds" />} />
                  </Route>
                </Route>
                <Route element={<PrivateRoute />}>
                  <Route path="/profile/:id/:tab" element={<Profile />} />
                </Route>
                <Route
                  path="*"
                  element={
                    <section className="bms-page-width flex min-h-[50vh] flex-col items-center justify-center py-16 text-center">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">404 · Page not found</p>
                      <h1 className="mt-3 text-2xl font-extrabold text-gray-900">That page doesn’t exist</h1>
                      <Link to="/" className="bms-button-primary mt-6 no-underline">Back to home</Link>
                    </section>
                  }
                />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
        {!isAdminRoute && !isSeatLayoutPage && !isCheckoutPage && <Footer />}
      </div>
      <SignInModel />
    </>
  );
}

export default App;
