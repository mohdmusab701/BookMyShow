/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from "react";

const SeatContext = createContext();

export const SeatContextProvider = ({ children }) => {

    const [shows, setShows] = useState(null);
    const [selectedSeats, setSelectedSeats] = useState([]);
    const [lockExpiresAt, setLockExpiresAt] = useState(null);

    return (
        <SeatContext.Provider value={{ shows, setShows, selectedSeats, setSelectedSeats, lockExpiresAt, setLockExpiresAt }}>
            {children}
        </SeatContext.Provider>
    );
}

export const useSeatContext = () => useContext(SeatContext);