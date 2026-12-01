import { createContext, useState, useEffect, useCallback } from "react";
import API from "../services/api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth state on mount
  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (token) {
      API.get("/auth/me")
        .then((res) => {
          setUser(res.data);
        })
        .catch(() => {
          localStorage.removeItem("token");
          sessionStorage.removeItem("token");
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener("auth:session_expired", handleSessionExpired);
    return () => {
      window.removeEventListener("auth:session_expired", handleSessionExpired);
    };
  }, []);

  // Standard Email & Password Login
  const login = async (email, password, rememberMe = false) => {
    try {
      // First attempt fast JSON login
      const res = await API.post("/auth/login-json", {
        email: email.trim().lower ? email.trim().toLowerCase() : email.trim(),
        password,
        remember_me: rememberMe,
      });

      const { access_token, user: userData } = res.data;
      if (rememberMe) {
        localStorage.setItem("token", access_token);
      } else {
        localStorage.setItem("token", access_token);
        sessionStorage.setItem("token", access_token);
      }

      if (userData) {
        setUser(userData);
      } else {
        const meRes = await API.get("/auth/me");
        setUser(meRes.data);
      }
      return res.data;
    } catch (err) {
      // If 404 or specific fallback, attempt standard OAuth form login
      if (err.response?.status === 404) {
        const formData = new URLSearchParams();
        formData.append("username", email);
        formData.append("password", password);
        const formRes = await API.post("/auth/login", formData, {
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });
        const { access_token } = formRes.data;
        localStorage.setItem("token", access_token);
        const meRes = await API.get("/auth/me");
        setUser(meRes.data);
        return formRes.data;
      }
      throw err;
    }
  };

  // Google OAuth 2.0 / SSO Login
  const loginWithGoogle = async (credential) => {
    const res = await API.post("/auth/google", {
      credential,
    });
    const { access_token, user: userData } = res.data;
    localStorage.setItem("token", access_token);
    if (userData) {
      setUser(userData);
    } else {
      const meRes = await API.get("/auth/me");
      setUser(meRes.data);
    }
    return res.data;
  };

  // Enterprise Registration (strictly requires username, email, password, role; redirects to login)
  const register = async (email, password, companyName, username, role = "viewer") => {
    const res = await API.post("/auth/register", {
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
      name: companyName ? companyName.trim() : username.trim(),
      role,
    });

    // Only store token if backend explicitly issued one
    if (res.data?.access_token) {
      localStorage.setItem("token", res.data.access_token);
      if (res.data.user) {
        setUser(res.data.user);
      }
    }
    return res.data;
  };

  // Refresh current user profile & role
  const refreshUser = useCallback(async () => {
    try {
      const meRes = await API.get("/auth/me");
      setUser(meRes.data);
      return meRes.data;
    } catch (_) {
      return null;
    }
  }, []);

  // Sign out
  const logout = useCallback(() => {
    API.post("/auth/logout").catch(() => {});
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("risk_")) localStorage.removeItem(k);
      });
      Object.keys(sessionStorage).forEach((k) => {
        if (k.startsWith("phish_")) sessionStorage.removeItem(k);
      });
    } catch (_) {}
    setUser(null);
  }, []);

  // Update Profile
  const updateProfile = async (profileData) => {
    const res = await API.put("/auth/update", profileData);
    setUser(res.data);
    return res.data;
  };

  const userRole = (user?.role || "viewer").toLowerCase();
  const isAdmin = userRole === "admin";
  const isLearner = userRole === "learner";

  return (
    <AuthContext.Provider
      value={{
        user,
        userRole,
        isAdmin,
        isLearner,
        login,
        loginWithGoogle,
        register,
        logout,
        loading,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
