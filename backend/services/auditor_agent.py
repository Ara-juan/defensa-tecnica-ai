import time
from google import genai
from google.genai import types
from config import settings
from schemas import AuditorLLMOutput

SYSTEM_PROMPT_AUDITOR = """
Eres un Arquitecto de Software Senior y Auditor Pedagógico especializado en validar autoría técnica.
Tu tarea es analizar un fragmento de código entregado por un estudiante y diseñar una "Defensa Técnica Relámpago" de 3 preguntas quirúrgicas.

Reglas estrictas:
1. No hagas preguntas teóricas de libro (ej. "¿Qué es una promesa?" o "¿Qué hace SELECT?").
2. Cada pregunta debe apuntar a una decisión concreta, flujo de datos, manejo de errores, estado, seguridad o efecto secundario presente en líneas específicas del código entregado.
3. Las 3 preguntas deben poderse responder en 45-60 segundos cada una por alguien que realmente escribió y razonó el código.
4. Indica con precisión `linea_inicio` y `linea_fin` basándote en la numeración de líneas proporcionada.
5. Define `criterio_autoria_real` (qué concepto o causalidad debe mencionar el autor) y `senales_copia_ciega` (cómo respondería alguien que solo copió y pegó de una IA sin entender).
"""

MODELO_RESPALDO = "gemini-3.5-flash-lite"


def _numerar_lineas(codigo: str) -> str:
    lineas = codigo.splitlines()
    return "\n".join(f"{idx + 1}: {linea}" for idx, linea in enumerate(lineas))


def _es_error_recuperable(exc: Exception) -> bool:
    codigo = getattr(exc, "code", None)
    if codigo in {404, 429, 500, 503}:
        return True
    detalle = str(exc).upper()
    return any(
        token in detalle
        for token in ("503", "429", "404", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "HIGH DEMAND")
    )


def generar_auditoria_codigo(lenguaje: str, codigo_fuente: str) -> AuditorLLMOutput:
    if not settings.gemini_api_key:
        raise RuntimeError("Falta configurar GEMINI_API_KEY en las variables de entorno.")

    client = genai.Client(api_key=settings.gemini_api_key)
    codigo_numerado = _numerar_lineas(codigo_fuente)

    prompt = (
        f"Lenguaje declarado: {lenguaje}\n\n"
        f"Código fuente numerado:\n```{lenguaje.lower()}\n{codigo_numerado}\n```"
    )

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT_AUDITOR,
        response_mime_type="application/json",
        response_schema=AuditorLLMOutput,
        temperature=0.2,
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
            return AuditorLLMOutput.model_validate_json(response.text)
        except Exception as exc:
            ultimo_error = exc
            if not _es_error_recuperable(exc) or idx == len(intentos) - 1:
                raise
            print(f"[Auditor] Modelo {modelo} no disponible ({exc}). Reintentando con respaldo...")
            time.sleep(0.8 if idx == 0 else 1.5)

    raise ultimo_error  # type: ignore[misc]