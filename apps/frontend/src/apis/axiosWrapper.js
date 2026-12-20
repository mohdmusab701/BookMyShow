import axios from "axios";

const defaultHeader = {
    "Content-Type": "application/json",
    Accept : "application/json",
};

const backendBaseURL = import.meta.env.VITE_BACKEND_URL?.trim();

export const axiosWrapper = axios.create({
    baseURL : backendBaseURL,
    withCredentials: true,
    headers : { ...defaultHeader },
})

axiosWrapper.interceptors.request.use((config) => {
    if (!backendBaseURL) {
        return Promise.reject(
            new Error("VITE_BACKEND_URL is not configured for this frontend deployment."),
        );
    }

    if (import.meta.env.PROD) {
        try {
            const backendHost = new URL(backendBaseURL).hostname.toLowerCase();
            if (["localhost", "127.0.0.1", "::1"].includes(backendHost)) {
                return Promise.reject(
                    new Error("Production VITE_BACKEND_URL must point to the deployed backend."),
                );
            }
        } catch {
            return Promise.reject(
                new Error("Production VITE_BACKEND_URL must be an absolute backend URL."),
            );
        }
    }

    return config;
});