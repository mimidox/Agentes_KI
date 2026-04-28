"""
FCPN - UMSA · Sistema de Asistencia Académica
FastAPI Backend — main.py  (v3 — Azure OpenAI + Azure AI Search)

Flujo por petición:
  1. POST /chat llega con el mensaje del usuario
  2. Se buscan fragmentos relevantes en Azure AI Search (RAG)
  3. Los fragmentos se inyectan como contexto en el prompt de Azure OpenAI
  4. GPT-4o-mini genera la respuesta en español, citando documentos
  5. Se devuelve la respuesta + documentos citados + followups al frontend

Run:
    pip install -r requirements.txt
    cp .env.example .env          # y rellena las claves
    uvicorn main:app --reload --port 8000

Archivos estáticos:
    Coloca los PDFs/DOCX en la carpeta  ./static/
    Quedarán accesibles en  http://localhost:8000/static/<nombre_archivo>
"""

from __future__ import annotations

import asyncio
import logging
import os
from datetime import datetime
from enum import Enum
from pathlib import Path
from typing import Any

from azure.core.credentials import AzureKeyCredential
from azure.core.exceptions import HttpResponseError
from azure.search.documents import SearchClient
from azure.search.documents.models import QueryType, QueryAnswerType, QueryCaptionType
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from openai import AzureOpenAI
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings

load_dotenv()

# ─── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(levelname)s │ %(name)s │ %(message)s",
)
log = logging.getLogger("fcpn.api")


# ─── Settings ─────────────────────────────────────────────────────────────────
class Settings(BaseSettings):
    # Azure OpenAI
    azure_openai_endpoint:   str = ""
    azure_openai_key:        str = ""
    azure_openai_deployment: str = "gpt-4o-mini"
    azure_openai_api_version:str = "2024-08-01-preview"

    # Azure AI Search
    azure_search_endpoint:        str = ""
    azure_search_key:             str = ""
    azure_search_index:           str = "rag-1777354953412"
    azure_search_semantic_config: str = ""
    azure_search_top_k:           int = 5

    # General
    files_base_url: str = ""
    cors_origins:   str = "http://localhost:5173,http://localhost:3000"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
CORS_ORIGINS = [o.strip() for o in settings.cors_origins.split(",")]


# ─── Clientes Azure (singletons — se crean una vez al arrancar) ───────────────
# Inicializar aquí evita el bug de `proxies` que ocurre cuando httpx>=0.28
# crea el cliente dentro de un thread (asyncio.to_thread).

_OPENAI_CLIENT: AzureOpenAI | None = None
_SEARCH_CLIENT: SearchClient | None = None

def _init_clients() -> None:
    global _OPENAI_CLIENT, _SEARCH_CLIENT

    if settings.azure_openai_endpoint and settings.azure_openai_key:
        try:
            _OPENAI_CLIENT = AzureOpenAI(
                azure_endpoint=settings.azure_openai_endpoint,
                api_key=settings.azure_openai_key,
                api_version=settings.azure_openai_api_version,
            )
            log.info("Azure OpenAI cliente inicializado ✓ (deployment: %s)", settings.azure_openai_deployment)
        except Exception as e:
            log.error("No se pudo inicializar Azure OpenAI: %s", e)
    else:
        log.warning("Azure OpenAI no configurado — usando respuestas mock.")

    if settings.azure_search_endpoint and settings.azure_search_key:
        try:
            _SEARCH_CLIENT = SearchClient(
                endpoint=settings.azure_search_endpoint,
                index_name=settings.azure_search_index,
                credential=AzureKeyCredential(settings.azure_search_key),
            )
            log.info("Azure AI Search cliente inicializado ✓ (índice: %s)", settings.azure_search_index)
        except Exception as e:
            log.error("No se pudo inicializar Azure AI Search: %s", e)
    else:
        log.warning("Azure AI Search no configurado — sin recuperación de documentos.")

_init_clients()


# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="FCPN Chat API",
    description="API para el sistema de asistencia académica FCPN-UMSA con Azure OpenAI + Azure AI Search.",
    version="3.0.0",
    openapi_tags=[
        {"name": "agents",    "description": "Agentes de IA disponibles."},
        {"name": "chat",      "description": "Conversación con los agentes."},
        {"name": "resources", "description": "Archivos académicos."},
        {"name": "health",    "description": "Estado del servicio."},
    ],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Archivos estáticos ────────────────────────────────────────────────────────
