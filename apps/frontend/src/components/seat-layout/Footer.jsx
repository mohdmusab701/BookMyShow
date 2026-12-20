import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSeatContext } from "../../context/SeatContext";
import { socket } from "../../utils/socket";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";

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
    <>
      {isSelected ? (
        <div className="bg-white py-3 px-6 flex items-center justify-between z-10">
            <p className="text-gray-700 font-medium text-base">{selectedSeats.length} Seat{selectedSeats.length !== 1 ? 's' : ''} Selected</p>
            <button
              type="button"
              onClick={handleNavigateToCheckout}
              disabled={isLocking}
              className="bg-black cursor-pointer text-white px-6 py-2 rounded-lg font-semibold disabled:opacity-60"
            >
              {isLocking ? "Reserving..." : auth ? "Proceed" : "Login to proceed"}
            </button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <p className="text-xs font-bold text-purple-600 tracking-wider">
            SCREEN THIS WAY
          </p>
          <div className="flex gap-4 text-xs mt-3">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 border rounded-[4px]"></div>
              <p>Available</p>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-gray-200 border rounded-[4px] flex items-center justify-center">
                <small className="-mt-1">x</small>
              </div>
              Occupied
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-purple-600 rounded-[4px]"></div>
              Selected
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Footer;
