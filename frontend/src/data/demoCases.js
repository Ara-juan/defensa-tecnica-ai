export const DEMO_CASES = {
  autoriaReal: {
    id: "autoriaReal",
    etiqueta: "Caso A: Autoría Real (FastAPI + SQL)",
    estudiante_nombre: "Camila Restrepo",
    lenguaje: "Python",
    codigo_fuente: `from fastapi import APIRouter, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from models import Usuario
from schemas import UsuarioCreate

router = APIRouter(prefix="/usuarios", tags=["Usuarios"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

@router.post("/", status_code=status.HTTP_201_CREATED)
def registrar_usuario(payload: UsuarioCreate, db: Session):
    correo_normalizado = payload.correo.strip().lower()
    hash_seguro = pwd_context.hash(payload.password)

    nuevo_usuario = Usuario(
        nombre=payload.nombre.strip(),
        correo=correo_normalizado,
        password_hash=hash_seguro,
    )

    try:
        db.add(nuevo_usuario)
        db.commit()
        db.refresh(nuevo_usuario)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El correo electrónico ya se encuentra registrado.",
        )

    return {"id": nuevo_usuario.id, "correo": nuevo_usuario.correo}`,
    respuestas_demo: [
      "Normalizo el correo con strip().lower() antes de guardar para evitar duplicados lógicos como 'Ana@mail.com' y 'ana@mail.com' que burlarían la restricción única de la base de datos.",
      "Capturo IntegrityError y ejecuto db.rollback() inmediatamente porque si falla el commit por correo duplicado, la sesión de SQLAlchemy queda en estado inválido y bloquearía consultas posteriores.",
      "Devuelvo solo id y correo en lugar del objeto nuevo_usuario completo para no exponer el campo password_hash ni metadatos internos en la respuesta HTTP 201."
    ],
  },

  copiaCiega: {
    id: "copiaCiega",
    etiqueta: "Caso B: Copia Ciega de IA (React Hooks)",
    estudiante_nombre: "Mateo Gómez",
    lenguaje: "JavaScript",
    codigo_fuente: `import { useEffect, useState } from "react";

export function BuscadorProyectos({ query }) {
  const [resultados, setResultados] = useState([]);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setResultados([]);
      return;
    }

    const controller = new AbortController();
    setCargando(true);

    fetch(\`/api/proyectos?q=\${encodeURIComponent(query)}\`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        setResultados(data.items || []);
        setCargando(false);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [query]);

  return <div>{cargando ? "Buscando..." : resultados.length}</div>;
}`,
    respuestas_demo: [
      "Puse el useEffect porque así es como React carga los datos de la API cuando el componente aparece en pantalla.",
      "El AbortController viene en la librería de fetch para que el código sea más moderno y no salgan errores rojos en la consola.",
      "El return al final sirve para devolver el resultado de la función y limpiar la memoria del navegador."
    ],
  },
};