# Crea la carpeta si no existe para que FastAPI no falle al arrancar
STATIC_DIR = Path(__file__).parent / "static"
STATIC_DIR.mkdir(exist_ok=True)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
log.info("Sirviendo archivos estáticos desde: %s", STATIC_DIR)


# ─── Enums y modelos ──────────────────────────────────────────────────────────
class AgentType(str, Enum):
    general  = "general"
    tramites = "tramites"
    soporte  = "soporte"

class MessageRole(str, Enum):
    user  = "user"
    agent = "agent"

class FileType(str, Enum):
    pdf   = "pdf"
    docx  = "docx"
    xlsx  = "xlsx"
    image = "image"

class AgentCapability(BaseModel):
    id: str
    name: str
    description: str

class AgentOnboarding(BaseModel):
    welcome_message: str
    suggested_questions: list[str] = []
    capabilities: list[AgentCapability] = []

class Agent(BaseModel):
    id: str
    name: str
    type: AgentType
    description: str
    online: bool = True
    onboarding: AgentOnboarding

class AgentListResponse(BaseModel):
    total: int
    agents: list[Agent]

class ChatMessage(BaseModel):
    role: MessageRole
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    agent_id:   str
    message:    str = Field(..., min_length=1, max_length=2000)
    history:    list[ChatMessage] = []
    session_id: str | None = None

class CitedDocument(BaseModel):
    id:      str
    title:   str
    page:    int | None = None
    excerpt: str | None = None

class ChatResponse(BaseModel):
    session_id:         str
    agent_id:           str
    message:            str
    role:               MessageRole = MessageRole.agent
    cited_documents:    list[CitedDocument] = []
    suggested_followups:list[str] = []
    timestamp:          datetime = Field(default_factory=datetime.utcnow)

class AcademicFile(BaseModel):
    id:           str
    name:         str
    display_name: str
    file_type:    FileType
    size_kb:      int
    category:     str
    view_url:     str
    download_url: str

class ResourcesResponse(BaseModel):
    total:     int
    featured:  list[AcademicFile]
    all_files: list[AcademicFile]


# ─── Datos estáticos ──────────────────────────────────────────────────────────
_AGENTS: list[Agent] = [
    Agent(
        id="agent_general_fcpn", name="Asistente General FCPN",
        type=AgentType.general,
        description="Información general sobre la FCPN: inscripciones, calendarios, requisitos.",
        onboarding=AgentOnboarding(
            welcome_message="¡Hola! Soy el Asistente General de la FCPN. Puedo ayudarte con información académica, inscripciones, fechas y más. ¿En qué puedo ayudarte hoy?",
            suggested_questions=[
                "¿Cuáles son los requisitos para la pre-inscripción?",
                "¿Cuándo comienza el semestre 2024-II?",
                "¿Cómo consulto mi kardex académico?",
            ],
            capabilities=[
                AgentCapability(id="inscriptions", name="Inscripciones",       description="Requisitos y fechas."),
                AgentCapability(id="calendar",     name="Calendario Académico", description="Fechas importantes del semestre."),
                AgentCapability(id="general",      name="Información General",  description="Cualquier consulta sobre la facultad."),
            ],
        ),
    ),
    Agent(
        id="agent_tramites", name="Trámites Académicos",
        type=AgentType.tramites,
        description="Certificaciones, cambios de carrera, convalidaciones y trámites formales.",
        onboarding=AgentOnboarding(
            welcome_message="Hola, soy el agente de Trámites Académicos. Te orientaré en certificaciones, cambios de carrera y cualquier gestión formal con la facultad.",
            suggested_questions=[
                "¿Cómo solicito una certificación de estudios?",
                "¿Cuál es el proceso para cambio de carrera?",
                "¿Qué documentos necesito para convalidar materias?",
            ],
            capabilities=[
                AgentCapability(id="certifications", name="Certificaciones",   description="Solicitud de certificados y diplomas."),
                AgentCapability(id="career_change",  name="Cambio de Carrera", description="Proceso y requisitos."),
            ],
        ),
    ),
    Agent(
        id="agent_soporte", name="Soporte Técnico",
        type=AgentType.soporte,
        description="Problemas con el SIA, portales digitales y plataformas académicas de la UMSA.",
        onboarding=AgentOnboarding(
            welcome_message="Soy el Agente de Soporte Técnico de la FCPN. Cuéntame tu problema con los sistemas digitales y lo resolveremos juntos.",
            suggested_questions=[
                "No puedo acceder al SIA, ¿qué hago?",
                "¿Cómo recupero mi contraseña del portal?",
                "El sistema no muestra mis notas correctamente.",
            ],
            capabilities=[
                AgentCapability(id="sia",      name="Soporte SIA",               description="Sistema de Información Académica."),
                AgentCapability(id="password", name="Recuperación de Contraseña", description="Restablecer acceso al portal."),
            ],
        ),
    ),
]

