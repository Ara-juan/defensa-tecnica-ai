const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function request(path, options = {}) {
  const { headers: customHeaders, ...restOptions } = options;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...restOptions,
    headers: {
      "Content-Type": "application/json",
      ...(customHeaders || {}),
    },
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

export function verificarClaveInstructor(instructorKey) {
  return request("/api/instructor/verificar", {
    method: "POST",
    headers: {
      "X-Instructor-Key": instructorKey,
    },
  });
}

export function iniciarDefensa(payload, instructorKey) {
  return request("/api/defensa/iniciar", {
    method: "POST",
    headers: {
      "X-Instructor-Key": instructorKey,
    },
    body: JSON.stringify(payload),
  });
}

export function listarSesionesInstructor(instructorKey) {
  return request("/api/instructor/sesiones", {
    method: "GET",
    headers: {
      "X-Instructor-Key": instructorKey,
    },
  });
}

export function obtenerDetalleSesionInstructor(sesionId, instructorKey) {
  return request(`/api/instructor/sesiones/${sesionId}`, {
    method: "GET",
    headers: {
      "X-Instructor-Key": instructorKey,
    },
  });
}

export function eliminarSesionInstructor(sesionId, instructorKey) {
  return request(`/api/instructor/sesiones/${sesionId}`, {
    method: "DELETE",
    headers: {
      "X-Instructor-Key": instructorKey,
    },
  });
}

export function registrarDecisionInstructor(sesionId, payload, instructorKey) {
  return request(`/api/defensa/${sesionId}/decision`, {
    method: "PATCH",
    headers: {
      "X-Instructor-Key": instructorKey,
    },
    body: JSON.stringify(payload),
  });
}

export function obtenerSesionPublica(sesionId) {
  return request(`/api/defensa/${sesionId}`, {
    method: "GET",
  });
}

export function evaluarDefensa(sesionId, payload) {
  return request(`/api/defensa/${sesionId}/evaluar`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}