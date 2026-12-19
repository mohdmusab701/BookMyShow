import { io } from 'socket.io-client';

const socketUrl =
  import.meta.env.VITE_SOCKET_URL ||
  import.meta.env.VITE_BACKEND_URL?.replace(/\/api\/v1\/?$/, "");

if (!socketUrl) {
  throw new Error("Set VITE_SOCKET_URL or VITE_BACKEND_URL before starting the frontend");
}

export const socket = io(socketUrl, {
  withCredentials: true,
  autoConnect: false,
});