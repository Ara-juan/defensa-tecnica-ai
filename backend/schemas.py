from typing import Literal
from pydantic import BaseModel, Field


# --- Modelos internos de salida estructurada para los Agentes IA ---

class PreguntaConRubrica(BaseModel):
    id: int = Field(description="Identificador secuencial: 1, 2 o 3")
    foco_tecnico: str = Field(description="Concepto evaluado (ej. Manejo de concurrencia, Validación SQL, Ciclo de vida)")
    linea_inicio: int = Field(description="Línea inicial del bloque de código relacionado")
    linea_fin: int = Field(description="Línea final del bloque de código relacionado")
    pregunta: str = Field(description="Pregunta directa y específica sobre una decisión de este código")
    criterio_autoria_real: str = Field(description="Qué debe explicar alguien que realmente escribió este código")
    senales_copia_ciega: str = Field(description="Respuestas genéricas o superficiales que delatan falta de comprensión")


class AuditorLLMOutput(BaseModel):
    resumen_arquitectura: str = Field(description="Síntesis técnica breve de qué hace el código enviado")
    nivel_complejidad: Literal["Básico", "Intermedio", "Avanzado"]
    preguntas: list[PreguntaConRubrica] = Field(min_length=3, max_length=3)


class EvaluacionPreguntaItem(BaseModel):
    pregunta_id: int
    puntaje: int = Field(ge=0, le=100, description="Puntaje de 0 a 100 según dominio demostrado")
    coherencia_con_codigo: Literal["Alta", "Parcial", "Nula"]
    evidencia_textual: str = Field(description="Cita o contraste exacto entre lo que respondió y lo que hace el código")


class CompetenciaItem(BaseModel):
    competencia: str
    puntaje: int = Field(ge=0, le=100)
    observacion: str


class EvaluadorLLMOutput(BaseModel):
    indice_autoria: int = Field(ge=0, le=100, description="Porcentaje global de autoría técnica verificada")
    veredicto_sugerido: Literal["APROBAR_EVIDENCIA", "CAPSULA_REFUERZO", "SUSTENTACION_ORAL"]
    resumen_ejecutivo: str = Field(description="Explicación clara para el instructor sobre el nivel de dominio real")
    desglose_competencias: list[CompetenciaItem]
    analisis_por_pregunta: list[EvaluacionPreguntaItem]
    alertas_integridad: list[str] = Field(description="Hallazgos combinando respuestas vacías, genéricas o telemetría")


# --- Modelos de Petición / Respuesta de la API REST ---

class IniciarDefensaRequest(BaseModel):
    estudiante_nombre: str = Field(min_length=2, max_length=120)
    contacto_estudiante: str = Field(default="", max_length=150)
    lenguaje: str = Field(min_length=1, max_length=40)
    codigo_fuente: str = Field(min_length=20, max_length=15000)


class PreguntaPublica(BaseModel):
    id: int
    foco_tecnico: str
    linea_inicio: int
    linea_fin: int
    pregunta: str


class IniciarDefensaResponse(BaseModel):
    sesion_id: str
    estudiante_nombre: str
    contacto_estudiante: str
    lenguaje: str
    estado: str
    resumen_arquitectura: str
    nivel_complejidad: str
    preguntas: list[PreguntaPublica]


class RespuestaEstudianteItem(BaseModel):
    pregunta_id: int
    respuesta: str = Field(max_length=2000)


class TelemetriaData(BaseModel):
    cambios_pestana: int = Field(default=0, ge=0)
    pegados_detectados: int = Field(default=0, ge=0)
    tiempos_segundos: list[int] = Field(default_factory=list)


class EvaluarDefensaRequest(BaseModel):
    respuestas: list[RespuestaEstudianteItem] = Field(min_length=1, max_length=3)
    telemetria: TelemetriaData = Field(default_factory=TelemetriaData)


class EvaluarDefensaResponse(BaseModel):
    sesion_id: str
    estudiante_nombre: str
    estado: str
    mensaje: str


class SesionPublicaResponse(BaseModel):
    sesion_id: str
    estudiante_nombre: str
    lenguaje: str
    estado: str
    codigo_fuente: str | None = None
    resumen_arquitectura: str | None = None
    nivel_complejidad: str | None = None
    preguntas: list[PreguntaPublica] = Field(default_factory=list)
    diagnostico_ia: EvaluadorLLMOutput | None = None
    telemetria: TelemetriaData | None = None
    decision_instructor: str = "PENDIENTE"
    observacion_instructor: str = ""


class DecisionInstructorRequest(BaseModel):
    decision_instructor: Literal["APROBADO", "REFUERZO_ASIGNADO", "SUSTENTACION_REQUERIDA"]
    observacion_instructor: str = Field(default="", max_length=1000)