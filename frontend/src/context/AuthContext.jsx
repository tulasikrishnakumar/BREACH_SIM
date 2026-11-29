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

  // Enterprise Registration
  const register = async (email, password, companyName) => {
    const res = await API.post("/auth/register", {
      email: email.trim().toLowerCase(),
      password,
      name: companyName ? companyName.trim() : email.split("@")[0],
    });

    // If access token returned, immediately store and login
    if (res.data?.access_token) {
      localStorage.setItem("token", res.data.access_token);
      if (res.data.user) {
        setUser(res.data.user);
      }
    }
    return res.data;
  };

  // Sign out
  const logout = useCallback(() => {
    API.post("/auth/logout").catch(() => {});
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    setUser(null);
  }, []);

  // Update Profile
  const updateProfile = async (profileData) => {
    const res = await API.put("/auth/update", profileData);
    setUser(res.data);
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        loginWithGoogle,
        register,
        logout,
        loading,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