# Followups sugeridos por tipo de agente
_FOLLOWUPS: dict[AgentType, list[str]] = {
    AgentType.general:  [
        "¿Dónde descargo el Formulario 001?",
        "¿Cuál es la fecha límite de inscripción?",
        "¿Cómo realizo el comprobante de pago?",
    ],
    AgentType.tramites: [
        "¿Cuánto tarda el proceso?",
        "¿Puedo hacer el trámite de forma virtual?",
        "¿Qué oficina debo visitar?",
    ],
    AgentType.soporte:  [
        "¿Hay un número de soporte técnico al que pueda llamar?",
        "¿Cuánto tarda en resolverse el problema?",
        "¿Puedo usar el sistema desde el celular?",
    ],
}

# Prompts de sistema por tipo de agente
_SYSTEM_PROMPTS: dict[AgentType, str] = {
    AgentType.general: (
        "Eres el Asistente General de la Facultad de Ciencias Puras y Naturales (FCPN) "
        "de la Universidad Mayor de San Andrés (UMSA) en La Paz, Bolivia. "
        "Tu rol es ayudar a estudiantes de primer semestre de Informática con información académica clara y precisa. "
        "Responde SIEMPRE en español, de forma amable y organizada. "
        "Usa la información de los documentos proporcionados como contexto principal. "
        "Cuando la respuesta lo amerite, usa listas numeradas, viñetas o tablas en Markdown para mayor claridad. "
        "Si la información no está en los documentos, dilo claramente y sugiere contactar a la Facultad. "
        "No inventes información. Cita los documentos cuando los uses."
    ),
    AgentType.tramites: (
        "Eres el agente especializado en Trámites Académicos de la FCPN-UMSA. "
        "Tu rol es orientar a los estudiantes paso a paso en certificaciones, cambios de carrera, "
        "convalidaciones y cualquier trámite formal con la facultad. "
        "Responde SIEMPRE en español, de forma ordenada, preferiblemente con pasos numerados. "
        "Usa la información de los documentos como base. Si el trámite requiere presencia física, indícalo. "
        "No inventes plazos ni requisitos que no estén en los documentos."
    ),
    AgentType.soporte: (
        "Eres el agente de Soporte Técnico de la FCPN-UMSA. "
        "Tu rol es ayudar a estudiantes con problemas en el SIA (Sistema de Información Académica), "
        "recuperación de contraseñas y uso de plataformas digitales de la UMSA. "
        "Responde SIEMPRE en español, con instrucciones claras y paso a paso. "
        "Si el problema requiere intervención del equipo de TI, indícalo y proporciona el contacto si lo tienes. "
        "Sé paciente y claro, muchos usuarios son estudiantes de primer semestre."
    ),
}


def _file_urls(filename: str) -> tuple[str, str]:
    """Genera URLs de vista y descarga para un archivo."""
    base = settings.files_base_url.rstrip("/")
    if base:
        return f"{base}/{filename}", f"{base}/{filename}?dl=1"
    # Archivos locales servidos por FastAPI /static
    local = "http://localhost:8000/static"
    return f"{local}/{filename}", f"{local}/{filename}"


def _make_files() -> list[AcademicFile]:
    rows = [
        ("file_guia",       "Guia_de_Inscripciones_2024.pdf",  "Guía de Inscripciones 2024",   FileType.pdf,  245, "Inscripciones"),
        ("file_form001",    "Formulario_001_Inscripcion.docx", "Formulario 001 — Inscripción", FileType.docx,  35, "Inscripciones"),
        ("file_calendar",   "Calendario_Academico_2024.pdf",   "Calendario Académico 2024",     FileType.pdf,  180, "Calendarios"),
        ("file_reglamento", "Reglamento_Academico.pdf",        "Reglamento Académico FCPN",     FileType.pdf,  512, "Reglamentos"),
        ("file_plan",       "Plan_de_Estudios_2024.pdf",       "Plan de Estudios 2024",         FileType.pdf,  320, "Académico"),
        ("file_contactos",  "Contactos_Docentes.xlsx",         "Directorio de Docentes",        FileType.xlsx,  88, "Directorio"),
    ]
    files = []
    for fid, name, display, ftype, size, cat in rows:
        view_url, download_url = _file_urls(name)
        files.append(AcademicFile(
            id=fid, name=name, display_name=display,
            file_type=ftype, size_kb=size, category=cat,
            view_url=view_url, download_url=download_url,
        ))
    return files

