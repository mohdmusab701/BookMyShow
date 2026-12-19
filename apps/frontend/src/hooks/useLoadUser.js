import { useEffect, useState } from "react";
import { getCsrfToken, getUser } from "../apis";
import { useAuth } from "../context/AuthContext";


export const useLoadUser = () => {
    const [ isLoading, setIsLoading ] = useState(true);
    const { setUser, setAuth } = useAuth();

    useEffect(() => {
        (async () => {
            try {
                await getCsrfToken();
                const { data } = await getUser();
                setUser(data);
                setAuth(true);
            } catch (error) {
                setUser(null);
                setAuth(false);
                if (error?.response?.status !== 401) {
                    console.error("Could not restore the user session", error);
                }
            }finally {
                setIsLoading(false);
            }
        })();
    }, [setAuth, setUser]);


    return { isLoading };
}