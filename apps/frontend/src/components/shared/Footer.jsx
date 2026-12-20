import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import mainLogo from "../../assets/main-icon-white.png";

const Footer = () => {
  const { auth, user, toggleModal } = useAuth();

  return (
    <footer className="bg-[#17171c] text-gray-300">
      <div className="bms-page-width grid gap-10 py-10 sm:grid-cols-[1.4fr_1fr_1fr] sm:py-14">
        <div>
          <Link to="/" aria-label="BookMyScreen home" className="inline-flex rounded-lg">
            <img src={mainLogo} alt="BookMyScreen" className="mb-4 w-36 object-contain" />
          </Link>
          <p className="max-w-sm text-sm leading-6 text-gray-400">
            Find a movie, choose your seats, and make your next outing memorable.
          </p>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-white">Explore</h2>
          <div className="flex flex-col items-start gap-3 text-sm text-gray-400">
            <Link to="/movies" className="transition hover:text-white">Movies</Link>
            <Link to="/#events" className="transition hover:text-white">Live experiences</Link>
            {auth ? (
              <Link to={`/profile/${user?._id}/booking`} className="transition hover:text-white">My bookings</Link>
            ) : (
              <button type="button" onClick={() => toggleModal()} className="transition hover:text-white">Sign in</button>
            )}
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-white">BookMyScreen</h2>
          <p className="text-sm leading-6 text-gray-400">
            Showtimes and availability are provided by participating theatres and may change.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="bms-page-width flex flex-col gap-3 py-5 text-xs leading-5 text-gray-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} BookMyScreen. All rights reserved.</p>
          <p className="max-w-3xl">
            Movie artwork and other content remain the property of their respective owners.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
