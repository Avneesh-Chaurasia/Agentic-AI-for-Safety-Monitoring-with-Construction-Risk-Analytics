const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const TOKEN_KEY = "constructsafe_access_token";

export { API_BASE_URL };

export const API_ENDPOINTS = {
  inspections: `${API_BASE_URL}/api/inspections/`,
  uploadInspection: `${API_BASE_URL}/api/inspections/upload`,

  inspectionDetails: (id) =>
    `${API_BASE_URL}/api/inspections/${encodeURIComponent(id)}`,

  inspectionImage: (id, imageType = "original") =>
    `${API_BASE_URL}/api/inspections/${encodeURIComponent(id)}/image/${encodeURIComponent(imageType)}`,
};

export function getAccessToken() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) return token;
  } catch {
    // localStorage may be unavailable.
  }

  try {
    return sessionStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setAccessToken(token) {
  if (!token) return;

  clearAccessToken();

  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      throw new Error("Unable to store the authentication token.");
    }
  }
}

export function clearAccessToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // localStorage may be unavailable.
  }

  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // sessionStorage may be unavailable.
  }
}

export async function apiRequest(endpoint, options = {}) {
  const {
    responseType,
    ...fetchOptions
  } = options;

  const headers = new Headers(fetchOptions.headers || {});
  const token = getAccessToken();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const isFormData =
    typeof FormData !== "undefined" &&
    fetchOptions.body instanceof FormData;

  if (
    fetchOptions.body != null &&
    !isFormData &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response;

  try {
    response = await fetch(endpoint, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new Error(
      "Cannot connect to ConstructSafe AI. Check that the FastAPI backend is running."
    );
  }

  if (responseType === "blob" && response.ok) {
    return response.blob();
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";

  let data = null;

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const detail = data?.detail;

    throw new Error(
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : data?.message ||
            `Request failed with status ${response.status}.`
    );
  }

  return data;
}

// --------------------------------------------------
// INSPECTION HISTORY
// --------------------------------------------------

export function getInspectionHistory() {
  return apiRequest(API_ENDPOINTS.inspections);
}

export function getInspectionDetails(id) {
  return apiRequest(API_ENDPOINTS.inspectionDetails(id));
}

// --------------------------------------------------
// INSPECTION IMAGE UPLOAD
// --------------------------------------------------

export function uploadInspection(input, metadata = {}) {
  const values =
    typeof File !== "undefined" && input instanceof File
      ? { ...metadata, file: input }
      : input || {};

  // Accept individual files, files arrays, or the images
  // array used by NewAgentInspection.jsx.
  const files = values.files?.length
    ? Array.from(values.files)
    : values.images?.length
      ? values.images.map((image) => image.file || image)
      : values.file
        ? [values.file]
        : [];

  if (!files.length) {
    throw new Error("At least one inspection image is required.");
  }

  if (files.length > 10) {
    throw new Error("You can upload a maximum of 10 images.");
  }

  const formData = new FormData();

  files.forEach((file) => {
    if (!(file instanceof File)) {
      throw new Error("Invalid image file selected.");
    }

    formData.append("files", file);
  });

  if (values.inspectionName) {
    formData.append("inspection_name", values.inspectionName);
  }

  if (values.projectId !== undefined && values.projectId !== null) {
    formData.append("project_id", String(values.projectId));
  }

  if (values.location) {
    formData.append("location", values.location);
  }

  if (values.notes) {
    formData.append("notes", values.notes);
  }

  const executionMode = values.executionMode || "all";

  formData.append("execution_mode", executionMode);
  formData.append(
    "selected_agents",
    JSON.stringify(values.selectedAgents || [])
  );

  return apiRequest(API_ENDPOINTS.uploadInspection, {
    method: "POST",
    body: formData,
  });
}

// --------------------------------------------------
// AUTHENTICATED INSPECTION IMAGES
// --------------------------------------------------

export function getInspectionImage(id, imageType = "original") {
  return apiRequest(
    API_ENDPOINTS.inspectionImage(id, imageType),
    {
      method: "GET",
      responseType: "blob",
    }
  );
}

export function getImageUrl(imagePath) {
  if (!imagePath) return "";

  if (/^https?:\/\//i.test(imagePath)) {
    return imagePath;
  }

  return `${API_BASE_URL}/${imagePath.replace(/^\/+/, "")}`;
}

// --------------------------------------------------
// DELETE INSPECTION HISTORY
// --------------------------------------------------
export function deleteInspection(inspectionId) {
  return apiRequest(
    API_ENDPOINTS.inspectionDetails(inspectionId),
    {
      method: "DELETE",
    }
  );
}
