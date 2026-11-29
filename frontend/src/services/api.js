const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`;
    try {
      const data = await response.json();
      if (data?.detail) detail = data.detail;
    } catch {
      // Mantener mensaje por defecto
    }
    throw new Error(detail);
  }

  return response.json();
}

export function iniciarDefensa(payload) {
  return request("/api/defensa/iniciar", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function evaluarDefensa(sesionId, payload) {
  return request(`/api/defensa/${sesionId}/evaluar`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function registrarDecisionInstructor(sesionId, payload) {
  return request(`/api/defensa/${sesionId}/decision`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}