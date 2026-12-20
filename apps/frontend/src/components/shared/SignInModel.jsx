import { useCallback, useEffect } from "react";
import { IoClose } from "react-icons/io5";
import mainWhiteLogo from "../../assets/main-icon-white.png";
import { useAuth } from "../../context/AuthContext";
import StepEmail from "../auth/StepEmail";
import StepOTP from "../auth/StepOTP";
import StepAccountCreation from "../auth/StepAccountCreation";
import { useSeatContext } from "../../context/SeatContext";

const steps = {
  1: StepEmail,
  2: StepOTP,
  3: StepAccountCreation,
};

const SignInModel = () => {
  const { step, setStep, showModal, toggleModal } = useAuth();
  const { pendingBooking, setPendingBooking } = useSeatContext();

  const Step = steps[step];
  const handleClose = useCallback(() => {
    if (pendingBooking?.continueToPayment) {
      setPendingBooking(null);
    }
    toggleModal();
  }, [pendingBooking?.continueToPayment, setPendingBooking, toggleModal]);

  const onNext = () => {
    setStep(step + 1);
  };

  useEffect(() => {
    if (!showModal) return undefined;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") handleClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showModal, handleClose]);

  if (!showModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="my-auto max-h-[min(92vh,720px)] w-full max-w-md overflow-y-auto rounded-[24px] bg-white shadow-2xl animate-fadeIn"
      >
        <div className="relative overflow-hidden bg-[#19191f] px-6 pb-6 pt-7 text-center text-white">
          <div aria-hidden="true" className="bms-dot-pattern absolute inset-0 opacity-30" />
          <div aria-hidden="true" className="absolute -right-10 -top-20 h-48 w-48 rounded-full bg-[var(--bms-primary)]/30 blur-3xl" />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close sign-in"
            className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
          >
            <IoClose className="text-2xl" />
          </button>
          <img
            src={mainWhiteLogo}
            alt="BookMyScreen"
            className="relative mx-auto mb-2 h-12"
          />
          <h1 id="signin-title" className="relative text-lg font-bold">Welcome to BookMyScreen</h1>
          <p className="relative mt-1 text-sm text-white/65">Sign in to continue to your tickets.</p>
        </div>

        <div className="px-1 pb-1">
          {pendingBooking?.continueToPayment && (
            <p className="mx-7 mt-5 rounded-xl bg-rose-50 px-4 py-3 text-center text-sm font-medium text-rose-800" role="status">
              Please log in to continue with your booking.
            </p>
          )}
          {Step ? <Step onNext={onNext} /> : null}
        </div>
      </section>
    </div>
  );
};

export default SignInModel;
