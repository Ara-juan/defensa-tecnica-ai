import hmac
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from schemas import (
    DecisionInstructorRequest,
    EvaluadorLLMOutput,
    EvaluarDefensaRequest,
    EvaluarDefensaResponse,
    IniciarDefensaRequest,
    IniciarDefensaResponse,
    PreguntaConRubrica,
    PreguntaPublica,
    SesionPublicaResponse,
    TelemetriaData,
)
from services.auditor_agent import generar_auditoria_codigo
from services.evaluator_agent import evaluar_respuestas_defensa
from services.supabase_client import (
    actualizar_sesion_defensa,
    crear_sesion_defensa,
    eliminar_sesion_defensa,
    get_supabase,
    listar_ultimas_sesiones,
    obtener_sesion_defensa,
)

app = FastAPI(
    title="Defensa Técnica Relámpago API",
    description="Auditoría de autoría de código y sustentación adaptativa con agentes de IA.",
    version="2.0.0",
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


@app.get("/api/instructor/sesiones")
def listar_sesiones_instructor(x_instructor_key: str | None = Header(default=None)):
    _validar_credencial_instructor(x_instructor_key)
    return {"items": listar_ultimas_sesiones(limite=30)}


@app.get("/api/instructor/sesiones/{sesion_id}")
def detalle_sesion_instructor(
    sesion_id: str,
    x_instructor_key: str | None = Header(default=None),
):
    _validar_credencial_instructor(x_instructor_key)
    sesion = obtener_sesion_defensa(sesion_id)
    if not sesion:
        raise HTTPException(status_code=404, detail="Sesión de defensa no encontrada.")
    return sesion


@app.delete("/api/instructor/sesiones/{sesion_id}")
def borrar_sesion_instructor(
    sesion_id: str,
    x_instructor_key: str | None = Header(default=None),
):
    _validar_credencial_instructor(x_instructor_key)
    eliminado = eliminar_sesion_defensa(sesion_id)
    if not eliminado:
        raise HTTPException(status_code=404, detail="Sesión de defensa no encontrada.")
    return {"eliminado": True, "sesion_id": sesion_id}


@app.post("/api/defensa/iniciar", response_model=IniciarDefensaResponse)
def iniciar_defensa(
    data: IniciarDefensaRequest,
    x_instructor_key: str | None = Header(default=None),
):
    _validar_credencial_instructor(x_instructor_key)

    try:
        auditoria = generar_auditoria_codigo(
            lenguaje=data.lenguaje,
            codigo_fuente=data.codigo_fuente,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error en Agente Auditor: {exc}") from exc

    registro = crear_sesion_defensa({
        "estudiante_nombre": data.estudiante_nombre.strip(),
        "contacto_estudiante": data.contacto_estudiante.strip(),
        "lenguaje": data.lenguaje,
        "codigo_fuente": data.codigo_fuente,
        "resumen_arquitectura": auditoria.resumen_arquitectura,
        "nivel_complejidad": auditoria.nivel_complejidad,
        "preguntas_generadas": [p.model_dump() for p in auditoria.preguntas],
        "estado": "ASIGNADA",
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
        estudiante_nombre=registro["estudiante_nombre"],
        contacto_estudiante=registro.get("contacto_estudiante", ""),
        lenguaje=registro["lenguaje"],
        estado="ASIGNADA",
        resumen_arquitectura=auditoria.resumen_arquitectura,
        nivel_complejidad=auditoria.nivel_complejidad,
        preguntas=preguntas_publicas,
    )


@app.get("/api/defensa/{sesion_id}", response_model=SesionPublicaResponse)
def consultar_sesion_estudiante(sesion_id: str):
    sesion = obtener_sesion_defensa(sesion_id)
    if not sesion:
        raise HTTPException(status_code=404, detail="No existe una evaluación con ese identificador.")

    estado = sesion.get("estado") or (
        "CALIFICADA"
        if sesion.get("decision_instructor") not in (None, "", "PENDIENTE")
        else "EN_REVISION"
        if sesion.get("diagnostico_ia")
        else "ASIGNADA"
    )

    if estado == "ASIGNADA":
        preguntas_publicas = [
            PreguntaPublica(
                id=p["id"],
                foco_tecnico=p["foco_tecnico"],
                linea_inicio=p["linea_inicio"],
                linea_fin=p["linea_fin"],
                pregunta=p["pregunta"],
            )
            for p in (sesion.get("preguntas_generadas") or [])
        ]
        return SesionPublicaResponse(
            sesion_id=str(sesion["id"]),
            estudiante_nombre=sesion["estudiante_nombre"],
            lenguaje=sesion["lenguaje"],
            estado="ASIGNADA",
            codigo_fuente=sesion["codigo_fuente"],
            resumen_arquitectura=sesion.get("resumen_arquitectura", ""),
            nivel_complejidad=sesion.get("nivel_complejidad", "Intermedio"),
            preguntas=preguntas_publicas,
        )

    if estado == "EN_REVISION":
        return SesionPublicaResponse(
            sesion_id=str(sesion["id"]),
            estudiante_nombre=sesion["estudiante_nombre"],
            lenguaje=sesion["lenguaje"],
            estado="EN_REVISION",
            decision_instructor=sesion.get("decision_instructor", "PENDIENTE"),
        )

    diag = (
        EvaluadorLLMOutput.model_validate(sesion["diagnostico_ia"])
        if sesion.get("diagnostico_ia")
        else None
    )
    tel = (
        TelemetriaData.model_validate(sesion["telemetria"])
        if sesion.get("telemetria")
        else TelemetriaData()
    )

    return SesionPublicaResponse(
        sesion_id=str(sesion["id"]),
        estudiante_nombre=sesion["estudiante_nombre"],
        lenguaje=sesion["lenguaje"],
        estado="CALIFICADA",
        diagnostico_ia=diag,
        telemetria=tel,
        decision_instructor=sesion.get("decision_instructor", "PENDIENTE"),
        observacion_instructor=sesion.get("observacion_instructor", ""),
    )


@app.post("/api/defensa/{sesion_id}/evaluar", response_model=EvaluarDefensaResponse)
def evaluar_defensa(sesion_id: str, data: EvaluarDefensaRequest):
    sesion = obtener_sesion_defensa(sesion_id)
    if not sesion:
        raise HTTPException(status_code=404, detail="Sesión de defensa no encontrada.")

    if sesion.get("estado") in ("EN_REVISION", "CALIFICADA"):
        raise HTTPException(
            status_code=409,
            detail="Esta sustentación ya fue enviada anteriormente y se encuentra registrada.",
        )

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

    actualizar_sesion_defensa(
        sesion_id,
        {
            "respuestas_estudiante": [r.model_dump() for r in data.respuestas],
            "telemetria": data.telemetria.model_dump(),
            "diagnostico_ia": diagnostico.model_dump(),
            "estado": "EN_REVISION",
        },
    )

    return EvaluarDefensaResponse(
        sesion_id=sesion_id,
        estudiante_nombre=sesion["estudiante_nombre"],
        estado="EN_REVISION",
        mensaje="Sustentación enviada correctamente. El instructor revisará tu diagnóstico y liberará el dictamen oficial.",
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
            "estado": "CALIFICADA",
        },
    )
    if not sesion:
        raise HTTPException(status_code=404, detail="Sesión de defensa no encontrada.")

    return {
        "sesion_id": sesion_id,
        "estado": "CALIFICADA",
        "decision_instructor": sesion["decision_instructor"],
        "observacion_instructor": sesion["observacion_instructor"],
    }