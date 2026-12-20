
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import authApi from "../services/authApi.js";

const AuthContext = createContext(null);

const TOKEN_KEY = "constructsafe_access_token";
const USER_KEY = "constructsafe_user";

function readStorage(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function readStoredUser(storage) {
  try {
    const stored = readStorage(storage, USER_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

function readSession() {
  const persistentToken = readStorage(localStorage, TOKEN_KEY);

  if (persistentToken) {
    return {
      token: persistentToken,
      user: readStoredUser(localStorage),
    };
  }

  const temporaryToken = readStorage(sessionStorage, TOKEN_KEY);

  if (temporaryToken) {
    return {
      token: temporaryToken,
      user: readStoredUser(sessionStorage),
    };
  }

  return { token: null, user: null };
}

function clearSession() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      storage.removeItem(TOKEN_KEY);
      storage.removeItem(USER_KEY);
    } catch {
      // Continue clearing the other storage.
    }
  }
}

function saveSession(data, rememberMe = true) {
  if (!data?.access_token || !data?.user) {
    throw new Error("Invalid authentication response from the server.");
  }

  const destination = rememberMe ? localStorage : sessionStorage;

  clearSession();

  try {
    destination.setItem(TOKEN_KEY, data.access_token);
    destination.setItem(USER_KEY, JSON.stringify(data.user));
  } catch {
    clearSession();
    throw new Error("Unable to save your session in this browser.");
  }
}

export function AuthProvider({ children }) {
  const [initialSession] = useState(readSession);
  const [token, setToken] = useState(initialSession.token);
  const [user, setUser] = useState(initialSession.user);
  const [loading, setLoading] = useState(Boolean(initialSession.token));

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const response = await authApi.getCurrentUser(token);

        if (cancelled) return;

        const currentUser = response?.user ?? response;

        setUser(currentUser);

        const storage = readStorage(localStorage, TOKEN_KEY)
          ? localStorage
          : sessionStorage;

        try {
          storage.setItem(USER_KEY, JSON.stringify(currentUser));
        } catch {
          // Keep the validated user in React state.
        }
      } catch {
        if (cancelled) return;

        clearSession();
        setToken(null);
        setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // Normal email/password sign-in
  const signIn = useCallback(
    async ({ email, password, rememberMe = false }) => {
      if (!email?.trim() || !password) {
        throw new Error("Email and password are required.");
      }

      const data = await authApi.signIn({
        email: email.trim(),
        password,
      });

      saveSession(data, rememberMe);
      setUser(data.user);
      setToken(data.access_token);

      return data.user;
    },
    []
  );

  // Google sign-in
  const signInWithGoogle = useCallback(
    async ({
      credential,
      company_name,
      employee_role,
      rememberMe = false,
    }) => {
      if (!credential) {
        throw new Error("Google did not return an authentication credential.");
      }

      const data = await authApi.signInWithGoogle({
        credential,
        company_name,
        employee_role,
      });

      saveSession(data, rememberMe);
      setUser(data.user);
      setToken(data.access_token);

      return data.user;
    },
    []
  );

  // Normal registration
  const signUp = useCallback(
    async ({
      name,
      email,
      password,
      company_name,
      employee_role,
    }) => {
      if (!name?.trim() || !email?.trim() || !password) {
        throw new Error("Name, email, and password are required.");
      }

      const data = await authApi.signUp({
        name: name.trim(),
        email: email.trim(),
        password,
        company_name: company_name?.trim(),
        employee_role: employee_role?.trim(),
      });

      return data?.user ?? null;
    },
    []
  );

  const updateUser = useCallback((updates) => {
    setUser((currentUser) => {
      if (!currentUser) return null;

      const nextUser = { ...currentUser, ...updates };

      for (const storage of [localStorage, sessionStorage]) {
        try {
          if (storage.getItem(TOKEN_KEY)) {
            storage.setItem(USER_KEY, JSON.stringify(nextUser));
          }
        } catch {
          // Preserve the update in memory.
        }
      }

      return nextUser;
    });
  }, []);

  const signOut = useCallback(async () => {
    const currentToken = token;

    clearSession();
    setToken(null);
    setUser(null);

    try {
      await authApi.signOut(currentToken);
    } catch {
      // Local signout still works if the API is unavailable.
    }
  }, [token]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      signIn,
      signInWithGoogle,
      signUp,
      updateUser,
      signOut,
    }),
    [
      user,
      token,
      loading,
      signIn,
      signInWithGoogle,
      signUp,
      updateUser,
      signOut,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }

  return context;
}
