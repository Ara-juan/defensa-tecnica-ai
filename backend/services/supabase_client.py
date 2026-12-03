from datetime import datetime, timezone
from uuid import UUID, uuid4
from supabase import Client, create_client
from config import settings

_supabase_client: Client | None = None
_MEMORIA_FALLBACK: dict[str, dict] = {}


def _es_uuid_valido(valor: str) -> bool:
    try:
        UUID(str(valor).strip())
        return True
    except ValueError:
        return False


def get_supabase() -> Client | None:
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client

    if settings.supabase_url and settings.supabase_key:
        _supabase_client = create_client(settings.supabase_url, settings.supabase_key)
    return _supabase_client


def crear_sesion_defensa(payload: dict) -> dict:
    datos = {
        "estado": "ASIGNADA",
        "contacto_estudiante": "",
        "decision_instructor": "PENDIENTE",
        "observacion_instructor": "",
        **payload,
    }
    db = get_supabase()
    if db is not None:
        res = db.table("evaluaciones_defensa").insert(datos).execute()
        return res.data[0]

    sesion_id = str(uuid4())
    registro = {
        "id": sesion_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        **datos,
    }
    _MEMORIA_FALLBACK[sesion_id] = registro
    return registro


def obtener_sesion_defensa(sesion_id: str) -> dict | None:
    if not _es_uuid_valido(sesion_id):
        return None

    db = get_supabase()
    if db is not None:
        res = db.table("evaluaciones_defensa").select("*").eq("id", sesion_id.strip()).execute()
        return res.data[0] if res.data else None

    return _MEMORIA_FALLBACK.get(sesion_id.strip())


def actualizar_sesion_defensa(sesion_id: str, cambios: dict) -> dict | None:
    if not _es_uuid_valido(sesion_id):
        return None

    db = get_supabase()
    if db is not None:
        res = (
            db.table("evaluaciones_defensa")
            .update(cambios)
            .eq("id", sesion_id.strip())
            .execute()
        )
        return res.data[0] if res.data else None

    if sesion_id not in _MEMORIA_FALLBACK:
        return None
    _MEMORIA_FALLBACK[sesion_id].update(cambios)
    return _MEMORIA_FALLBACK[sesion_id]


def eliminar_sesion_defensa(sesion_id: str) -> bool:
    if not _es_uuid_valido(sesion_id):
        return False

    id_limpio = sesion_id.strip()
    db = get_supabase()
    if db is not None:
        res = db.table("evaluaciones_defensa").delete().eq("id", id_limpio).execute()
        return bool(res.data)

    return _MEMORIA_FALLBACK.pop(id_limpio, None) is not None


def listar_ultimas_sesiones(limite: int = 30) -> list[dict]:
    db = get_supabase()
    if db is not None:
        res = (
            db.table("evaluaciones_defensa")
            .select(
                "id, created_at, estudiante_nombre, contacto_estudiante, lenguaje, "
                "estado, diagnostico_ia, decision_instructor, observacion_instructor"
            )
            .order("created_at", desc=True)
            .limit(limite)
            .execute()
        )
        return res.data or []

    sesiones = list(_MEMORIA_FALLBACK.values())
    sesiones.sort(key=lambda x: x["created_at"], reverse=True)
    return sesiones[:limite]