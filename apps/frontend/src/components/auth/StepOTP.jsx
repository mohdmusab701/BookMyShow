import {useRef, useState} from "react";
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

          // Focus on next input
          if(value !== "" && index < inputRef.current.length - 1){
            inputRef.current[index + 1]?.focus();
          }
        }
    }

    const handleClearOtp = () => {
      setOtpArray(new Array(4).fill(""));
      inputRef.current[0]?.focus();
    }

  return (
    <div className="flex flex-col gap-3 px-10 py-6">
      <h2 className="text-center text-lg font-semibold">
        Enter the code we just mailed you
      </h2>
      <p className="text-center text-sm text-gray-500">
        If you don't have an account, we'll create one for you.
      </p>

      {/* OTP INPUT */}
      <div className="flex items-center justify-center">
        {otpArray.map((digit, index) => (
            <input
                key={index}
                ref={(ref) => (inputRef.current[index] = ref)}
                type="text"
                name="otp"
                maxLength={1}
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                value={digit}
                onChange={(e) => handleOtpChange(e, index)}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !digit && index > 0) {
                    inputRef.current[index - 1]?.focus();
                  }
                }}
                className="w-12 h-12 font-bold text-center rounded-md mx-1 border border-gray-200 text-white-500 outline-none"
            />
        ))}

        <button onClick={handleClearOtp} type="button" className="w-8 cursor-pointer h-8 border border-gray-200 items-center
        text-[#f74565] ml-1 font-bold rounded-md">
            <IoClose size={24} className="inline" />
        </button>
      </div>

      {isExpired ? (
        <p className="text-center text-xs text-indigo-500">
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
        <p className="text-center text-sm ">OTP expires in {displayTime}</p>
      )}

      <button
        type="button"
        onClick={handleVerifyOtp}
        disabled={verifyOtpLoader}
        className="w-full cursor-pointer text-white bg-black py-2 rounded-md text-lg hover:bg-gray-800 transition"
      >
        {verifyOtpLoader ? "Verifying..." : "Continue"}
      </button>

      <p className="text-[#c4c5c5] text-center m-auto text-[12px]">
        By entering your email id, you're agreeing to our{" "}
        Terms of Service and Privacy Policy. Thanks!
      </p>
    </div>
  );
};

export default StepOTP;
