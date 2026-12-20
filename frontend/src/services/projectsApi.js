import { apiRequest, API_BASE_URL } from "./aiApi.js";

const PROJECTS_ENDPOINT = `${API_BASE_URL}/api/projects/`;
export function getProjects() {
  return apiRequest(PROJECTS_ENDPOINT);
}
export function createProject(project) {
  return apiRequest(PROJECTS_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(project),
  });
}
export function updateProject(id, updates) {
  return apiRequest(
    `${PROJECTS_ENDPOINT}${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    }
  );
}
export function deleteProject(id) {
  return apiRequest(
    `${PROJECTS_ENDPOINT}${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}
