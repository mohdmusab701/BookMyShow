import { useRef, useState } from "react";
import { useCountdown } from "../../hooks/useCountdown";
import { IoClose } from "react-icons/io5";
import { useAuth } from "../../context/AuthContext";
import toast from "react-hot-toast";

const StepOTP = ({ onNext }) => {

    const [otpArray, setOtpArray] = useState(new Array(4).fill(""));
    const inputRef = useRef([]);
    const {
      verifyOtpRequest,
      sendOtpRequest,
      authData,
      otpLoader,
      verifyOtpLoader,
    } = useAuth();

    const { displayTime, isExpired, reset } = useCountdown({
        initialTimeInSeconds : 2 * 60,
    })

    const handleVerifyOtp = (e) => {
        e.preventDefault();
        if (otpArray.some((digit) => !/^\d$/.test(digit))) {
          toast.error("Enter the four-digit verification code");
          return;
        }
        const otp = otpArray.join("");
        verifyOtpRequest(otp, onNext);
    }

    const handleResendOtp = (e) => {
        e.preventDefault();
        if (!authData?.email) {
          toast.error("Please start sign-in again to request another code");
          return;
        }
        sendOtpRequest({
          email: authData.email,
          onNext: () => {
            setOtpArray(new Array(4).fill(""));
            reset();
            inputRef.current[0]?.focus();
          },
        });
    }

    const handleOtpChange = ({ target }, index) => {
      const { value } = target;
      if (value === "" || /^\d$/.test(value)) {
        setOtpArray((current) => current.map((digit, idx) => (idx === index ? value : digit)));
        if (value !== "" && index < inputRef.current.length - 1) {
          inputRef.current[index + 1]?.focus();
        }
      }
    };

    const handleOtpPaste = (event) => {
      const pastedOtp = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
      if (!pastedOtp) return;
      event.preventDefault();
      const digits = [...pastedOtp];
      setOtpArray([...digits, ...new Array(4 - digits.length).fill("")]);
      inputRef.current[Math.min(digits.length, 3)]?.focus();
    };

    const handleClearOtp = () => {
      setOtpArray(new Array(4).fill(""));
      inputRef.current[0]?.focus();
    }

  return (
    <div className="flex flex-col gap-4 px-7 py-7 sm:px-9">
      <h2 className="text-center text-xl font-bold tracking-tight">
        Enter your verification code
      </h2>
      <p className="text-center text-sm text-gray-500">
        Check your email and enter the four-digit code.
      </p>
      {authData?.email && (
        <p className="text-center text-xs text-gray-500">
          Sent to <span className="font-semibold text-gray-700">{authData.email}</span>
        </p>
      )}

      <div className="flex items-center justify-center gap-2">
        {otpArray.map((digit, index) => (
            <input
                key={index}
                ref={(ref) => (inputRef.current[index] = ref)}
                type="text"
                name="otp"
                aria-label={`Verification code digit ${index + 1}`}
                maxLength={1}
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                value={digit}
                onChange={(e) => handleOtpChange(e, index)}
                onPaste={handleOtpPaste}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !digit && index > 0) {
                    inputRef.current[index - 1]?.focus();
                  }
                }}
                className="h-14 w-14 rounded-xl border border-gray-200 bg-gray-50 text-center text-xl font-bold text-gray-900 outline-none transition focus:border-rose-300 focus:bg-white focus:ring-4 focus:ring-rose-50"
            />
        ))}

        <button onClick={handleClearOtp} type="button" aria-label="Clear verification code" className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-gray-200 text-[var(--bms-primary)] transition hover:bg-rose-50">
            <IoClose size={21} />
        </button>
      </div>

      {isExpired ? (
        <p className="text-center text-xs text-rose-600" role="status">
          OTP expired. Please{" "}
          <button
            type="button"
            className="underline disabled:opacity-50"
            disabled={otpLoader}
            onClick={handleResendOtp}
          >
            {otpLoader ? "sending..." : "resend OTP"}
          </button>.
        </p>
      ) : (
        <p className="text-center text-sm text-gray-500" role="status">Code expires in <span className="font-semibold text-gray-700">{displayTime}</span></p>
      )}

      <button
        type="button"
        onClick={handleVerifyOtp}
        disabled={verifyOtpLoader || isExpired}
        className="bms-button-primary w-full"
      >
        {verifyOtpLoader ? "Verifying..." : "Continue"}
      </button>

      <p className="text-center text-xs leading-5 text-gray-400">
        By continuing, you agree to our Terms of Service and Privacy Policy.
      </p>
    </div>
  );
};

export default StepOTP;
