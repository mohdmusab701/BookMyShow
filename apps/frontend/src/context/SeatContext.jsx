/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";

const SeatContext = createContext();
const PENDING_BOOKING_KEY = "bookmyscreen.pendingBooking";
const SEAT_ID_PATTERN = /^[A-Z][1-9]\d?$/;

const readPendingBooking = () => {
    try {
        const stored = window.sessionStorage.getItem(PENDING_BOOKING_KEY);
        if (!stored) {
            return null;
        }

        const pendingBooking = JSON.parse(stored);
        if (
            typeof pendingBooking?.showId !== "string" ||
            !/^[a-f\d]{24}$/i.test(pendingBooking.showId) ||
            typeof pendingBooking.state !== "string" ||
            pendingBooking.continueToPayment !== true ||
            !Array.isArray(pendingBooking.seatIds) ||
            pendingBooking.seatIds.length === 0 ||
            !pendingBooking.seatIds.every(
                (seatId) => typeof seatId === "string" && SEAT_ID_PATTERN.test(seatId),
            ) ||
            new Set(pendingBooking.seatIds).size !== pendingBooking.seatIds.length ||
            (pendingBooking.lockExpiresAt !== null &&
                !Number.isFinite(pendingBooking.lockExpiresAt))
        ) {
            window.sessionStorage.removeItem(PENDING_BOOKING_KEY);
            return null;
        }

        return pendingBooking;
    } catch {
        return null;
    }
};

export const SeatContextProvider = ({ children }) => {
    const [initialPendingBooking] = useState(readPendingBooking);
    const [pendingBooking, setPendingBooking] = useState(initialPendingBooking);
    const [shows, setShows] = useState(null);
    const [selectedSeats, setSelectedSeats] = useState(
        () => initialPendingBooking?.seatIds || [],
    );
    const [lockExpiresAt, setLockExpiresAt] = useState(
        () => initialPendingBooking?.lockExpiresAt || null,
    );

    useEffect(() => {
        try {
            if (pendingBooking) {
                window.sessionStorage.setItem(
                    PENDING_BOOKING_KEY,
                    JSON.stringify({ ...pendingBooking, seatIds: selectedSeats, lockExpiresAt }),
                );
            } else {
                window.sessionStorage.removeItem(PENDING_BOOKING_KEY);
            }
        } catch {
            console.error("Could not persist pending booking state");
        }
    }, [pendingBooking, selectedSeats, lockExpiresAt]);

    return (
        <SeatContext.Provider
            value={{
                shows,
                setShows,
                selectedSeats,
                setSelectedSeats,
                lockExpiresAt,
                setLockExpiresAt,
                pendingBooking,
                setPendingBooking,
            }}
        >
            {children}
        </SeatContext.Provider>
    );
}

export const useSeatContext = () => useContext(SeatContext);