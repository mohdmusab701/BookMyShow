import { lazy, Suspense } from "react";
import { Link, Navigate, Outlet, Route, Routes, useMatch } from "react-router-dom";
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


const PrivateRoute = () => {
  const { auth }  = useAuth();
  return auth ? <Outlet /> : <Navigate to="/" replace />;
}

function  App() {
  
  const { isLoading } = useLoadUser();
  

   // Hide header/footer only on seat layout page
  const isSeatLayoutPage = useMatch(
    "/movies/:movieId/:movieName/:state/theater/:theaterId/show/:showId/seat-layout"
  );

  const isCheckoutPage = useMatch("/shows/:showId/:state/checkout");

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
        {!isSeatLayoutPage && !isCheckoutPage && <Header />}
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
        {!isSeatLayoutPage && !isCheckoutPage && <Footer />}
      </div>
      <SignInModel />
    </>
  );
}

export default App;
