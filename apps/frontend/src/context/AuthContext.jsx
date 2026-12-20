/* eslint-disable react-refresh/only-export-components */
import { useContext, createContext, useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { sendOTP, verifyOTP, activate, logout } from "../apis";
import { toast } from "react-hot-toast";
import { socket } from "../utils/socket";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {

    const [step, setStep] = useState(1);
    const [showModal , setShowModal] = useState(false);
    const [user, setUser] = useState(null);
    const [authData, setAuthData] = useState();
    const [auth, setAuth] = useState(false);
    const [socketAuthState, setSocketAuthState] = useState(null);

    useEffect(() => {
        let isCurrentConnection = true;
        const handleConnect = () => {
            if (isCurrentConnection) {
                setSocketAuthState(auth);
            }
        };
        const handleDisconnect = () => {
            if (isCurrentConnection) {
                setSocketAuthState(null);
            }
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.disconnect();
        socket.connect();

        return () => {
            isCurrentConnection = false;
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.disconnect();
        };
    }, [auth]);

    // Mutations
    const sendOtpRequestMutation = useMutation({
        mutationFn : (email) => sendOTP({email}),
    })

    const verifyOtpRequestMutation = useMutation({
        mutationFn : (reqData) => verifyOTP(reqData),
    })

    const activateUserMutation = useMutation({
        mutationFn : (reqData) => activate(reqData),
    })

    const logOutMutation = useMutation({
        mutationFn : () => logout(),
    })


    const toggleModal = () => {
        setShowModal((current) => !current)
        if(step !== 1){
            setStep(1);
        }
    }

    const sendOtpRequest = async ({email, onNext}) => {
        sendOtpRequestMutation.mutate(email, {
            onSuccess : (res) => {
                setAuthData(res.data);
                toast.success("OTP sent to your email");
                onNext?.();
            },
            onError : (err) => {
                toast.error(err?.response?.data?.message || "Could not send the verification code");
            }
        })
        
    }

    const verifyOtpRequest = async (otp, onNext) => {
        const { hash, email } = authData;
        const reqData = {otp, hash, email};

        verifyOtpRequestMutation.mutate(reqData, {
            onSuccess : (res) => {
                setAuthData(null);
                setUser(res.data.user);
                setAuth(true);
                if(!res.data.user?.activateUser){
                    onNext();
                }else{
                    setStep(1);
                    toggleModal();
                }
            },
            onError : (err) => {
                toast.error(err?.response?.data?.message || "Could not verify the code");
            }
        })
    }

    const activateUserRequest = async (data) => {
        const { name, phone } = data;
        const id = user?._id;
        const reqData = { id, name, phone };

        activateUserMutation.mutate(reqData, {
            onSuccess : (res) => {
                setUser(res.data);
                setStep(1);
                toggleModal();
            },
            onError : (err) => {
                toast.error(err?.response?.data?.message || "Could not save your account details");
            }
        })
    };

    const logoutRequest = () => {
        logOutMutation.mutate(null, {
            onSuccess: () => {
            setAuth(false);
            setUser(null);
            window.location.href = "/" 
        },
            onError: (error) => {
            toast.error(error?.response?.data?.message || "Could not log out");
        },
        })
    }

    return (
        <AuthContext.Provider value={{ step, setStep, showModal, toggleModal, sendOtpRequest, authData, user, setUser ,verifyOtpRequest, activateUserRequest, logoutRequest, auth, setAuth, socketReadyForAuth: socketAuthState === auth && socket.connected, otpLoader:sendOtpRequestMutation.isPending, verifyOtpLoader: verifyOtpRequestMutation.isPending, activateUserLoader: activateUserMutation.isPending }}>
            {children}
        </AuthContext.Provider>
    )

}

export const useAuth = () => useContext(AuthContext);