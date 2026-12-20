import React, { useEffect, useRef, useState } from "react";
import Header from "../components/seat-layout/Header";
import dayjs from "dayjs";
import { calculateTotalPrice, groupSeatsByType } from "../utils";
import { FaInfoCircle } from "react-icons/fa";
import { BiSolidOffer } from "react-icons/bi";
import { CiCircleQuestion, CiUser } from "react-icons/ci";
import { useAuth } from "../context/AuthContext";
import { useLocation } from "../context/LocationContext";
import { useSeatContext } from "../context/SeatContext";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { razorPayScript } from "../utils/constants";
import { useMutation, useQuery } from "@tanstack/react-query";
import { bookShow, createOrderRazorpay, getShowById, verifyPaymentRazorpay } from "../apis/index";
import { socket  } from "../utils/socket";

function loadScript(src) {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => {
      resolve(true);
    };
    script.onerror = () => {
      resolve(false);
    }

    document.body.appendChild(script);
  })
}

const Checkout = () => {
  const navigate = useNavigate();
  const { showId: routeShowId, state: routeState } = useParams();
  const {
    user,
    auth,
    setAuth,
    setUser,
    toggleModal,
    showModal,
    socketReadyForAuth,
  } = useAuth();
  const { location } = useLocation();
  const {
    selectedSeats,
    setSelectedSeats,
    shows: storedShowData,
    setShows,
    lockExpiresAt,
    setLockExpiresAt,
    pendingBooking,
    setPendingBooking,
  } = useSeatContext();
  const showQuery = useQuery({
    queryKey: ["show", routeShowId],
    queryFn: () => getShowById(routeShowId),
    enabled: !!routeShowId && storedShowData?._id !== routeShowId,
    select: (response) => response.data,
  });
  const showData =
    storedShowData?._id === routeShowId ? storedShowData : showQuery.data;
  const showId = showData?._id || routeShowId;
  const [timeLeft, setTimeLeft] = useState(() =>
    lockExpiresAt ? Math.max(0, Math.ceil((lockExpiresAt - Date.now()) / 1000)) : 300
  );
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [retryPaymentResponse, setRetryPaymentResponse] = useState(null);
  const [retryBookingRequest, setRetryBookingRequest] = useState(null);
  const paymentFinishedRef = useRef(false);
  const paymentAttemptRef = useRef(false);
  const paymentResponseReceivedRef = useRef(false);
  const verificationInFlightRef = useRef(false);
  const autoPaymentStartedRef = useRef(false);

  const releaseSeatLocks = () => {
    if (showId && selectedSeats.length > 0) {
      socket.emit("unlock-seats", { showId, seatIds: selectedSeats });
    }
  };

  const returnToSeatSelection = (message) => {
    if (paymentFinishedRef.current || paymentResponseReceivedRef.current) {
      return;
    }

    paymentFinishedRef.current = true;
    paymentAttemptRef.current = false;
    releaseSeatLocks();
    setPendingBooking(null);
    setSelectedSeats([]);
    setShows(null);
    setLockExpiresAt(null);
    toast.error(message);
    navigate(-1);
  };

  useEffect(() => {
    if (showData && storedShowData?._id !== showData._id) {
      setShows(showData);
    }
  }, [setShows, showData, storedShowData?._id]);

  useEffect(() => {
    if (!lockExpiresAt || paymentResponseReceivedRef.current) {
      return;
    }

    setTimeLeft(Math.max(0, Math.ceil((lockExpiresAt - Date.now()) / 1000)));
    const interval = setInterval(() => {
      setTimeLeft((previous) => {
        if (previous <= 1) {
          clearInterval(interval);
          if (showId) {
            socket.emit("unlock-seats", { showId, seatIds: selectedSeats });
          }
          setPendingBooking(null);
          setSelectedSeats([]);
          setShows(null);
          setLockExpiresAt(null);
          toast.error("Time expired!");
          navigate("/");
          return 0;
        }
        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    navigate,
    selectedSeats,
    showId,
    lockExpiresAt,
    setLockExpiresAt,
    setPendingBooking,
    setSelectedSeats,
    setShows,
  ]);

  const { base, tax, total, valid: validPrice } = calculateTotalPrice(
    selectedSeats,
    showData?.seatLayout,
  );

  useEffect(() => {
    if (
      !showQuery.isLoading &&
      (!showData ||
        selectedSeats.length === 0 ||
        pendingBooking?.showId !== routeShowId)
    ) {
      navigate("/");
    }
  }, [
    navigate,
    pendingBooking?.showId,
    routeShowId,
    selectedSeats.length,
    showData,
    showQuery.isLoading,
  ]);


  /* Payment Gateway Integration Start */

  const bookTicketMutation = useMutation({
    mutationFn: (reqData) => bookShow(reqData),
    onSuccess: (data) => {
      toast.success(data?.data?.message);
      socket.emit("unlock-seats", {
        showId,
        seatIds: selectedSeats
      });
      paymentFinishedRef.current = true;
      paymentAttemptRef.current = false;
      paymentResponseReceivedRef.current = false;
      setPaymentProcessing(false);
      setRetryPaymentResponse(null);
      setRetryBookingRequest(null);
      setPendingBooking(null);
      setSelectedSeats([]);
      setShows(null);
      setLockExpiresAt(null);
      navigate(`/profile/${user?._id}/booking`);
    },
    onError: (error, reqData) => {
      const message =
        error?.response?.data?.message ||
        "Payment completed but the booking could not be confirmed.";
      setPaymentProcessing(false);
      setRetryBookingRequest(reqData);
      toast.error(`${message} Payment ID: ${reqData.paymentId}`);
    },
  });

  const verifyPaymentAndBook = async (response) => {
    if (verificationInFlightRef.current) {
      return;
    }

    verificationInFlightRef.current = true;
    paymentResponseReceivedRef.current = true;
    setRetryPaymentResponse(response);
    setPaymentProcessing(true);
    try {
      await verifyPaymentRazorpay(response);
      const request = {
        showId,
        seats: selectedSeats,
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
      };
      setRetryPaymentResponse(null);
      setRetryBookingRequest(request);
      bookTicketMutation.mutate(request);
    } catch (error) {
      setPaymentProcessing(false);
      toast.error(
        error?.response?.data?.message ||
          "Payment could not be verified. Retry verification; do not pay again.",
      );
    } finally {
      verificationInFlightRef.current = false;
    }
  };

  const createOrderMutation = useMutation({
    mutationFn: (reqData) => createOrderRazorpay(reqData),
    onSuccess: (data) => {
      const orderData = data?.data;
      if (!orderData?.id || !orderData.amount || !orderData.currency) {
        returnToSeatSelection("The payment order response was incomplete");
        return;
      }

      const options = {
        key: `${import.meta.env.VITE_RAZORPAY_API_KEY}`,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "BookMyScreen",
        description: "Secure Payment for Your Booking",
        order_id: orderData.id,
        handler: verifyPaymentAndBook,
        modal: {
          ondismiss: () => {
            if (!paymentResponseReceivedRef.current) {
              returnToSeatSelection("Payment cancelled. Your seat selection was released.");
            }
          },
        },
        prefill: {
          name: user?.name,
          email: user?.email,
          contact: user?.phone,
        },
        theme: { color: "#025cca" },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", () => {
        returnToSeatSelection("Payment failed. Your seat selection was released.");
      });
      rzp.open();
    },
    onError: (error) => {
      paymentAttemptRef.current = false;
      if (error?.response?.status === 401) {
        setAuth(false);
        setUser(null);
        autoPaymentStartedRef.current = false;
        toast("Your session expired. Log in again to continue.");
        if (!showModal) {
          toggleModal();
        }
        return;
      }
      returnToSeatSelection(
        error?.response?.data?.message || "Could not create the payment order",
      );
    },
  });

  const handleBookSeat = async () => {
    if (!auth || !user?.activateUser) {
      if (!pendingBooking?.continueToPayment && showData && selectedSeats.length > 0) {
        setPendingBooking({
          showId,
          state: routeState || "",
          seatIds: [...selectedSeats],
          continueToPayment: true,
          lockExpiresAt,
        });
      }
      if (!showModal) {
        toggleModal();
      }
      toast("Please log in to continue with your booking.");
      return;
    }

    if (retryBookingRequest) {
      bookTicketMutation.mutate(retryBookingRequest);
      return;
    }
    if (retryPaymentResponse) {
      await verifyPaymentAndBook(retryPaymentResponse);
      return;
    }
    if (
      paymentAttemptRef.current ||
      createOrderMutation.isPending ||
      bookTicketMutation.isPending
    ) {
      return;
    }

    if (!showData || !validPrice) {
      toast.error("Your selected seats are no longer available.");
      return;
    }

    paymentFinishedRef.current = false;
    paymentAttemptRef.current = true;
    paymentResponseReceivedRef.current = false;
    try {
      const loaded = await loadScript(razorPayScript);
      if (!loaded) {
        paymentAttemptRef.current = false;
        autoPaymentStartedRef.current = false;
        toast.error("Razorpay SDK failed to load. Are you online?");
        return;
      }

      createOrderMutation.mutate({
        showId,
        seats: selectedSeats,
      });
    } catch (error) {
      paymentAttemptRef.current = false;
      autoPaymentStartedRef.current = false;
      toast.error(error?.message || "Could not load the payment service");
    }
  };
  const handleBookSeatRef = useRef(handleBookSeat);
  handleBookSeatRef.current = handleBookSeat;

  useEffect(() => {
    if (
      !pendingBooking?.continueToPayment ||
      pendingBooking.showId !== routeShowId ||
      selectedSeats.length === 0
    ) {
      return;
    }

    if (!auth || !user?.activateUser) {
      if (!showModal) {
        if (!auth) {
          toast("Please log in to continue with your booking.");
        }
        toggleModal();
      }
      return;
    }

    if (!socketReadyForAuth || !showData || autoPaymentStartedRef.current) {
      return;
    }

    autoPaymentStartedRef.current = true;
    void handleBookSeatRef.current();
  }, [
    auth,
    pendingBooking,
    routeShowId,
    selectedSeats.length,
    showData,
    showModal,
    socketReadyForAuth,
    toggleModal,
    user?.activateUser,
  ]);


  /* Payment Gateway Integration End */



  return (
    <div className="min-h-screen w-full bg-white">
      <Header type="checkout" />

      <div className="max-w-6xl mx-auto px-4 py-6">
        <p className="text-red-500 text-center mb-3 text-lg border rounded-[14px] border-dashed py-2 font-semibold">
          Time left: {String(Math.floor(timeLeft / 60)).padStart(2, "0")}:
          {String(timeLeft % 60).padStart(2, "0")}
        </p>
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Section */}
          <div className="flex-1 space-y-4">
            {/* Movie Details */}
            <div className="flex gap-4">
              <img
                src={showData?.movie.posterUrl}
                alt={showData?.movie.title}
                className="w-[60px] h-[90px] rounded object-cover"
              />
              <div>
                <h3 className="font-semibold text-lg">
                  {showData?.movie.title}
                </h3>
                <p className="text-sm text-gray-600">
                  {showData?.movie.certification} •{" "}
                  {showData?.movie.languages.join(", ")} •{" "}
                  {showData?.movie.format.join(", ")}
                </p>
                <p className="text-sm text-gray-600">
                  {showData?.theater.name}, {showData?.theater.city},{" "}
                  {showData?.theater.state}
                </p>
              </div>
            </div>
            {/* Show Details */}
            <div className="border border-gray-200 rounded-[24px] px-6 py-5">
              <p className="text-md font-medium border-b pb-5 border-gray-200">
                {dayjs(showData?.date, "DD-MM-YYYY")
                  .format("D MMMM YYYY")
                  .split(" ")
                  .slice(0, 2)
                  .join(" ")}{" "}
                &nbsp;•{" "}
                <span className="font-semibold">{showData?.startTime}</span>
              </p>
              <div className="flex items-center justify-between mt-4 mb-4">
                <div>
                  <p className="text-md mt-2 font-semibold">
                    {selectedSeats.length} ticket
                  </p>
                  <div className="text-sm text-gray-500">
                    <span className="font-medium">
                      {groupSeatsByType(selectedSeats).map(
                        ({ type, seats }) => (
                          <p key={type} className="font-medium">
                            {type} - {seats.join(", ")}
                          </p>
                        ),
                      )}
                    </span>
                  </div>
                </div>
                <p className="text-md font-semibold mt-2">
                  <span className="text-gray-700">₹</span>
                  {base}
                </p>
              </div>
            </div>

            {/* Cancellation Notice */}
            <div className="bg-white border rounde-[24px] border-gray-200 text-yellow-800 text-sm px-6 py-5 tracking-wide">
              <span className="font-medium flex items-center gap-2">
                <FaInfoCircle size={24} /> No cancellation or refund available
                after payment.
              </span>
            </div>

            {/* Offers */}
            <div className="flex items-center justify-between border rounded-[24px] border-gray-200 px-6 py-5">
              <p className="font-medium text-sm flex items-center gap-2">
                <BiSolidOffer size={20} /> Available Offers
              </p>
              <p className="text-sm text-center text-blue-600 font-medium">
                View all offers
              </p>
            </div>
          </div>

          {/* Right Section */}
          <div className="w-full lg:w-[300px] space-y-4">
            <h4 className="font-medium text-gray-900 text-lg">
              Payment Summary
            </h4>
            <div className="border border-gray-200 rounded-[24px] px-6 py-7 space-y-2">
              <div className="flex justify-between text-md">
                <span className="text-sm text-gray-500">Order amount</span>
                <span>₹{base}</span>
              </div>
              <div className="flex justify-between text-md pb-4">
                <span className="font-semibold text-sm">Taxes & fees (5%)</span>
                <span>₹{tax}</span>
              </div>
              <div className="flex justify-between text-md font-semibold border-t border-gray-200 pt-4">
                <span>To be paid</span>
                <span>₹{total}</span>
              </div>
            </div>

            {/* User details */}
            <h4 className="text-lg font-medium">Your details</h4>
            <div className="border flex items-start gap-3 border-gray-200 rounded-[24px] px-6 py-7">
              <CiUser size={24} />
              <div className="-mt-1">
                <p className="text-sm font-medium">{user?.name || "Log in to continue"}</p>
                {user?.phone && <p className="text-sm text-gray-600">+91-{user.phone}</p>}
                <p className="text-sm text-gray-600">{user?.email}</p>
                <p className="text-sm text-gray-600">{location}</p>
              </div>
            </div>

            {/* Terms and button */}
            <div className="border border-gray-200 rounded-[24px] px-6 py-5">
              <p className="text-sm font-medium flex items-center gap-2">
                <CiCircleQuestion size={24} /> Terms and conditions
              </p>
            </div>

            <button
              type="button"
              onClick={handleBookSeat}
              disabled={!validPrice || createOrderMutation.isPending || bookTicketMutation.isPending || paymentProcessing}
              className="flex w-full justify-between items-center bg-black rounded-[24px] px-6 py-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <p className="text-white font-bold">
                {validPrice ? `₹${total}` : "Seats unavailable"}{" "}
                {validPrice && <span className="text-xs font-medium">TOTAL</span>}
              </p>
              <p className="text-white font-medium">
                {!auth || !user?.activateUser
                  ? "Log in to continue"
                  : retryBookingRequest
                    ? "Retry booking confirmation"
                    : retryPaymentResponse
                      ? "Retry payment verification"
                      : createOrderMutation.isPending || bookTicketMutation.isPending || paymentProcessing
                  ? "Processing..."
                  : "Proceed To Pay"}
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
