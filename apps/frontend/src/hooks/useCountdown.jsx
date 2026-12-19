import React, { useEffect, useState } from 'react'

export const useCountdown = ({ initialTimeInSeconds }) => {

    const [timeInSeconds, setTimeInSeconds] = useState(initialTimeInSeconds);
    const [endTime, setEndTime] = useState(() => Date.now() + initialTimeInSeconds * 1000);

    useEffect(() => {
        const updateTime = () => {
            setTimeInSeconds(Math.max(0, Math.ceil((endTime - Date.now()) / 1000)));
        };
        updateTime();
        const interValId = setInterval(() => {
            updateTime();
        }, 1000);

        return () => clearInterval(interValId);
    }, [endTime])

    const reset = () => {
        setEndTime(Date.now() + initialTimeInSeconds * 1000);
    };

    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = timeInSeconds % 60;

    const displayMinutes = minutes < 10 ? `0${minutes}` : minutes;
    const displaySeconds = seconds < 10 ? `0${seconds}` : seconds;

    return {
        displayTime: `${displayMinutes}:${displaySeconds}`,
        isExpired: timeInSeconds <= 0,
        reset,
    }

}