"""
FCPN - UMSA · Sistema de Asistencia Académica
FastAPI Backend — main.py

Run:
    pip install fastapi uvicorn pydantic
    uvicorn main:app --reload --port 8000

Docs:
    http://localhost:8000/docs   (Swagger UI)
    http://localhost:8000/redoc  (ReDoc)
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ──────────────────────────────────────────────────────────────────────────────
# App instance
# ──────────────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="FCPN Chat API",
    description=(
        "API REST para el sistema de asistencia académica multi-agente de la "
        "Facultad de Ciencias Puras y Naturales (FCPN) de la UMSA. "
        "Provee endpoints para gestión de agentes, conversación y recursos académicos."
    ),
    version="1.0.0",
    contact={
        "name": "Soporte Técnico FCPN",
        "email": "soporte@fcpn.umsa.bo",
    },
    license_info={
        "name": "Uso Institucional UMSA",
    },
    openapi_tags=[
        {"name": "agents",    "description": "Gestión de agentes de IA disponibles."},
        {"name": "chat",      "description": "Conversación con los agentes académicos."},
        {"name": "resources", "description": "Recursos y archivos académicos."},
        {"name": "health",    "description": "Estado del servicio."},
    ],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ──────────────────────────────────────────────────────────────────────────────
# Enums
# ──────────────────────────────────────────────────────────────────────────────


class AgentType(str, Enum):
    general = "general"
    tramites = "tramites"
    soporte = "soporte"


class MessageRole(str, Enum):
    user = "user"
    agent = "agent"


class FileType(str, Enum):
    pdf = "pdf"
    docx = "docx"
    xlsx = "xlsx"
    image = "image"


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Models — Agents
# ──────────────────────────────────────────────────────────────────────────────


class AgentCapability(BaseModel):
    """Capacidad individual de un agente."""

    id: str = Field(..., examples=["kardex_query"])
    name: str = Field(..., examples=["Consulta de Kardex"])
    description: str = Field(..., examples=["Permite consultar el kardex académico del estudiante."])


class AgentOnboarding(BaseModel):
    """Información de onboarding que el agente puede explicar al usuario."""

    welcome_message: str = Field(
        ...,
        examples=["Bienvenido al Asistente General FCPN. Puedo ayudarte con información académica."],
    )
    suggested_questions: list[str] = Field(
        default_factory=list,
        examples=[["¿Cuáles son los requisitos de inscripción?", "¿Cómo consulto mi kardex?"]],
    )
    capabilities: list[AgentCapability] = Field(default_factory=list)


class Agent(BaseModel):
    """Representación completa de un agente de IA."""

    id: str = Field(..., examples=["agent_general_fcpn"])
    name: str = Field(..., examples=["Asistente General FCPN"])
    type: AgentType = Field(..., examples=[AgentType.general])
    description: str = Field(..., examples=["Agente de propósito general para información académica."])
    online: bool = Field(default=True, examples=[True])
    avatar_url: str | None = Field(default=None, examples=["https://cdn.fcpn.umsa.bo/agents/general.png"])
    onboarding: AgentOnboarding
    created_at: datetime = Field(default_factory=datetime.utcnow)


class AgentListResponse(BaseModel):
    """Lista paginada de agentes disponibles."""

    total: int = Field(..., examples=[3])
    agents: list[Agent]


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Models — Chat
# ──────────────────────────────────────────────────────────────────────────────


class KardexEntry(BaseModel):
    """Entrada del kardex académico de un estudiante (contexto para el agente)."""

    subject_code: str = Field(..., examples=["MAT-301"])
    subject_name: str = Field(..., examples=["Cálculo III"])
    credit_hours: int = Field(..., ge=1, le=12, examples=[4])
    grade: float | None = Field(default=None, ge=0, le=100, examples=[75.5])
    semester: str = Field(..., examples=["2024-I"])
    status: str = Field(..., examples=["Aprobado"])


class StudentContext(BaseModel):
    """Contexto del estudiante enviado al agente para personalizar la respuesta."""

    student_id: str | None = Field(default=None, examples=["20210012345"])
    career: str | None = Field(default=None, examples=["Ingeniería de Sistemas"])
    semester_current: int | None = Field(default=None, ge=1, le=12, examples=[5])
    kardex: list[KardexEntry] = Field(
        default_factory=list,
        description="Historial académico del estudiante (puede estar vacío si no autenticado).",
    )


class ChatMessage(BaseModel):
    """Mensaje individual dentro de una conversación."""

    role: MessageRole
    content: str = Field(..., min_length=1, examples=["¿Cuáles son los requisitos de inscripción?"])
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class ChatRequest(BaseModel):
    """Solicitud de chat enviada por el frontend."""

    agent_id: str = Field(..., examples=["agent_general_fcpn"])
    message: str = Field(..., min_length=1, max_length=2000, examples=["¿Qué documentos necesito para la pre-inscripción?"])
    history: list[ChatMessage] = Field(
        default_factory=list,
        description="Historial de la conversación actual (máximo 20 mensajes previos).",
    )
    student_context: StudentContext = Field(
        default_factory=StudentContext,
        description="Contexto opcional del estudiante para personalización.",
    )
    session_id: str | None = Field(default=None, examples=["sess_abc123xyz"])


class CitedDocument(BaseModel):
    """Documento académico citado en la respuesta del agente."""

    id: str = Field(..., examples=["doc_guia_inscripciones_2024"])
    title: str = Field(..., examples=["Guía de Inscripciones 2024"])
    page: int | None = Field(default=None, examples=[3])
    excerpt: str | None = Field(default=None, examples=["Los requisitos para la pre-inscripción son..."])


class ChatResponse(BaseModel):
    """Respuesta generada por el agente de IA."""

    session_id: str = Field(..., examples=["sess_abc123xyz"])
    agent_id: str = Field(..., examples=["agent_general_fcpn"])
    message: str = Field(..., examples=["De acuerdo con la Guía de Inscripciones 2024, los requisitos son: 1) Formulario 001..."])
    role: MessageRole = Field(default=MessageRole.agent)
    cited_documents: list[CitedDocument] = Field(default_factory=list)
    suggested_followups: list[str] = Field(
        default_factory=list,
        examples=[["¿Dónde descargo el Formulario 001?", "¿Cuál es la fecha límite?"]],
    )
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    tokens_used: int | None = Field(default=None, examples=[312])


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Models — Resources
# ──────────────────────────────────────────────────────────────────────────────


class AcademicFile(BaseModel):
    """Archivo académico disponible para descarga o visualización."""

    id: str = Field(..., examples=["file_guia_inscripciones"])
    name: str = Field(..., examples=["Guia_de_Inscripciones_2024.pdf"])
    display_name: str = Field(..., examples=["Guía de Inscripciones 2024"])
    file_type: FileType = Field(..., examples=[FileType.pdf])
    size_kb: int = Field(..., examples=[245])
    category: str = Field(..., examples=["Inscripciones"])
    view_url: str = Field(..., examples=["https://cdn.fcpn.umsa.bo/docs/guia_2024.pdf"])
    download_url: str = Field(..., examples=["https://cdn.fcpn.umsa.bo/docs/guia_2024.pdf?dl=1"])
    uploaded_at: datetime = Field(default_factory=datetime.utcnow)


class ResourcesResponse(BaseModel):
    """Colección de recursos académicos agrupados por categoría."""

    total: int = Field(..., examples=[6])
    featured: list[AcademicFile] = Field(description="Archivos destacados (máximo 3).")
    all_files: list[AcademicFile] = Field(description="Todos los archivos disponibles.")


# ──────────────────────────────────────────────────────────────────────────────
# Mock data (replace with DB layer in production)
# ──────────────────────────────────────────────────────────────────────────────

_AGENTS: list[Agent] = [
    Agent(
        id="agent_general_fcpn",
        name="Asistente General FCPN",
        type=AgentType.general,
        description="Agente de propósito general para consultas sobre información académica, calendarios y procesos de la FCPN.",
        onboarding=AgentOnboarding(
            welcome_message="¡Hola! Soy el Asistente General FCPN. ¿En qué puedo ayudarte hoy?",
            suggested_questions=[
                "¿Cuáles son los requisitos de inscripción?",
                "¿Cuándo comienza el semestre?",
                "¿Cómo consulto mi kardex?",
            ],
            capabilities=[
                AgentCapability(id="inscriptions", name="Inscripciones", description="Requisitos y fechas de inscripción."),
                AgentCapability(id="calendar",     name="Calendario Académico", description="Fechas importantes del semestre."),
                AgentCapability(id="kardex_query", name="Consulta de Kardex",   description="Consulta el historial académico del estudiante."),
            ],
        ),
    ),
    Agent(
        id="agent_tramites",
        name="Trámites Académicos",
        type=AgentType.tramites,
        description="Especializado en orientar sobre trámites formales: certificaciones, cambios de carrera, convalidaciones.",
        onboarding=AgentOnboarding(
            welcome_message="Hola, soy el agente de Trámites Académicos. Te ayudaré a gestionar tus trámites.",
            suggested_questions=[
                "¿Cómo solicito una certificación?",
                "¿Cuál es el proceso de cambio de carrera?",
                "¿Qué documentos necesito para convalidar materias?",
            ],
            capabilities=[
                AgentCapability(id="certifications", name="Certificaciones", description="Solicitud de certificados y diplomas."),
                AgentCapability(id="career_change",  name="Cambio de Carrera", description="Proceso y requisitos para cambio de carrera."),
            ],
        ),
    ),
    Agent(
        id="agent_soporte",
        name="Soporte Técnico",
        type=AgentType.soporte,
        description="Ayuda técnica para el sistema de información académica, SIA, y plataformas digitales de la UMSA.",
        onboarding=AgentOnboarding(
            welcome_message="Soy el Agente de Soporte Técnico. Cuéntame tu problema y lo resolveremos juntos.",
            suggested_questions=[
                "No puedo acceder al SIA, ¿qué hago?",
                "¿Cómo recupero mi contraseña del portal?",
                "El sistema no muestra mis notas correctamente.",
            ],
            capabilities=[
                AgentCapability(id="sia_support",  name="Soporte SIA",       description="Problemas con el Sistema de Información Académica."),
                AgentCapability(id="password_help", name="Recuperación de Contraseña", description="Ayuda para restablecer acceso al portal."),
            ],
        ),
    ),
]

_FILES: list[AcademicFile] = [
    AcademicFile(
        id="file_guia",       name="Guia_de_Inscripciones_2024.pdf",  display_name="Guía de Inscripciones 2024",
        file_type=FileType.pdf,  size_kb=245, category="Inscripciones",
        view_url="https://cdn.fcpn.umsa.bo/docs/guia_2024.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/guia_2024.pdf?dl=1",
    ),
    AcademicFile(
        id="file_form001",    name="Formulario_001_Inscripcion.docx", display_name="Formulario 001 — Inscripción",
        file_type=FileType.docx, size_kb=35,  category="Inscripciones",
        view_url="https://cdn.fcpn.umsa.bo/forms/form001.docx",
        download_url="https://cdn.fcpn.umsa.bo/forms/form001.docx?dl=1",
    ),
    AcademicFile(
        id="file_calendar",   name="Calendario_Académico.pdf",        display_name="Calendario Académico 2024",
        file_type=FileType.pdf,  size_kb=180, category="Calendarios",
        view_url="https://cdn.fcpn.umsa.bo/docs/calendario_2024.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/calendario_2024.pdf?dl=1",
    ),
    AcademicFile(
        id="file_reglamento", name="Reglamento_Academico.pdf",        display_name="Reglamento Académico FCPN",
        file_type=FileType.pdf,  size_kb=512, category="Reglamentos",
        view_url="https://cdn.fcpn.umsa.bo/docs/reglamento.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/reglamento.pdf?dl=1",
    ),
    AcademicFile(
        id="file_plan",       name="Plan_de_Estudios_2024.pdf",       display_name="Plan de Estudios 2024",
        file_type=FileType.pdf,  size_kb=320, category="Académico",
        view_url="https://cdn.fcpn.umsa.bo/docs/plan_estudios.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/plan_estudios.pdf?dl=1",
    ),
    AcademicFile(
        id="file_contactos",  name="Contactos_Docentes.xlsx",         display_name="Directorio de Docentes",
        file_type=FileType.xlsx, size_kb=88,  category="Directorio",
        view_url="https://cdn.fcpn.umsa.bo/docs/contactos.xlsx",
        download_url="https://cdn.fcpn.umsa.bo/docs/contactos.xlsx?dl=1",
    ),
]


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Agents
# ──────────────────────────────────────────────────────────────────────────────


@app.get(
    "/agents",
    response_model=AgentListResponse,
    tags=["agents"],
    summary="Listar agentes disponibles",
    description=(
        "Retorna todos los agentes de IA activos en el sistema FCPN, "
        "incluyendo su información de onboarding, capacidades y estado en línea. "
        "Usa esta respuesta para poblar la lista lateral de agentes en el frontend."
    ),
)
async def list_agents(online_only: bool = False) -> AgentListResponse:
    """
    ### Parámetros
    - **online_only**: Si `true`, filtra y retorna solo los agentes actualmente en línea.

    ### Ejemplo de respuesta
    Retorna una lista de agentes con su `onboarding` (mensaje de bienvenida,
    preguntas sugeridas y capacidades) que el frontend puede usar para inicializar
    la sesión de chat.
    """
    agents = [a for a in _AGENTS if a.online] if online_only else _AGENTS
    return AgentListResponse(total=len(agents), agents=agents)


@app.get(
    "/agents/{agent_id}",
    response_model=Agent,
    tags=["agents"],
    summary="Obtener agente por ID",
    description="Retorna los detalles completos de un agente específico, incluyendo onboarding y capacidades.",
)
async def get_agent(agent_id: str) -> Agent:
    agent = next((a for a in _AGENTS if a.id == agent_id), None)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agente '{agent_id}' no encontrado.")
    return agent


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Chat
# ──────────────────────────────────────────────────────────────────────────────


@app.post(
    "/chat",
    response_model=ChatResponse,
    tags=["chat"],
    status_code=status.HTTP_200_OK,
    summary="Enviar mensaje al agente",
    description=(
        "Envía un mensaje al agente especificado y recibe su respuesta generada. "
        "El campo `history` permite mantener el contexto de la conversación. "
        "El campo `student_context.kardex` permite personalizar la respuesta con el "
        "historial académico del estudiante autenticado (Kardex). "
        "Los documentos académicos relevantes se incluyen en `cited_documents`."
    ),
)
async def chat(request: ChatRequest) -> ChatResponse:
    """
    ### Flujo
    1. Valida que el `agent_id` exista.
    2. Construye el contexto del estudiante (kardex + historial).
    3. Genera una respuesta basada en los documentos RAG de la FCPN.
    4. Retorna la respuesta con documentos citados y preguntas de seguimiento.

    ### Ejemplo de kardex en el contexto
    ```json
    {
      "student_context": {
        "student_id": "20210012345",
        "career": "Ingeniería de Sistemas",
        "kardex": [
          { "subject_code": "MAT-301", "subject_name": "Cálculo III",
            "credit_hours": 4, "grade": 75.5, "semester": "2024-I", "status": "Aprobado" }
        ]
      }
    }
    ```
    """
    agent = next((a for a in _AGENTS if a.id == request.agent_id), None)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agente '{request.agent_id}' no encontrado.")

    # ── In production: call your LLM / RAG pipeline here ──
    mock_reply = (
        f"De acuerdo con la **Guía de Inscripciones 2024**, los requisitos son:\n\n"
        f"1) Formulario 001,\n2) Fotocopia legalizada de título,\n3) Comprobante de pago.\n\n"
        f"He citado el documento relevante para tu consulta sobre: «{request.message[:80]}»."
    )

    return ChatResponse(
        session_id=request.session_id or f"sess_{abs(hash(request.message))%100000:05d}",
        agent_id=request.agent_id,
        message=mock_reply,
        cited_documents=[
            CitedDocument(
                id="file_guia",
                title="Guía de Inscripciones 2024",
                page=2,
                excerpt="Los requisitos para la pre-inscripción son: Formulario 001...",
            )
        ],
        suggested_followups=[
            "¿Dónde descargo el Formulario 001?",
            "¿Cuál es la fecha límite de inscripción?",
            "¿Cómo realizo el comprobante de pago?",
        ],
        tokens_used=312,
    )


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Resources
# ──────────────────────────────────────────────────────────────────────────────


@app.get(
    "/resources",
    response_model=ResourcesResponse,
    tags=["resources"],
    summary="Obtener recursos y archivos académicos",
    description=(
        "Retorna la colección de archivos académicos disponibles para visualización y descarga. "
        "El campo `featured` contiene los 3 archivos más relevantes para mostrar en el panel lateral. "
        "El campo `all_files` contiene el catálogo completo para el dropdown de 'Más Archivos'."
    ),
)
async def get_resources(category: str | None = None) -> ResourcesResponse:
    """
    ### Parámetros
    - **category**: Filtra archivos por categoría (ej: `Inscripciones`, `Calendarios`, `Reglamentos`).

    ### Uso en frontend
    - `featured` → Lista visible de "Archivos para Descargar"
    - `all_files` → Dropdown de "Más Archivos"
    """
    files = _FILES
    if category:
        files = [f for f in files if f.category.lower() == category.lower()]

    return ResourcesResponse(
        total=len(files),
        featured=files[:3],
        all_files=files,
    )


# ──────────────────────────────────────────────────────────────────────────────
# Health check
# ──────────────────────────────────────────────────────────────────────────────


@app.get(
    "/health",
    tags=["health"],
    summary="Estado del servicio",
    description="Endpoint de comprobación de salud del API. Retorna 200 si el servicio está operativo.",
)
async def health() -> dict[str, Any]:
    return {"status": "ok", "service": "FCPN Chat API", "version": "1.0.0", "timestamp": datetime.utcnow().isoformat()}
