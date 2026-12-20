import { useState } from "react";
import { useAuth } from "../../context/AuthContext";

const StepAccountCreation = () => {

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const { activateUserRequest, activateUserLoader } = useAuth();

  const handleActivateAccount = (e) => {
    e.preventDefault();
    activateUserRequest({name, phone});
  }

  return (
    <form onSubmit={handleActivateAccount} className="flex flex-col gap-4 px-7 py-7 sm:px-9">
      <h2 className="text-center text-xl font-bold tracking-tight">Finish setting up your account</h2>
      <p className="text-center text-sm text-gray-500">
        Add your name and phone number to continue.
      </p>

      <label htmlFor="account-name" className="text-sm font-semibold text-gray-700">Full name</label>
        <input
          id="account-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          className="-mt-3 h-12 rounded-xl border border-gray-200 bg-gray-50 px-4 text-base outline-none transition focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-50"
          autoComplete="name"
          required
        />
      <label htmlFor="account-phone" className="text-sm font-semibold text-gray-700">Phone number</label>
        <input
          id="account-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit mobile number"
          className="-mt-3 h-12 rounded-xl border border-gray-200 bg-gray-50 px-4 text-base outline-none transition focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-50"
          inputMode="numeric"
          autoComplete="tel-national"
          pattern="[0-9]{10}"
          maxLength={10}
          required
        />

      <button
        type="submit"
        disabled={activateUserLoader}
        className="bms-button-primary mt-1 w-full"
      >
        {activateUserLoader ? "Saving..." : "Continue"}
      </button>

      <p className="text-center text-xs leading-5 text-gray-400">
        Your details are used to manage bookings on BookMyScreen.
      </p>
    </form>
  );
};

export default StepAccountCreation;
