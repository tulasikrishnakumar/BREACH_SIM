/**
 * Centralized API & WebSocket configuration for BreachSimu Frontend
 */

/**
 * Resolves the backend HTTP API Base URL.
 * Priorities:
 * 1. import.meta.env.VITE_API_BASE_URL (e.g. "https://breach-simu-api.onrender.com")
 * 2. Fallback to current window location in development/local mode
 */
const sanitizeUrl = (url) => {
  if (!url) return url;
  // Automatically sanitize any legacy or misspelled 'breach-simu.onrender.com' to the live Render URL 'breach-sim.onrender.com'
  return url
    .replace("breach-simu.onrender.com", "breach-sim.onrender.com")
    .replace("breach-simu-api.onrender.com", "breach-sim.onrender.com")
    .trim()
    .replace(/\/+$/, "");
};

export const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl && envUrl.trim() !== "") {
    return sanitizeUrl(envUrl);
  }
  if (typeof window !== "undefined") {
    // If running on Vercel, fallback directly to live Render backend
    if (window.location.host.includes("vercel.app")) {
      return "https://breach-sim.onrender.com";
    }
    if ((window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port === "5173") {
      return "http://127.0.0.1:8000";
    }
    return `${window.location.protocol}//${window.location.host}`;
  }
  return "https://breach-sim.onrender.com";
};

export const getWsBaseUrl = () => {
  const envWsUrl = import.meta.env.VITE_WS_BASE_URL;
  if (envWsUrl && envWsUrl.trim() !== "") {
    return sanitizeUrl(envWsUrl);
  }

  const envApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (envApiUrl && envApiUrl.trim() !== "") {
    const cleanUrl = sanitizeUrl(envApiUrl);
    const wsProtocol = cleanUrl.startsWith("https") ? "wss:" : "ws:";
    const host = cleanUrl.replace(/^https?:\/\//, "");
    return `${wsProtocol}//${host}/ws`;
  }

  if (typeof window !== "undefined") {
    if (window.location.host.includes("vercel.app")) {
      return "wss://breach-sim.onrender.com/ws";
    }
    // If developing locally on Vite port 5173, connect directly to backend on 8000
    if ((window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port === "5173") {
      return "ws://127.0.0.1:8000/ws";
    }
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${wsProtocol}//${window.location.host}/ws`;
  }

  return "wss://breach-sim.onrender.com/ws";
};
