import json
import time
from google import genai
from google.genai import types
from config import settings
from schemas import (
    EvaluadorLLMOutput,
    PreguntaConRubrica,
    RespuestaEstudianteItem,
    TelemetriaData,
)

SYSTEM_PROMPT_EVALUADOR = """
Eres un Evaluador Técnico Objetivo que contrasta las respuestas de un estudiante durante una sustentación cronometrada contra su código fuente y una rúbrica oculta.

Criterios de calificación:
1. Contrasta cada respuesta directamente con `criterio_autoria_real` y la lógica real del código.
2. Si la respuesta explica el "porqué" técnico o las consecuencias en ejecución, otorga puntaje alto (80-100).
3. Si la respuesta solo parafrasea el nombre de las variables o da definiciones genéricas sin conectar con el flujo real del código, califica bajo (0-45) y marca coherencia "Nula" o "Parcial".
4. Evalúa la telemetría con criterio humano: 1 cambio de pestaña accidental no invalida una buena explicación técnica, pero múltiples cambios de pestaña + pegado de texto + respuestas genéricas sí constituyen alerta de integridad.
5. Recomendación de acción:
  - `APROBAR_EVIDENCIA`: índice >= 75 y coherencia alta en al menos 2 preguntas.
  - `CAPSULA_REFUERZO`: índice entre 45 y 74 (entiende la base pero tiene vacíos puntuales).
  - `SUSTENTACION_ORAL`: índice < 45 o incoherencia crítica entre el código avanzado y respuestas superficiales.
"""

MODELO_RESPALDO = "gemini-3.5-flash-lite"


def _es_error_recuperable(exc: Exception) -> bool:
    codigo = getattr(exc, "code", None)
    if codigo in {404, 429, 500, 503}:
        return True
    detalle = str(exc).upper()
    return any(
        token in detalle
        for token in ("503", "429", "404", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "HIGH DEMAND")
    )


def evaluar_respuestas_defensa(
    lenguaje: str,
    codigo_fuente: str,
    preguntas_rubrica: list[PreguntaConRubrica],
    respuestas: list[RespuestaEstudianteItem],
    telemetria: TelemetriaData,
) -> EvaluadorLLMOutput:
    if not settings.gemini_api_key:
        raise RuntimeError("Falta configurar GEMINI_API_KEY en las variables de entorno.")

    client = genai.Client(api_key=settings.gemini_api_key)

    mapa_respuestas = {r.pregunta_id: r.respuesta for r in respuestas}
    expediente = []
    for p in preguntas_rubrica:
        expediente.append({
            "pregunta_id": p.id,
            "foco_tecnico": p.foco_tecnico,
            "lineas": f"{p.linea_inicio}-{p.linea_fin}",
            "pregunta_formulada": p.pregunta,
            "criterio_autoria_real": p.criterio_autoria_real,
            "senales_copia_ciega": p.senales_copia_ciega,
            "respuesta_estudiante": mapa_respuestas.get(p.id, "[Sin respuesta / Tiempo agotado]"),
        })

    prompt = (
        f"Lenguaje: {lenguaje}\n\n"
        f"Código entregado:\n```{lenguaje.lower()}\n{codigo_fuente}\n```\n\n"
        f"Expediente de preguntas, rúbrica y respuestas:\n"
        f"{json.dumps(expediente, ensure_ascii=False, indent=2)}\n\n"
        f"Telemetría de sesión:\n"
        f"{json.dumps(telemetria.model_dump(), ensure_ascii=False)}"
    )

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT_EVALUADOR,
        response_mime_type="application/json",
        response_schema=EvaluadorLLMOutput,
        temperature=0.1,
    )

    intentos = [settings.gemini_model]
    if MODELO_RESPALDO not in intentos:
        intentos.append(MODELO_RESPALDO)
    intentos.append(MODELO_RESPALDO)

    ultimo_error: Exception | None = None

    for idx, modelo in enumerate(intentos):
        try:
            response = client.models.generate_content(
                model=modelo,
                contents=prompt,
                config=config,
            )
            if response.parsed is not None:
                return response.parsed
            return EvaluadorLLMOutput.model_validate_json(response.text)
        except Exception as exc:
            ultimo_error = exc
            if not _es_error_recuperable(exc) or idx == len(intentos) - 1:
                raise
            print(f"[Evaluador] Modelo {modelo} no disponible ({exc}). Reintentando con respaldo...")
            time.sleep(0.8 if idx == 0 else 1.5)

    raise ultimo_error  # type: ignore[misc]