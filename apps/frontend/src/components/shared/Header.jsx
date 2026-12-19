import mainLogo from "../../assets/main-icon.png";
import { FaSearch, FaUser } from "react-icons/fa";
import { useLocation as useLocationContext } from "../../context/LocationContext";
import { useNavigate, useSearchParams } from "react-router-dom";
import SignInModel from "./SignInModel";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { getAllTheaters } from "../../apis";

const Header = () => {

  const { location, setLocation } = useLocationContext();
  const { toggleModal, auth, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const theatersQuery = useQuery({
    queryKey: ["theaters"],
    queryFn: getAllTheaters,
    staleTime: 5 * 60 * 1000,
  });
  const availableLocations = [
    ...new Set((theatersQuery.data?.data || []).map((theater) => theater.state).filter(Boolean)),
  ].sort();
  if (location && !availableLocations.includes(location)) {
    availableLocations.unshift(location);
  }

  const handleSearch = (event) => {
    event.preventDefault();
    const search = event.currentTarget.elements.search.value.trim();
    navigate(search ? `/movies?search=${encodeURIComponent(search)}` : "/movies");
  };

  return (
    <div className="w-full text-sm bg-white">
      {/* Top Navbar */}
      <div className="px-4 md:px-8">
        <div
          className="max-w-screen-xl mx-auto flex justify-between items-center
            py-3"
        >
          {/* Left Part */}
          <div className="flex items-center space-x-4">
            <button type="button" onClick={() => navigate("/")} aria-label="BookMyScreen home">
              <img src={mainLogo} alt="BookMyScreen" className="h-8 object-contain" />
            </button>
            <form onSubmit={handleSearch} className="relative hidden sm:block">
              <input
                type="search"
                name="search"
                defaultValue={searchParams.get("search") || ""}
                placeholder="Search movies"
                aria-label="Search movies"
                className="border border-gray-300 rounded px-4 py-1.5 w-36 md:w-[400px] max-w-[40vw] text-sm outline-none"
              />
              <button type="submit" aria-label="Search" className="absolute right-2 top-2.5 text-gray-500">
                <FaSearch />
              </button>
            </form>
          </div>
          {/* Right Part */}
          <div className="flex item-center space-x-6">
            <div className="text-sm font-medium cursor-pointer mt-2">
              <label className="sr-only" htmlFor="location-select">Select location</label>
              <select
                id="location-select"
                aria-label="Select location"
                value={location || ""}
                onChange={(event) => setLocation(event.target.value)}
                className="max-w-[130px] md:max-w-none bg-transparent cursor-pointer"
              >
                {availableLocations.map((availableLocation) => (
                  <option key={availableLocation} value={availableLocation}>
                    {availableLocation}
                  </option>
                ))}
              </select>
            </div>
            {
              auth ? (
                  <>
                    <span className="text-sm font-medium border rounded-full border-gray-300 p-2">
                      <FaUser className="text-gray-500" />
                    </span>
                    <button type="button" onClick={() => navigate(`/profile/${user?._id}/profile`)} className="text-sm -ml-3 font-normal hover:text-red-500">
                      Hi, {user ? user?.name : "Test User"} &nbsp; ▼
                    </button>
                  </>
              ) : (
                <button
              onClick={() => toggleModal()}
              className="bg-[#f84464] cursor-pointer
                    text-white px-4 py-1.5 rounded text-sm"
            >
              Sign in
            </button>
              )
            }
          </div>
        </div>
        <form onSubmit={handleSearch} className="relative sm:hidden pb-3">
            <input
              type="search"
              name="search"
              defaultValue={searchParams.get("search") || ""}
              placeholder="Search movies"
              aria-label="Search movies"
              className="border border-gray-300 rounded px-4 py-2 w-full text-sm outline-none"
            />
            <button type="submit" aria-label="Search" className="absolute right-3 top-2.5 text-gray-500">
              <FaSearch />
            </button>
        </form>
      </div>
      {/* Bottom Navbar */}
      <div className="bg-[#f2f2f2] px-4 md:px-8">
        <div className="max-w-screen-xl mx-auto flex justify-between items-center py-2 text-gray-700">
          <div className="flex items-center gap-4 md:gap-6 font-medium overflow-x-auto whitespace-nowrap">
            <button type="button" onClick={() => navigate("/movies")} className="hover:text-red-500">Movies</button>
            <span>Stream</span>
            <span>Events</span>
            <span>Plays</span>
            <span>Sports</span>
            <span>Activities</span>
          </div>

            <div className="hidden lg:flex items-center space-x-6 text-sm">
                <span>ListYourShow</span>
                <span>Corporates</span>
                <span>Offers</span>
                <span>Gift Cards</span>
            </div>

        </div>
      </div>
      <SignInModel />
    </div>
  );
};

export default Header;
