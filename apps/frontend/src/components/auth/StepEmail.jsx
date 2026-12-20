import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { BeatLoader } from "react-spinners";

const StepEmail = ({ onNext }) => {
  const [email, setEmail] = useState("");
  const { sendOtpRequest, otpLoader } = useAuth();

  const handleSendOtp = (event) => {
    event.preventDefault();
    if (!email.trim()) return;
    sendOtpRequest({ email: email.trim(), onNext });
  };

  return (
    <form onSubmit={handleSendOtp} className="flex flex-col gap-4 px-7 py-7 sm:px-9">
      <h2 className="text-center text-xl font-bold tracking-tight">Sign in with email</h2>
      <p className="text-center text-sm leading-5 text-gray-500">
        We’ll send you a one-time verification code.
      </p>

      <label htmlFor="signin-email" className="text-sm font-semibold text-gray-700">Email address</label>
      <input
        id="signin-email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@example.com"
        className="h-12 rounded-xl border border-gray-200 bg-gray-50 px-4 text-base outline-none transition focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-50"
        autoComplete="email"
        required
      />

      <button type="submit" disabled={otpLoader} className="bms-button-primary mt-1 w-full">
        {otpLoader ? <BeatLoader size={10} color="white" /> : "Send verification code"}
      </button>

      <p className="text-center text-xs leading-5 text-gray-400">
        By continuing, you agree to our Terms of Service and Privacy Policy.
      </p>
    </form>
  );
};

export default StepEmail;