_FILES = _make_files()


# ─── RAG: Azure AI Search ─────────────────────────────────────────────────────
def _retrieve_context(query: str) -> tuple[str, list[CitedDocument]]:
    """
    Busca fragmentos relevantes en Azure AI Search.
    Devuelve (contexto_para_el_prompt, lista_de_documentos_citados).

    Campos esperados en el índice:
        id (key), title, content, category, page_number (opcional)
    Si tus campos tienen otros nombres, ajusta el parámetro `select`.
    """
    if _SEARCH_CLIENT is None:
        return "", []


    try:
        use_semantic = bool(settings.azure_search_semantic_config)
        search_kwargs: dict[str, Any] = {
            "search_text": query,
            "top":         settings.azure_search_top_k,
            "select":      ["id", "title", "content", "category", "page_number"],
        }
        if use_semantic:
            search_kwargs.update(
                query_type=QueryType.SEMANTIC,
                semantic_configuration_name=settings.azure_search_semantic_config,
                query_answer=QueryAnswerType.EXTRACTIVE,
                query_answer_count=3,
                query_caption=QueryCaptionType.EXTRACTIVE,
            )

        results = _SEARCH_CLIENT.search(**search_kwargs)

        cited: list[CitedDocument] = []
        context_blocks: list[str] = []

        for r in results:
            content  = (r.get("content") or "").strip()
            title    = r.get("title") or r.get("id", "Documento")
            doc_id   = r.get("id", "")
            page     = r.get("page_number")

            if not content:
                continue

            cited.append(CitedDocument(
                id=doc_id, title=title,
                page=int(page) if page is not None else None,
                excerpt=(content[:300] + "…") if len(content) > 300 else content,
            ))
            context_blocks.append(
                f"[Fuente: {title}{f', pág. {page}' if page else ''}]\n{content}"
            )

        context = "\n\n---\n\n".join(context_blocks)
        return context, cited

    except HttpResponseError as e:
        log.error("Azure Search HTTP error: %s", e)
        return "", []
    except Exception as e:
        log.error("Azure Search error: %s", e)
        return "", []


# ─── LLM: Azure OpenAI ────────────────────────────────────────────────────────
def _call_openai(
    system_prompt: str,
    context: str,
    history: list[ChatMessage],
    user_message: str,
) -> str:
    """
    Llama a Azure OpenAI GPT-4o-mini con:
     - system_prompt  → instrucciones del agente
     - context        → fragmentos recuperados por Azure AI Search
     - history        → últimos turnos de la conversación
     - user_message   → pregunta actual del estudiante
    """
    if _OPENAI_CLIENT is None:
        return _mock_llm_response(user_message)


    messages: list[dict] = []

    # System: instrucciones del agente + contexto de documentos
    system_content = system_prompt
    if context:
        system_content += (
            "\n\n## Contexto de documentos académicos recuperados\n"
            "Usa la siguiente información para responder. "
            "Si la respuesta está en los documentos, cítalos explícitamente.\n\n"
            + context
        )
    else:
        system_content += (
            "\n\nNo se encontraron documentos relevantes en el índice para esta consulta. "
            "Responde con la información general que tengas y sugiere al estudiante "
            "contactar directamente con la Facultad si necesita datos precisos."
        )

    messages.append({"role": "system", "content": system_content})

    # Historial reciente (últimos 6 turnos = 3 pares pregunta-respuesta)
    for msg in history[-6:]:
        messages.append({
            "role":    "user" if msg.role == MessageRole.user else "assistant",
            "content": msg.content,
        })

    # Mensaje actual
    messages.append({"role": "user", "content": user_message})

    try:
        response = _OPENAI_CLIENT.chat.completions.create(
            model=settings.azure_openai_deployment,
            messages=messages,
            temperature=0.3,      # Baja temperatura → respuestas más precisas/consistentes
            max_tokens=1000,
            top_p=0.95,
        )
        return response.choices[0].message.content or ""
    except Exception as e:
        log.error("Azure OpenAI error: %s", e)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error al generar respuesta con Azure OpenAI: {e}",
        )


