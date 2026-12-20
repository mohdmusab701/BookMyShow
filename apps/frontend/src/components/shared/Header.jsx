import mainLogo from "../../assets/main-icon.png";
import { FaUser } from "react-icons/fa";
import { FiChevronDown, FiMapPin } from "react-icons/fi";
import { useEffect } from "react";
import { useLocation as useLocationContext } from "../../context/LocationContext";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { getAllTheaters } from "../../apis";
import MovieSearch from "../movies/MovieSearch";

const Header = () => {
  const { location, setLocation } = useLocationContext();
  const { toggleModal, auth, user } = useAuth();
  const navigate = useNavigate();
  const route = useLocation();
  const theatersQuery = useQuery({
    queryKey: ["theaters"],
    queryFn: getAllTheaters,
    staleTime: 5 * 60 * 1000,
  });
  const theaters = Array.isArray(theatersQuery.data?.data)
    ? theatersQuery.data.data
    : [];
  const availableLocations = [
    ...new Set(theaters.map((theater) => theater.state).filter(Boolean)),
  ].sort();
  if (location && !availableLocations.includes(location)) {
    availableLocations.unshift(location);
  }

  useEffect(() => {
    if (route.pathname !== "/" || route.hash !== "#events") return undefined;
    const timeout = window.setTimeout(() => {
      document.getElementById("events")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => window.clearTimeout(timeout);
  }, [route.hash, route.pathname]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-gray-100 bg-white/95 text-sm shadow-[0_5px_20px_rgba(20,20,30,0.04)] backdrop-blur-md">
      <div className="bms-page-width">
        <div className="flex min-h-[76px] items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            aria-label="BookMyScreen home"
            className="shrink-0 rounded-lg"
          >
            <img src={mainLogo} alt="BookMyScreen" className="h-7 w-auto object-contain max-[360px]:h-6 sm:h-9" />
          </button>

          <MovieSearch className="hidden w-full max-w-[480px] sm:block" />

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-5">
            <label className="flex max-w-[112px] items-center gap-1 rounded-xl border border-gray-100 bg-gray-50 px-2 py-2 text-gray-600 max-[360px]:max-w-[76px] sm:max-w-[190px] sm:gap-1.5 sm:px-3">
              <FiMapPin aria-hidden="true" className="shrink-0 text-[17px] text-[var(--bms-primary)]" />
              <span className="sr-only">Select location</span>
              <select
                id="location-select"
                aria-label="Select location"
                value={location || ""}
                onChange={(event) => setLocation(event.target.value)}
                className="min-w-0 flex-1 appearance-none truncate bg-transparent font-medium outline-none"
              >
                {availableLocations.map((availableLocation) => (
                  <option key={availableLocation} value={availableLocation}>
                    {availableLocation}
                  </option>
                ))}
              </select>
              <FiChevronDown aria-hidden="true" className="shrink-0 text-gray-400" />
            </label>

            {auth ? (
              <button
                type="button"
                onClick={() => navigate(`/profile/${user?._id}/profile`)}
                className="flex max-w-[180px] items-center gap-2 rounded-xl px-2 py-2 font-semibold transition hover:bg-gray-50"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-rose-50 text-[var(--bms-primary)]">
                  <FaUser aria-hidden="true" />
                </span>
                <span className="hidden truncate sm:inline">{user?.name || "My account"}</span>
              </button>
            ) : (
              <button type="button" onClick={() => toggleModal()} className="bms-button-primary min-h-10 rounded-xl px-3 text-xs max-[360px]:!px-2 sm:px-4 sm:text-sm">
                Sign in
              </button>
            )}
          </div>
        </div>

        <div className="pb-3 sm:hidden">
          <MovieSearch className="w-full" />
        </div>
      </div>

      <nav aria-label="Explore categories" className="border-t border-gray-100 bg-[#fbfbfc]">
        <div className="bms-page-width flex items-center justify-between gap-5 py-2.5">
          <div className="scrollbar-hide flex items-center gap-6 overflow-x-auto whitespace-nowrap font-medium text-gray-600">
            <button
              type="button"
              onClick={() => navigate("/movies")}
              aria-current={route.pathname.startsWith("/movies") ? "page" : undefined}
              className={`transition hover:text-[var(--bms-primary)] ${route.pathname.startsWith("/movies") ? "font-bold text-[var(--bms-primary)]" : ""}`}
            >
              Movies
            </button>
            <button type="button" onClick={() => navigate("/#events")} className="transition hover:text-[var(--bms-primary)]">Events</button>
            <span className="cursor-default text-gray-400">Stream</span>
            <span className="cursor-default text-gray-400">Plays</span>
            <span className="cursor-default text-gray-400">Sports</span>
            <span className="cursor-default text-gray-400">Activities</span>
          </div>
          <div className="hidden shrink-0 items-center gap-5 font-medium text-gray-500 lg:flex">
            <span>ListYourShow</span>
            <span>Corporates</span>
            <span>Offers</span>
            <span>Gift Cards</span>
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
