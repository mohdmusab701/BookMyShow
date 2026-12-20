import Header from "../components/seat-layout/Header";
import Footer from "../components/seat-layout/Footer";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getShowById } from "../apis/index";
import screenImg from "../assets/screen.png"; 
import { useSeatContext } from "../context/SeatContext";
import { useLocation } from "../context/LocationContext";
import { socket } from "../utils/socket";
import { useEffect, useState } from "react";

const Seat = ({ seat, row, selectedSeats, lockedSeats , onClick }) => {
  const seatId = `${row}${seat.number}`;
  const isLocked = lockedSeats?.includes(seatId);
  const isSelected = selectedSeats.includes(seatId);
  const isUnavailable = seat.status !== "AVAILABLE";

  return (
    <button
      type="button"
      aria-label={`Seat ${seatId}, ${isSelected ? "selected" : isLocked ? "temporarily unavailable" : isUnavailable ? "unavailable" : "available"}`}
      aria-pressed={isSelected}
      className={`grid h-8 w-8 place-items-center rounded-lg border text-xs font-semibold transition sm:h-9 sm:w-9 sm:text-sm
        ${
          isUnavailable
            ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400"
            : isLocked
              ? "cursor-not-allowed border-amber-200 bg-amber-50 text-amber-500"
              : isSelected
                ? "border-[var(--bms-primary)] bg-[var(--bms-primary)] text-white shadow-sm"
                : "border-gray-300 bg-white text-gray-700 hover:border-[var(--bms-primary)] hover:bg-rose-50"
        }`}
      disabled={isUnavailable || isLocked}
      onClick={onClick}
    >
      {isUnavailable || isLocked ? "×" : seat.number}
    </button>
  );
};

