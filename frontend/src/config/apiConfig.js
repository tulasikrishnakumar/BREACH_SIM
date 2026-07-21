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
  // Fix legacy / misspelled Render backend URL
  return url.replace("breach-simu-api.onrender.com", "breach-simu.onrender.com").trim().replace(/\/+$/, "");
};

export const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (envUrl && envUrl.trim() !== "") {
    return sanitizeUrl(envUrl);
  }
  if (typeof window !== "undefined") {
    // If running on Vercel, fallback directly to Render backend
    if (window.location.host.includes("vercel.app")) {
      return "https://breach-simu.onrender.com";
    }
    return `${window.location.protocol}//${window.location.host}`;
  }
  return "https://breach-simu.onrender.com";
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
      return "wss://breach-simu.onrender.com/ws";
    }
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${wsProtocol}//${window.location.host}/ws`;
  }

  return "wss://breach-simu.onrender.com/ws";
};
