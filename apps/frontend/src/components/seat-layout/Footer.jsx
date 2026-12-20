import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSeatContext } from "../../context/SeatContext";
import { socket } from "../../utils/socket";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { calculateTotalPrice } from "../../utils";

const Footer = ({ isSelected, selectedSeats, showData, state }) => {
  const navigate = useNavigate();
  const {
    auth,
    user,
    setAuth,
    setUser,
    toggleModal,
    showModal,
    socketReadyForAuth,
  } = useAuth();
  const {
    setShows,
    setLockExpiresAt,
    pendingBooking,
    setPendingBooking,
  } = useSeatContext();
  const [isLocking, setIsLocking] = useState(false);
  const loginPromptedRef = useRef(false);
  const lockRequestRef = useRef(null);
  const { total, valid } = calculateTotalPrice(selectedSeats, showData?.seatLayout);

  const handleNavigateToCheckout = () => {
    if (!showData?._id || selectedSeats.length === 0) {
      return;
    }

    setPendingBooking({
      showId: showData._id,
      state: state || "",
      seatIds: [...selectedSeats],
      continueToPayment: true,
      lockExpiresAt: null,
    });

    if (!auth || !user?.activateUser) {
      toast("Please log in to continue with your booking.");
      if (!auth && !loginPromptedRef.current) {
        loginPromptedRef.current = true;
      }
      if (!showModal) {
        toggleModal();
      }
    }
  };

  useEffect(() => {
    if (!pendingBooking?.continueToPayment) {
      loginPromptedRef.current = false;
      return;
    }

    if (!auth || !user?.activateUser) {
      if (!loginPromptedRef.current) {
        loginPromptedRef.current = true;
        if (!auth) {
          toast("Please log in to continue with your booking.");
        }
      }
      if (!showModal) {
        toggleModal();
      }
      return;
    }

    loginPromptedRef.current = false;
    if (
      !user?.activateUser ||
      !socketReadyForAuth ||
      pendingBooking.showId !== showData?._id
    ) {
      return;
    }

    const requestKey = `${pendingBooking.showId}:${pendingBooking.seatIds.join(",")}`;
    if (lockRequestRef.current === requestKey) {
      return;
    }

    lockRequestRef.current = requestKey;
    setIsLocking(true);
    const handleLockResult = (error, result) => {
        if (lockRequestRef.current !== requestKey) {
          return;
        }

        lockRequestRef.current = null;
        setIsLocking(false);
        if (error || !result?.success) {
          if (result?.code === "AUTH_REQUIRED") {
            setAuth(false);
            setUser(null);
            if (!showModal) {
              toggleModal();
            }
            toast("Your session expired. Log in again to continue.");
            return;
          }
          setPendingBooking(null);
          setLockExpiresAt(null);
          toast.error(result?.message || "Could not reserve these seats. Try again.");
          return;
        }

        setShows(showData);
        setLockExpiresAt(result.expiresAt || Date.now() + 300_000);
        navigate(`/shows/${showData._id}/${pendingBooking.state}/checkout`);
    };

    socket.timeout(5000).emit(
      "join-show",
      { showId: pendingBooking.showId },
      (joinError, joinResult) => {
        if (lockRequestRef.current !== requestKey) {
          return;
        }
        if (joinError || !joinResult?.success) {
          handleLockResult(joinError || new Error(joinResult?.message), null);
          return;
        }

        socket.timeout(5000).emit(
          "lock-seats",
          {
            showId: pendingBooking.showId,
            seatIds: pendingBooking.seatIds,
          },
          handleLockResult
        );
      }
    );
  }, [
    auth,
    navigate,
    pendingBooking,
    setLockExpiresAt,
    setPendingBooking,
    setShows,
    setAuth,
    setUser,
    showModal,
    showData,
    socketReadyForAuth,
    state,
    toggleModal,
    user?.activateUser,
  ]);

  return (
    <div className="bms-page-width flex min-h-[60px] items-center justify-between gap-3">
      {isSelected ? (
        <>
          <div className="min-w-0">
            <p className="font-bold text-gray-900">{selectedSeats.length} {selectedSeats.length === 1 ? "seat" : "seats"} selected</p>
            <p className="mt-1 truncate text-xs text-gray-500">Estimated total: {valid ? `₹${total.toLocaleString("en-IN")}` : "Seat price unavailable"}</p>
          </div>
          <button
            type="button"
            onClick={handleNavigateToCheckout}
            disabled={isLocking || !valid}
            className="bms-button-primary min-h-11 shrink-0 rounded-xl px-4 text-sm sm:px-6"
          >
            {isLocking ? "Reserving..." : !auth || !user?.activateUser ? "Sign in to continue" : "Continue"}
          </button>
        </>
      ) : (
        <p className="w-full text-center text-sm font-medium text-gray-500">Select available seats to see your booking total.</p>
      )}
    </div>
  );
};

export default Footer;
