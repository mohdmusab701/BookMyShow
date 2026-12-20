import { useEffect, useState } from "react";
import { IoIosLogOut } from "react-icons/io";
import { FiCalendar, FiMail, FiPhone, FiUser } from "react-icons/fi";
import { useNavigate, useParams } from "react-router-dom";
import BookingHistory from "../components/profile/BookingHistory";
import { useAuth } from "../context/AuthContext";
import { tabs } from "../utils/constants";

const Profile = () => {
  const { id, tab } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("profile");
  const { user, logoutRequest } = useAuth();

  useEffect(() => {
    if (tab && tabs.includes(tab)) {
      setActiveTab(tab);
    }
  }, [tab]);

  const selectTab = (nextTab) => {
    setActiveTab(nextTab);
    navigate(`/profile/${id}/${nextTab}`);
  };

  return (
    <main className="min-h-screen bg-[var(--bms-background)] pb-12">
      <div className="border-b border-gray-200 bg-white">
        <nav className="bms-page-width flex gap-6 overflow-x-auto" aria-label="Account sections">
          {tabs.map((tabName) => (
            <button
              type="button"
              key={tabName}
              onClick={() => selectTab(tabName)}
              aria-current={activeTab === tabName ? "page" : undefined}
              className={`border-b-2 py-4 text-sm font-semibold capitalize transition ${
                activeTab === tabName
                  ? "border-[var(--bms-primary)] text-[var(--bms-primary)]"
                  : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
            >
              {tabName === "booking" ? "My bookings" : "Profile"}
            </button>
          ))}
        </nav>
      </div>

      <div className="bms-page-width py-8 sm:py-10">
        {activeTab === "profile" ? (
          <section aria-labelledby="profile-title" className="mx-auto max-w-4xl">
            <div className="relative overflow-hidden rounded-[24px] bg-[#19191f] px-6 py-8 text-white sm:px-9 sm:py-10">
              <div aria-hidden="true" className="bms-dot-pattern absolute inset-0 opacity-30" />
              <div aria-hidden="true" className="absolute -right-20 -top-32 h-72 w-72 rounded-full bg-[var(--bms-primary)]/30 blur-3xl" />
              <div className="relative flex flex-wrap items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 text-2xl text-white">
                    <FiUser aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm text-white/60">Welcome back</p>
                    <h1 id="profile-title" className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{user?.name || "Your account"}</h1>
                  </div>
                </div>
                <button type="button" onClick={() => logoutRequest()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:bg-white/10">
                  <IoIosLogOut aria-hidden="true" size={18} />
                  Log out
                </button>
              </div>
            </div>

            <div className="bms-surface mt-5 p-6 sm:p-8">
              <div className="mb-6">
                <h2 className="text-lg font-bold">Account details</h2>
                <p className="mt-1 text-sm text-gray-500">Contact details linked to your account.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                    <FiUser aria-hidden="true" /> Name
                  </div>
                  <p className="mt-2 break-words font-semibold text-gray-800">{user?.name || "Not provided"}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                    <FiMail aria-hidden="true" /> Email
                  </div>
                  <p className="mt-2 break-words font-semibold text-gray-800">{user?.email || "Not provided"}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                    <FiPhone aria-hidden="true" /> Phone
                  </div>
                  <p className="mt-2 break-words font-semibold text-gray-800">{user?.phone ? `+91 ${user.phone}` : "Not provided"}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                    <FiCalendar aria-hidden="true" /> Account
                  </div>
                  <p className="mt-2 font-semibold text-gray-800">BookMyScreen member</p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <BookingHistory />
        )}
      </div>
    </main>
  );
};

export default Profile;
