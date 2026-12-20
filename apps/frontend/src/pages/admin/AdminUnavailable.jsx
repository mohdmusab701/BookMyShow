import { FiLock } from "react-icons/fi";

const descriptions = {
  coupons: "Discounts are not backed by a coupon model or checkout validation yet.",
  reviews: "The application does not currently store customer reviews.",
  notifications: "There is no persisted notification system configured.",
  settings: "Platform-wide settings are not stored as editable records.",
  refunds: "Refunds are not integrated or tracked. Payment records currently represent verified captured bookings only.",
};

const AdminUnavailable = ({ type }) => (
  <section className="bms-surface mx-auto flex min-h-[360px] max-w-2xl flex-col items-center justify-center p-8 text-center">
    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-2xl text-[var(--bms-primary)]">
      <FiLock aria-hidden="true" />
    </span>
    <p className="mt-5 text-xs font-bold uppercase tracking-[0.15em] text-[var(--bms-primary)]">Not configured</p>
    <h1 className="mt-2 text-2xl font-extrabold capitalize">{type}</h1>
    <p className="mt-3 max-w-lg text-sm leading-6 text-gray-500">{descriptions[type]}</p>
    <p className="mt-4 text-xs text-gray-400">This section is intentionally unavailable rather than showing invented data or implying unsupported actions.</p>
  </section>
);

export default AdminUnavailable;
