import { useEffect, useState } from "react";

const useCurrentStateLocation = () => {
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const { latitude, longitude } = position.coords;
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
        );
        if (!response.ok) {
          throw new Error("Location lookup failed");
        }
        const data = await response.json();
        if (!cancelled) {
          setLocation(data?.address?.state || null);
        }
      } catch {
        if (!cancelled) {
          setError("Could not determine your current location.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, () => {
      if (!cancelled) {
        setError("Permission denied or unable to fetch location.");
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return { location, loading, error };
};

export default useCurrentStateLocation;
