/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";

const LocationContext = createContext()

const getSavedLocation = () => {
    try {
        return localStorage.getItem("bookmyscreen-location");
    } catch {
        return null;
    }
}

export const LocationProvide = ({children}) => {

    const savedLocation = getSavedLocation();
    const [location, setLocationState] = useState(savedLocation || "West Bengal");
    const [loading, setLoading] = useState(!savedLocation);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (savedLocation) {
            return;
        }

        const updateLocation = (value) => {
            if (!value) {
                return;
            }
            setLocationState(value);
            try {
                localStorage.setItem("bookmyscreen-location", value);
            } catch {
                setError("Location preference could not be saved");
            }
        };

        const fetchLocationData = async (latitude, longitude) => {
            try {
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
                );
                if (!res.ok) {
                    throw new Error("Location service request failed");
                }
                const data = await res.json();
                const userLocation = data?.address?.state;
                updateLocation(userLocation);
            } catch {
                setError("Failed to fetch location data");
            }finally {
                setLoading(false);  
            }
        }

        // Logic to fetch and set location
        if (!navigator.geolocation) {
            setError("Location access is unavailable in this browser");
            setLoading(false);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const {latitude, longitude} = position.coords;
                fetchLocationData(latitude, longitude);
            },
            () => {
                setError("Unable to retrieve your location");
                setLoading(false);
            }
        , { maximumAge: 600000, timeout: 8000 })

    }, [savedLocation]);

    const setLocation = (value) => {
        const nextLocation = value.trim();
        if (!nextLocation) {
            return;
        }
        setLocationState(nextLocation);
        try {
            localStorage.setItem("bookmyscreen-location", nextLocation);
        } catch {
            setError("Location preference could not be saved");
        }
    };

    return (
        <LocationContext.Provider value={{location, setLocation, loading, error}}>
            {children}
        </LocationContext.Provider>
    )
}

export const useLocation = () => useContext(LocationContext);