const SeatLayout = () => {

  const [lockedSeats, setLockedSeats] = useState([]);
  const {
    selectedSeats,
    setSelectedSeats,
    setShows,
    shows,
    setLockExpiresAt,
    pendingBooking,
    setPendingBooking,
  } = useSeatContext();
  const { location } = useLocation();

  const handleSelectSeat = (row, number) => {
    const seatId = `${row}${number}`;

    setSelectedSeats((prev) => 
      prev.includes(seatId) ? prev.filter((existingId) => existingId !== seatId) : [...prev, seatId]
    )
  
  }

  const { showId } = useParams();

  const {
    data: showData,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["show", showId],
    queryFn: async () => await getShowById(showId),
    enabled: !!showId,
    select: (res) => res.data,
  });


  const isSelectedSeats = selectedSeats.length > 0;


  /* Socket.io Code start  */

  useEffect(() => {
    if (pendingBooking && pendingBooking.showId !== showId) {
      setPendingBooking(null);
      setSelectedSeats([]);
      setShows(null);
      setLockExpiresAt(null);
      return;
    }

    if (!pendingBooking && shows?._id && shows._id !== showId) {
      setSelectedSeats([]);
      setShows(null);
      setLockExpiresAt(null);
    }
  }, [
    pendingBooking,
    setLockExpiresAt,
    setPendingBooking,
    setSelectedSeats,
    setShows,
    showId,
    shows,
  ]);

  useEffect(() => {
    if (showData) {
      setShows(showData);
    }
  }, [setShows, showData]);

  useEffect(() => {
    const onInitialLocks = ({ seatIds }) => {
      setLockedSeats(Array.isArray(seatIds) ? seatIds : []);
    };
    const onSeatLocked = ({ seatIds, showId: incomingShowId }) => {
      if (incomingShowId !== showId) return;
      setLockedSeats((previous) => [...new Set([...previous, ...seatIds])]);
    };
    const onSeatUnlocked = ({ seatIds, showId: incomingShowId }) => {
      if (incomingShowId !== showId) return;
      setLockedSeats((previous) => previous.filter((id) => !seatIds.includes(id)));
    };

    socket.on("locked-seats-initials", onInitialLocks);
    socket.on("seat-locked", onSeatLocked);
    socket.on("seat-unlocked", onSeatUnlocked);
    const joinShow = () => socket.emit("join-show", { showId });
    socket.on("connect", joinShow);
    if (socket.connected) {
      joinShow();
    }
    const refreshInterval = window.setInterval(() => {
      if (socket.connected) {
        socket.emit("join-show", { showId });
      }
    }, 30000);

    return () => {
      window.clearInterval(refreshInterval);
      socket.off("locked-seats-initials", onInitialLocks);
      socket.off("seat-locked", onSeatLocked);
      socket.off("seat-unlocked", onSeatUnlocked);
      socket.off("connect", joinShow);
      socket.emit("leave-show", { showId });
    };

  },[setSelectedSeats, showId])



  /* Socket.io Code ends */


  if (isLoading) {
    return (
      <main className="min-h-screen bg-[var(--bms-background)]">
        <Header />
        <div className="bms-page-width py-10" aria-label="Loading seat layout">
          <div className="bms-skeleton mx-auto h-12 max-w-xl rounded-full" />
          <div className="mt-10 space-y-4">
            {Array.from({ length: 5 }, (_, index) => <div key={index} className="bms-skeleton mx-auto h-10 max-w-3xl rounded-xl" />)}
          </div>
        </div>
      </main>
    );
  }

  if (isError || !showData) {
    return (
      <main className="min-h-screen bg-[var(--bms-background)]">
        <Header />
        <div className="bms-page-width py-12">
          <div role="alert" className="bms-surface mx-auto flex max-w-lg flex-col items-center gap-3 p-8 text-center">
            <h1 className="text-xl font-bold">Could not load this seat layout</h1>
            <p className="text-sm text-gray-500">The latest seat availability could not be retrieved.</p>
            <button type="button" disabled={isFetching} onClick={() => refetch()} className="bms-button-secondary text-sm disabled:opacity-60">
              {isFetching ? "Retrying..." : "Try again"}
            </button>
          </div>
        </div>
      </main>
    );
  }

  const groupedRows = (showData.seatLayout || []).reduce((groups, row) => {
    if (!groups[row.type]) groups[row.type] = { price: row.price, rows: [] };
    groups[row.type].rows.push(row);
    return groups;
  }, {});

  return (
    <main className="min-h-screen bg-[var(--bms-background)]">
      <div className="sticky top-0 z-30">
        <Header showData={showData} />
      </div>

      <div className="bms-page-width pb-32 pt-7 sm:pt-9">
        <div className="mb-7 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Pick your seats</p>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-gray-900 sm:text-2xl">Make it a great view</h2>
        </div>

        <div className="mb-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-gray-600" aria-label="Seat legend">
          <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded border border-gray-300 bg-white" />Available</span>
          <span className="inline-flex items-center gap-2"><span className="grid h-4 w-4 place-items-center rounded border border-gray-200 bg-gray-100 text-[10px] text-gray-400">×</span>Unavailable</span>
          <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded border border-amber-200 bg-amber-50" />Held by another guest</span>
          <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded bg-[var(--bms-primary)]" />Selected</span>
        </div>

        <div className="bms-surface overflow-hidden px-3 py-7 sm:px-6 sm:py-9">
          {Object.keys(groupedRows).length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">No seat layout is available for this show.</p>
          ) : (
            <div className="space-y-8">
              {Object.entries(groupedRows).map(([type, { price, rows }]) => (
                <section key={type} aria-label={`${type} seats, ₹${price} each`}>
                  <div className="mb-4 flex flex-wrap items-baseline justify-center gap-x-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-gray-800">{type}</h3>
                    <span className="text-xs font-semibold text-gray-500">₹{Number(price).toLocaleString("en-IN")} per seat</span>
                  </div>
                  <div className="scrollbar-hide w-full overflow-x-auto pb-2">
                    <div className="mx-auto w-max space-y-2">
                      {rows.map((rowObj) => (
                        <div key={rowObj.row} className="flex items-center gap-2">
                          <span className="w-5 shrink-0 text-right text-xs font-bold text-gray-400">{rowObj.row}</span>
                          <div className="flex gap-1">
                            {rowObj.seats.map((seat) => (
                              <Seat
                                key={`${rowObj.row}${seat.number}`}
                                seat={seat}
                                row={rowObj.row}
                                selectedSeats={selectedSeats}
                                lockedSeats={lockedSeats}
                                onClick={() => handleSelectSeat(rowObj.row, seat.number)}
                              />
                            ))}
                          </div>
                          <span className="w-5 text-xs font-bold text-gray-400">{rowObj.row}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              ))}
            </div>
          )}

          <div className="mt-10 flex flex-col items-center" aria-label="Cinema screen">
            <img src={screenImg} alt="Cinema screen" className="w-full max-w-[420px] object-contain opacity-80" />
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.24em] text-gray-400">Screen this way</p>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 px-3 py-2 shadow-[0_-8px_28px_rgba(20,20,30,0.08)] backdrop-blur-md">
        <Footer isSelected={isSelectedSeats} selectedSeats={selectedSeats} showData={showData} state={location} />
      </div>
    </main>
  );
};

export default SeatLayout;