def _mock_llm_response(query: str) -> str:
    """Respuesta mock cuando Azure OpenAI no está configurado (desarrollo local)."""
    q = query.lower()
    if any(w in q for w in ["inscripción", "inscripcion", "requisito", "pre-inscripción"]):
        return (
            "De acuerdo con la **Guía de Inscripciones 2024**, los requisitos para la pre-inscripción son:\n\n"
            "1. Formulario 001 debidamente llenado\n"
            "2. Fotocopia legalizada del título de bachiller\n"
            "3. Comprobante de pago de la matrícula\n\n"
            "Puedes descargar el Formulario 001 en el panel de documentos de la derecha."
        )
    if any(w in q for w in ["calendario", "fecha", "semestre"]):
        return (
            "Según el **Calendario Académico 2024**, el semestre II inicia el **5 de agosto** "
            "y finaliza el **20 de diciembre**. El período de exámenes finales es del 9 al 20 de diciembre."
        )
    return (
        "Estoy en modo de prueba sin conexión a Azure. "
        "Cuando configures las claves en el `.env`, responderé con información real de los documentos de la FCPN."
    )


# ─── Routes — Agents ──────────────────────────────────────────────────────────
@app.get("/agents", response_model=AgentListResponse, tags=["agents"],
         summary="Listar agentes disponibles")
async def list_agents(online_only: bool = False) -> AgentListResponse:
    agents = [a for a in _AGENTS if a.online] if online_only else _AGENTS
    return AgentListResponse(total=len(agents), agents=agents)


@app.get("/agents/{agent_id}", response_model=Agent, tags=["agents"],
         summary="Obtener agente por ID")
async def get_agent(agent_id: str) -> Agent:
    agent = next((a for a in _AGENTS if a.id == agent_id), None)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agente '{agent_id}' no encontrado.")
    return agent


# ─── Routes — Chat ────────────────────────────────────────────────────────────
@app.post("/chat", response_model=ChatResponse, tags=["chat"],
          summary="Enviar mensaje al agente académico")
async def chat(req: ChatRequest) -> ChatResponse:
    """
    Flujo completo RAG + LLM:
    1. Busca fragmentos relevantes en Azure AI Search
    2. Construye el prompt con ese contexto
    3. Llama a Azure OpenAI GPT-4o-mini
    4. Devuelve la respuesta + documentos citados + followups sugeridos
    """
    agent = next((a for a in _AGENTS if a.id == req.agent_id), None)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agente '{req.agent_id}' no encontrado.")

    system_prompt = _SYSTEM_PROMPTS.get(agent.type, _SYSTEM_PROMPTS[AgentType.general])

    # Ejecutar búsqueda y generación en hilo (son operaciones bloqueantes)
    def _pipeline() -> tuple[str, list[CitedDocument]]:
        context, cited = _retrieve_context(req.message)
        answer = _call_openai(system_prompt, context, req.history, req.message)
        return answer, cited

    answer, cited_docs = await asyncio.to_thread(_pipeline)

    session_id = req.session_id or f"sess_{abs(hash(req.message)) % 100_000:05d}"
    followups  = _FOLLOWUPS.get(agent.type, [])

    return ChatResponse(
        session_id=session_id,
        agent_id=req.agent_id,
        message=answer,
        cited_documents=cited_docs,
        suggested_followups=followups,
    )


# ─── Routes — Resources ───────────────────────────────────────────────────────
@app.get("/resources", response_model=ResourcesResponse, tags=["resources"],
         summary="Obtener archivos académicos")
async def get_resources(category: str | None = None) -> ResourcesResponse:
    """
    Retorna los archivos disponibles.
    - featured   → primeros 3, para el panel de previsualización
    - all_files  → catálogo completo

    Los archivos se sirven desde /static/ localmente.
    Para agregar un archivo: colócalo en la carpeta ./static/ y
    añade una entrada en _FILES dentro de _make_files().
    """
    files = _FILES
    if category:
        files = [f for f in files if f.category.lower() == category.lower()]
    return ResourcesResponse(total=len(files), featured=files[:3], all_files=files)


# ─── Health ───────────────────────────────────────────────────────────────────
@app.get("/health", tags=["health"], summary="Estado del servicio")
async def health() -> dict[str, Any]:
    openai_ok = bool(settings.azure_openai_endpoint and settings.azure_openai_key)
    search_ok = bool(settings.azure_search_endpoint and settings.azure_search_key)
    static_files = [f.name for f in STATIC_DIR.iterdir() if not f.name.startswith(".")] if STATIC_DIR.exists() else []

    return {
        "status":       "ok",
        "service":      "FCPN Chat API",
        "version":      "3.0.0",
        "azure_openai": "configured" if openai_ok else "mock_mode",
        "azure_search": "configured" if search_ok else "no_docs",
        "static_files": static_files,
        "timestamp":    datetime.utcnow().isoformat(),
    }