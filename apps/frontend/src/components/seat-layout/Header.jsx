import mainLogo from "../../assets/main-icon.png";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { FiUser } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";

dayjs.extend(customParseFormat);

const Header = ({ showData, type }) => {
  const navigate = useNavigate();
  const { auth, user, toggleModal } = useAuth();
  const theater = showData?.theater || {};
  const showDate = showData?.date ? dayjs(showData.date, "DD-MM-YYYY") : null;

  return (
    <header className="border-b border-gray-100 bg-white/95 shadow-[0_5px_20px_rgba(20,20,30,0.05)] backdrop-blur-md">
      <div className="bms-page-width flex min-h-[72px] items-center justify-between gap-3">
        <button type="button" onClick={() => navigate("/")} aria-label="BookMyScreen home" className="shrink-0 rounded-lg">
          <img src={mainLogo} alt="BookMyScreen" className="h-8 w-auto object-contain" />
        </button>

        <div className="min-w-0 flex-1 px-2 text-center">
          {type === "checkout" ? (
            <>
              <h1 className="truncate text-sm font-bold text-gray-900 sm:text-base">Secure checkout</h1>
              <p className="mt-0.5 hidden text-xs text-gray-500 sm:block">Review and confirm your booking</p>
            </>
          ) : (
            <>
              <h1 className="truncate text-sm font-bold text-gray-900 sm:text-base">{showData?.movie?.title || "Choose your seats"}</h1>
              <p className="mt-1 truncate text-[10px] text-gray-500 sm:text-xs">
                {showDate?.isValid() ? `${showDate.format("ddd, D MMM")} · ` : ""}
                {showData?.startTime || ""}
                {theater.name ? ` · ${theater.name}` : ""}
                {theater.city ? `, ${theater.city}` : ""}
              </p>
            </>
          )}
        </div>

        {auth ? (
          <button
            type="button"
            onClick={() => navigate(`/profile/${user?._id}/profile`)}
            aria-label={`Open ${user?.name || "account"} profile`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-50 text-[var(--bms-primary)] transition hover:bg-rose-100"
          >
            <FiUser aria-hidden="true" />
          </button>
        ) : (
          <button type="button" onClick={() => toggleModal()} className="bms-button-primary min-h-9 shrink-0 rounded-xl px-3 text-xs sm:px-4 sm:text-sm">
            Sign in
          </button>
        )}
      </div>

      {type !== "checkout" && (
        <div className="border-t border-gray-100 bg-gray-50/80">
          <div className="bms-page-width flex items-center gap-2 py-2.5">
            <span className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-900">
              {showData?.startTime || "Showtime"}
            </span>
            {showData?.format && <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-600">{showData.format}</span>}
            {showData?.audioType && <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-600">{showData.audioType}</span>}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
