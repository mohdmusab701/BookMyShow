import React from "react";
import { useNavigate } from "react-router-dom";
import { useSeatContext } from "../../context/SeatContext";
import { socket } from "../../utils/socket";
import toast from "react-hot-toast";
import { useState } from "react";

const Footer = ({ isSelected, selectedSeats, showData, state }) => {
  const navigate = useNavigate();
  const { setShows, setLockExpiresAt } = useSeatContext();
  const [isLocking, setIsLocking] = useState(false);

  const handleNavigateToCheckout = () => {
    if (!showData?._id || selectedSeats.length === 0) {
      return;
    }

    setIsLocking(true);
    socket.timeout(5000).emit(
      "lock-seats",
      {
        showId: showData._id,
        seatIds: selectedSeats,
      },
      (error, result) => {
        setIsLocking(false);
        if (error || !result?.success) {
          toast.error(result?.message || "Could not reserve these seats. Try again.");
          return;
        }

        setShows(showData);
        setLockExpiresAt(result.expiresAt || Date.now() + 300_000);
        navigate(`/shows/${showData._id}/${state}/checkout`);
      }
    );
  }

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
              {isLocking ? "Reserving..." : "Proceed"}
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
