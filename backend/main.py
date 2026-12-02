import hmac
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from schemas import (
    DecisionInstructorRequest,
    EvaluarDefensaRequest,
    EvaluarDefensaResponse,
    IniciarDefensaRequest,
    IniciarDefensaResponse,
    PreguntaConRubrica,
    PreguntaPublica,
)
from services.auditor_agent import generar_auditoria_codigo
from services.evaluator_agent import evaluar_respuestas_defensa
from services.supabase_client import (
    actualizar_sesion_defensa,
    crear_sesion_defensa,
    get_supabase,
    listar_ultimas_sesiones,
    obtener_sesion_defensa,
)

app = FastAPI(
    title="Defensa Técnica Relámpago API",
    description="Auditoría de autoría de código y sustentación adaptativa con agentes de IA.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _validar_credencial_instructor(x_instructor_key: str | None) -> None:
    clave_esperada = settings.instructor_access_key.strip()
    if not clave_esperada:
        raise HTTPException(
            status_code=500,
            detail="Clave de administrador no configurada en el servidor.",
        )
    if not x_instructor_key or not hmac.compare_digest(x_instructor_key.strip(), clave_esperada):
        raise HTTPException(
            status_code=401,
            detail="Acceso denegado: clave de instructor inválida.",
        )


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "gemini_configurado": bool(settings.gemini_api_key),
        "persistencia": "supabase" if get_supabase() is not None else "memoria_local",
    }


@app.post("/api/instructor/verificar")
def verificar_instructor(x_instructor_key: str | None = Header(default=None)):
    _validar_credencial_instructor(x_instructor_key)
    return {"autorizado": True}


@app.post("/api/defensa/iniciar", response_model=IniciarDefensaResponse)
def iniciar_defensa(data: IniciarDefensaRequest):
    try:
        auditoria = generar_auditoria_codigo(
            lenguaje=data.lenguaje,
            codigo_fuente=data.codigo_fuente,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error en Agente Auditor: {exc}") from exc

    registro = crear_sesion_defensa({
        "estudiante_nombre": data.estudiante_nombre,
        "lenguaje": data.lenguaje,
        "codigo_fuente": data.codigo_fuente,
        "preguntas_generadas": [p.model_dump() for p in auditoria.preguntas],
    })

    preguntas_publicas = [
        PreguntaPublica(
            id=p.id,
            foco_tecnico=p.foco_tecnico,
            linea_inicio=p.linea_inicio,
            linea_fin=p.linea_fin,
            pregunta=p.pregunta,
        )
        for p in auditoria.preguntas
    ]

    return IniciarDefensaResponse(
        sesion_id=str(registro["id"]),
        estudiante_nombre=data.estudiante_nombre,
        lenguaje=data.lenguaje,
        resumen_arquitectura=auditoria.resumen_arquitectura,
        nivel_complejidad=auditoria.nivel_complejidad,
        preguntas=preguntas_publicas,
    )


@app.post("/api/defensa/{sesion_id}/evaluar", response_model=EvaluarDefensaResponse)
def evaluar_defensa(sesion_id: str, data: EvaluarDefensaRequest):
    sesion = obtener_sesion_defensa(sesion_id)
    if not sesion:
        raise HTTPException(status_code=404, detail="Sesión de defensa no encontrada.")

    preguntas_rubrica = [
        PreguntaConRubrica.model_validate(item)
        for item in sesion["preguntas_generadas"]
    ]

    try:
        diagnostico = evaluar_respuestas_defensa(
            lenguaje=sesion["lenguaje"],
            codigo_fuente=sesion["codigo_fuente"],
            preguntas_rubrica=preguntas_rubrica,
            respuestas=data.respuestas,
            telemetria=data.telemetria,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error en Agente Evaluador: {exc}") from exc

    sesion_actualizada = actualizar_sesion_defensa(
        sesion_id,
        {
            "respuestas_estudiante": [r.model_dump() for r in data.respuestas],
            "telemetria": data.telemetria.model_dump(),
            "diagnostico_ia": diagnostico.model_dump(),
        },
    )

    return EvaluarDefensaResponse(
        sesion_id=sesion_id,
        estudiante_nombre=sesion["estudiante_nombre"],
        diagnostico_ia=diagnostico,
        telemetria=data.telemetria,
        decision_instructor=sesion_actualizada.get("decision_instructor", "PENDIENTE"),
    )


@app.patch("/api/defensa/{sesion_id}/decision")
def registrar_decision_instructor(
    sesion_id: str,
    data: DecisionInstructorRequest,
    x_instructor_key: str | None = Header(default=None),
):
    _validar_credencial_instructor(x_instructor_key)

    sesion = actualizar_sesion_defensa(
        sesion_id,
        {
            "decision_instructor": data.decision_instructor,
            "observacion_instructor": data.observacion_instructor,
        },
    )
    if not sesion:
        raise HTTPException(status_code=404, detail="Sesión de defensa no encontrada.")

    return {
        "sesion_id": sesion_id,
        "decision_instructor": sesion["decision_instructor"],
        "observacion_instructor": sesion["observacion_instructor"],
    }


@app.get("/api/defensa/historial")
def historial_evaluaciones():
    return {"items": listar_ultimas_sesiones(limite=15)}