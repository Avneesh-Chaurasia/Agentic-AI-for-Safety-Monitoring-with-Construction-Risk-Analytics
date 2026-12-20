import { API_BASE_URL, apiRequest } from "./aiApi";

const AGENT_STUDIO_ENDPOINT = `${API_BASE_URL}/api/agent-studio`;
export async function executeAgentInspection(values = {}) {
  const files = Array.from(values.files || []);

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

  formData.append(
    "execution_name",
    values.executionName || values.inspectionName || "Safety Inspection"
  );

  if (values.projectId !== undefined && values.projectId !== null) {
    formData.append("project_id", String(values.projectId));
  }

  if (values.location) {
    formData.append("location", values.location);
  }

  if (values.notes) {
    formData.append("notes", values.notes);
  }

  formData.append(
    "execution_mode",
    values.executionMode || "all"
  );

  formData.append(
    "selected_agents",
    JSON.stringify(values.selectedAgents || [])
  );

  return apiRequest(`${AGENT_STUDIO_ENDPOINT}/execute`, {
    method: "POST",
    body: formData,
  });
}

// Fetch previously saved execution history.
export function getAgentExecutionHistory() {
  return apiRequest(`${AGENT_STUDIO_ENDPOINT}/executions`);
}

export function getAgentExecutionDetails(executionId) {
  return apiRequest(
    `${AGENT_STUDIO_ENDPOINT}/executions/${encodeURIComponent(executionId)}`
  );
}

// Fetch a saved execution report.
export function getAgentExecutionReport(executionId) {
  return apiRequest(
    `${AGENT_STUDIO_ENDPOINT}/executions/${encodeURIComponent(executionId)}/report`
  );
}

// Delete an execution.
export function deleteAgentExecution(executionId) {
  return apiRequest(
    `${AGENT_STUDIO_ENDPOINT}/executions/${encodeURIComponent(executionId)}`,
    { method: "DELETE" }
  );
}
