import axios from "axios";
import { getApiBaseUrl } from "../config/apiConfig";

const API = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 30000,
});

// 🟢 Enterprise Request Interceptor: Attach Bearer token to all outgoing requests
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 🟢 Enterprise Response Interceptor: Handle expired tokens & unauthorized redirects
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const url = error.config?.url || "";
      // Only clear token if 401 occurs on authenticated API calls (not during login attempt)
      if (!url.includes("/auth/login") && !url.includes("/auth/register") && !url.includes("/auth/google")) {
        localStorage.removeItem("token");
        sessionStorage.removeItem("token");
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("auth:session_expired"));
        }
      }
    }
    return Promise.reject(error);
  }
);

export default API;
