import React, { useEffect, useRef, useState } from "react";
import Header from "../components/seat-layout/Header";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { calculateTotalPrice, groupSeatsByType } from "../utils";
import { FiClock, FiInfo, FiShield, FiUser } from "react-icons/fi";
import { useAuth } from "../context/AuthContext";
import { useLocation } from "../context/LocationContext";
import { useSeatContext } from "../context/SeatContext";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { razorPayScript } from "../utils/constants";
import { useMutation, useQuery } from "@tanstack/react-query";
import { bookShow, createOrderRazorpay, getShowById, verifyPaymentRazorpay } from "../apis/index";
import { socket  } from "../utils/socket";
import fallbackPoster from "../assets/bookMyScreen.png";

dayjs.extend(customParseFormat);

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
    <div className="min-h-screen w-full bg-[var(--bms-background)]">
      <Header type="checkout" />

      <main className="bms-page-width py-7 sm:py-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Almost there</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">Review your booking</h1>
          </div>
          <div className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${
            timeLeft < 60 ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800"
          }`} role="timer" aria-label={`${Math.floor(timeLeft / 60)} minutes and ${timeLeft % 60} seconds remaining`}>
            <FiClock aria-hidden="true" />
            {String(Math.floor(timeLeft / 60)).padStart(2, "0")}:{String(timeLeft % 60).padStart(2, "0")} left
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <section className="bms-surface flex items-center gap-4 p-5 sm:p-6">
              <img
                src={showData?.movie?.posterUrl || fallbackPoster}
                alt={showData?.movie?.title ? `${showData.movie.title} poster` : "Movie poster"}
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = fallbackPoster;
                }}
                className="h-24 w-16 shrink-0 rounded-xl bg-gray-100 object-cover sm:h-28 sm:w-[76px]"
              />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-gray-900 sm:text-xl">{showData?.movie?.title}</h2>
                <p className="mt-1 text-xs text-gray-500">
                  {[showData?.movie?.certification, ...(showData?.movie?.languages || []), ...(showData?.format ? [showData.format] : [])].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-2 text-sm font-medium text-gray-700">
                  {[showData?.theater?.name, showData?.theater?.city, showData?.theater?.state].filter(Boolean).join(", ")}
                </p>
              </div>
            </section>

            <section className="bms-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4">
                <h2 className="font-bold text-gray-900">Show details</h2>
                <span className="text-sm font-semibold text-gray-700">
                  {showData?.date ? dayjs(showData.date, "DD-MM-YYYY").format("ddd, D MMM YYYY") : ""}
                  {showData?.startTime ? ` · ${showData.startTime}` : ""}
                </span>
              </div>
              <div className="flex flex-col justify-between gap-4 pt-4 sm:flex-row sm:items-start">
                <div>
                  <p className="font-semibold text-gray-800">{selectedSeats.length} {selectedSeats.length === 1 ? "ticket" : "tickets"}</p>
                  <div className="mt-2 space-y-1 text-sm text-gray-500">
                    {groupSeatsByType(selectedSeats).map(({ type, seats }) => (
                      <p key={type}><span className="font-medium text-gray-700">{type}</span> · {seats.join(", ")}</p>
                    ))}
                  </div>
                </div>
                <p className="font-bold text-gray-900">₹{base.toLocaleString("en-IN")}</p>
              </div>
            </section>

            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
              <FiInfo aria-hidden="true" className="mt-0.5 shrink-0 text-lg" />
              <p className="leading-5">Please review your show and seats carefully. Cancellations and refunds are not available after payment.</p>
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6">
            <section className="bms-surface p-5 sm:p-6">
              <h2 className="text-lg font-bold text-gray-900">Payment summary</h2>
              <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between gap-4 text-gray-500"><span>Tickets</span><span className="font-medium text-gray-800">₹{base.toLocaleString("en-IN")}</span></div>
                <div className="flex justify-between gap-4 border-b border-gray-100 pb-4 text-gray-500"><span>Taxes &amp; fees (5%)</span><span className="font-medium text-gray-800">₹{tax.toLocaleString("en-IN")}</span></div>
                <div className="flex justify-between gap-4 pt-1 text-base font-extrabold text-gray-900"><span>Total</span><span>₹{total.toLocaleString("en-IN")}</span></div>
              </div>
            </section>

            <section className="bms-surface p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900"><FiUser aria-hidden="true" /> Your details</h2>
              {auth && user?.activateUser ? (
                <div className="mt-3 space-y-1 text-sm text-gray-600">
                  <p className="font-semibold text-gray-800">{user?.name}</p>
                  {user?.email && <p className="break-all">{user.email}</p>}
                  {user?.phone && <p>+91 {user.phone}</p>}
                  <p>{location}</p>
                </div>
              ) : (
                <p className="mt-2 text-sm leading-5 text-gray-500">You’ll be asked to sign in before payment. Your selected seats will be kept for this booking.</p>
              )}
            </section>

            <div className="flex items-center gap-2 px-1 text-xs leading-5 text-gray-500">
              <FiShield aria-hidden="true" className="shrink-0 text-emerald-600" />
              Payment is securely processed through Razorpay.
            </div>

            <button
              type="button"
              onClick={handleBookSeat}
              disabled={!validPrice || createOrderMutation.isPending || bookTicketMutation.isPending || paymentProcessing}
              className="bms-button-primary min-h-[58px] w-full justify-between rounded-2xl px-5 text-left"
            >
              <span className="font-bold">
                {validPrice ? `₹${total.toLocaleString("en-IN")}` : "Seats unavailable"}
                {validPrice && <span className="ml-1 text-[10px] font-semibold uppercase tracking-wide text-white/75">Total</span>}
              </span>
              <span className="text-sm">
                {!auth || !user?.activateUser
                  ? "Log in to continue"
                  : retryBookingRequest
                    ? "Retry booking confirmation"
                    : retryPaymentResponse
                      ? "Retry payment verification"
                      : createOrderMutation.isPending || bookTicketMutation.isPending || paymentProcessing
                        ? "Processing..."
                        : "Proceed to pay"}
              </span>
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default Checkout;
