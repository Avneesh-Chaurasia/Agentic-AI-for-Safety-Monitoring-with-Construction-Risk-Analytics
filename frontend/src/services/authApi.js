
import {
  API_BASE_URL,
  apiRequest,
  getAccessToken,
  setAccessToken,
  clearAccessToken,
} from "./aiApi.js";

export const AUTH_ENDPOINTS = {
  signUp: `${API_BASE_URL}/api/auth/signup`,
  signIn: `${API_BASE_URL}/api/auth/signin`,
  me: `${API_BASE_URL}/api/auth/me`,
  signOut: `${API_BASE_URL}/api/auth/signout`,
  google: `${API_BASE_URL}/api/auth/google`,
};

// Normal email/password registration
export async function signUp({
  name,
  email,
  password,
  company_name,
  employee_role,
}) {
  return apiRequest(AUTH_ENDPOINTS.signUp, {
    method: "POST",
    body: JSON.stringify({
      name,
      email,
      password,
      company_name,
      employee_role,
    }),
  });
}

// Normal email/password sign-in
export async function signIn({ email, password }) {
  const data = await apiRequest(AUTH_ENDPOINTS.signIn, {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
    }),
  });

  if (!data?.access_token) {
    throw new Error(
      "Sign-in succeeded but the server did not return an access token."
    );
  }

  setAccessToken(data.access_token);

  return data;
}

// Google authentication
export async function signInWithGoogle({
  credential,
  company_name,
  employee_role,
}) {
  const data = await apiRequest(AUTH_ENDPOINTS.google, {
    method: "POST",
    body: JSON.stringify({
      credential,
      company_name,
      employee_role,
    }),
  });

  if (!data?.access_token || !data?.user) {
    throw new Error(
      "Google authentication did not return a valid session."
    );
  }

  setAccessToken(data.access_token);

  return data;
}

// Get currently authenticated user
export function getCurrentUser(token = getAccessToken()) {
  if (!token) {
    throw new Error("Please sign in to continue.");
  }

  return apiRequest(AUTH_ENDPOINTS.me, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

// Sign out
export async function signOut(token = getAccessToken()) {
  try {
    if (token) {
      await apiRequest(AUTH_ENDPOINTS.signOut, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
  } finally {
    clearAccessToken();
  }
}

const authApi = {
  signUp,
  signIn,
  signInWithGoogle,
  getCurrentUser,
  signOut,
  getAccessToken,
};

export default authApi;
