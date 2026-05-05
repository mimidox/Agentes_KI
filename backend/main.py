"""
FCPN - UMSA · Sistema de Asistencia Académica
FastAPI Backend — main.py  (Azure AI Search edition)

Dependencias:
    pip install azure-search-documents azure-storage-blob openai fastapi uvicorn pydantic pypdf python-dotenv azure-ai-documentintelligence

Variables de entorno requeridas (.env):
    AZURE_STORAGE_CONNECTION_STRING
    AZURE_OPENAI_API_KEY
    AZURE_OPENAI_ENDPOINT
    AZURE_SEARCH_ENDPOINT                  # https://<nombre>.search.windows.net
    AZURE_SEARCH_ADMIN_KEY                 # clave de administrador del servicio
    AZURE_SEARCH_INDEX_NAME                # ej: fcpn-index
    AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT   # https://<nombre>.cognitiveservices.azure.com
    AZURE_DOCUMENT_INTELLIGENCE_KEY        # clave del servicio Document Intelligence

Run (local):
    uvicorn main:app --reload --port 8000
"""

from __future__ import annotations

import os
import re
import uuid
from datetime import datetime
from enum import Enum
from io import BytesIO
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from azure.storage.blob import BlobServiceClient
from azure.search.documents import SearchClient
from azure.search.documents.indexes import SearchIndexClient
from azure.ai.documentintelligence import DocumentIntelligenceClient
from azure.ai.documentintelligence.models import AnalyzeDocumentRequest
from azure.search.documents.indexes.models import (
    SearchIndex,
    SearchField,
    SearchFieldDataType,
    SimpleField,
    SearchableField,
    VectorSearch,
    HnswAlgorithmConfiguration,
    VectorSearchProfile,
    SearchField as VectorField,
)
from azure.search.documents.models import VectorizedQuery
from azure.core.credentials import AzureKeyCredential
from pypdf import PdfReader
from openai import AzureOpenAI

load_dotenv()

# ──────────────────────────────────────────────────────────────────────────────
# Configuración de servicios Azure
# ──────────────────────────────────────────────────────────────────────────────

AZURE_STORAGE_CONNECTION_STRING      = os.getenv("AZURE_STORAGE_CONNECTION_STRING")
AZURE_OPENAI_API_KEY                 = os.getenv("AZURE_OPENAI_API_KEY")
AZURE_OPENAI_ENDPOINT                = os.getenv("AZURE_OPENAI_ENDPOINT")
AZURE_SEARCH_ENDPOINT                = os.getenv("AZURE_SEARCH_ENDPOINT")
AZURE_SEARCH_ADMIN_KEY               = os.getenv("AZURE_SEARCH_ADMIN_KEY")
AZURE_SEARCH_INDEX_NAME              = os.getenv("AZURE_SEARCH_INDEX_NAME", "fcpn-index")
AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT = os.getenv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT")
AZURE_DOCUMENT_INTELLIGENCE_KEY      = os.getenv("AZURE_DOCUMENT_INTELLIGENCE_KEY")

BLOB_CONTAINER       = "fcpn-docs"
EMBEDDING_MODEL      = "text-embedding-3-large"
EMBEDDING_DIMENSIONS = 3072

# ──────────────────────────────────────────────────────────────────────────────
# Clientes Azure
# ──────────────────────────────────────────────────────────────────────────────

openai_client = AzureOpenAI(
    api_key=AZURE_OPENAI_API_KEY,
    azure_endpoint=AZURE_OPENAI_ENDPOINT,
    api_version="2024-02-15-preview",
)

blob_service_client = BlobServiceClient.from_connection_string(
    AZURE_STORAGE_CONNECTION_STRING
)

search_credential   = AzureKeyCredential(AZURE_SEARCH_ADMIN_KEY)
search_index_client = SearchIndexClient(AZURE_SEARCH_ENDPOINT, search_credential)
search_client       = SearchClient(
    endpoint=AZURE_SEARCH_ENDPOINT,
    index_name=AZURE_SEARCH_INDEX_NAME,
    credential=search_credential,
)

document_intelligence_client = DocumentIntelligenceClient(
    endpoint=AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT,
    credential=AzureKeyCredential(AZURE_DOCUMENT_INTELLIGENCE_KEY),
)

# ──────────────────────────────────────────────────────────────────────────────
# App FastAPI
# ──────────────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="FCPN Chat API",
    description=(
        "API REST para el sistema de asistencia académica multi-agente de la "
        "Facultad de Ciencias Puras y Naturales (FCPN) de la UMSA. "
        "Provee endpoints para gestión de agentes, conversación y recursos académicos."
    ),
    version="2.0.0",
    contact={"name": "Soporte Técnico FCPN", "email": "soporte@fcpn.umsa.bo"},
    license_info={"name": "Uso Institucional UMSA"},
    openapi_tags=[
        {"name": "agents",    "description": "Gestión de agentes de IA disponibles."},
        {"name": "chat",      "description": "Conversación con los agentes académicos."},
        {"name": "resources", "description": "Recursos y archivos académicos."},
        {"name": "index",     "description": "Gestión manual del índice de búsqueda."},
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
    general  = "general"
    tramites = "tramites"
    soporte  = "soporte"

class MessageRole(str, Enum):
    user  = "user"
    agent = "agent"

class FileType(str, Enum):
    pdf   = "pdf"
    txt   = "txt"
    code  = "code"   # .py .js .ts .java .c .cpp .cs .go .rb .php .swift .kt .r etc.
    docx  = "docx"
    xlsx  = "xlsx"
    image = "image"


# ──────────────────────────────────────────────────────────────────────────────
# Extensiones soportadas para indexación de texto y código
# ──────────────────────────────────────────────────────────────────────────────

# Extensiones de código fuente — tratadas exactamente igual que .txt
EXTENSIONES_CODIGO: set[str] = {
    ".py", ".js", ".ts", ".jsx", ".tsx", ".java", ".c", ".cpp", ".cs",
    ".go", ".rb", ".php", ".swift", ".kt", ".r", ".rs", ".sh", ".bash",
    ".sql", ".html", ".css", ".scss", ".xml", ".yaml", ".yml", ".json",
    ".md", ".ipynb",
}

# Todas las extensiones de texto plano (txt + código)
EXTENSIONES_TEXTO: set[str] = {".txt"} | EXTENSIONES_CODIGO


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Models — Agents
# ──────────────────────────────────────────────────────────────────────────────

class AgentCapability(BaseModel):
    id: str          = Field(..., examples=["kardex_query"])
    name: str        = Field(..., examples=["Consulta de Kardex"])
    description: str = Field(..., examples=["Permite consultar el kardex académico."])

class AgentOnboarding(BaseModel):
    welcome_message:     str                    = Field(...)
    suggested_questions: list[str]              = Field(default_factory=list)
    capabilities:        list[AgentCapability]  = Field(default_factory=list)

class Agent(BaseModel):
    id: str
    name: str
    type: AgentType
    description: str
    online: bool                 = True
    avatar_url: str | None       = None
    onboarding: AgentOnboarding
    created_at: datetime         = Field(default_factory=datetime.utcnow)

class AgentListResponse(BaseModel):
    total: int
    agents: list[Agent]


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Models — Chat
# ──────────────────────────────────────────────────────────────────────────────

class KardexEntry(BaseModel):
    subject_code: str
    subject_name: str
    credit_hours: int   = Field(..., ge=1, le=12)
    grade: float | None = Field(default=None, ge=0, le=100)
    semester: str
    status: str

class StudentContext(BaseModel):
    student_id:       str | None        = None
    career:           str | None        = None
    semester_current: int | None        = Field(default=None, ge=1, le=12)
    kardex:           list[KardexEntry] = Field(default_factory=list)

class ChatMessage(BaseModel):
    role: MessageRole
    content: str        = Field(..., min_length=1)
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    agent_id:        str              = Field(..., examples=["agent_general_fcpn"])
    message:         str              = Field(..., min_length=1, max_length=2000)
    history:         list[ChatMessage] = Field(default_factory=list)
    student_context: StudentContext   = Field(default_factory=StudentContext)
    session_id:      str | None       = None

class CitedDocument(BaseModel):
    id: str
    title: str
    page: int | None    = None
    excerpt: str | None = None

class ChatResponse(BaseModel):
    session_id:          str
    agent_id:            str
    message:             str
    role:                MessageRole          = MessageRole.agent
    cited_documents:     list[CitedDocument] = Field(default_factory=list)
    suggested_followups: list[str]           = Field(default_factory=list)
    timestamp:           datetime            = Field(default_factory=datetime.utcnow)
    tokens_used:         int | None          = None


# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Models — Resources
# ──────────────────────────────────────────────────────────────────────────────

class AcademicFile(BaseModel):
    id: str
    name: str
    display_name: str
    file_type: FileType
    size_kb: int
    category: str
    view_url: str
    download_url: str
    uploaded_at: datetime = Field(default_factory=datetime.utcnow)

class ResourcesResponse(BaseModel):
    total: int
    featured: list[AcademicFile]
    all_files: list[AcademicFile]


# ──────────────────────────────────────────────────────────────────────────────
# Mock data — Agents & Files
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
                AgentCapability(id="inscriptions", name="Inscripciones",        description="Requisitos y fechas de inscripción."),
                AgentCapability(id="calendar",     name="Calendario Académico",  description="Fechas importantes del semestre."),
                AgentCapability(id="kardex_query", name="Consulta de Kardex",    description="Consulta el historial académico."),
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
                AgentCapability(id="certifications", name="Certificaciones",   description="Solicitud de certificados y diplomas."),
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
                AgentCapability(id="sia_support",   name="Soporte SIA",                description="Problemas con el Sistema de Información Académica."),
                AgentCapability(id="password_help", name="Recuperación de Contraseña", description="Ayuda para restablecer acceso al portal."),
            ],
        ),
    ),
]

_FILES: list[AcademicFile] = [
    AcademicFile(
        id="file_guia", name="Guia_de_Inscripciones_2024.pdf", display_name="Guía de Inscripciones 2024",
        file_type=FileType.pdf, size_kb=245, category="Inscripciones",
        view_url="https://cdn.fcpn.umsa.bo/docs/guia_2024.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/guia_2024.pdf?dl=1",
    ),
    AcademicFile(
        id="file_form001", name="Formulario_001_Inscripcion.docx", display_name="Formulario 001 — Inscripción",
        file_type=FileType.docx, size_kb=35, category="Inscripciones",
        view_url="https://cdn.fcpn.umsa.bo/forms/form001.docx",
        download_url="https://cdn.fcpn.umsa.bo/forms/form001.docx?dl=1",
    ),
    AcademicFile(
        id="file_calendar", name="Calendario_Académico.pdf", display_name="Calendario Académico 2024",
        file_type=FileType.pdf, size_kb=180, category="Calendarios",
        view_url="https://cdn.fcpn.umsa.bo/docs/calendario_2024.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/calendario_2024.pdf?dl=1",
    ),
    AcademicFile(
        id="file_reglamento", name="Reglamento_Academico.pdf", display_name="Reglamento Académico FCPN",
        file_type=FileType.pdf, size_kb=512, category="Reglamentos",
        view_url="https://cdn.fcpn.umsa.bo/docs/reglamento.pdf",
        download_url="https://cdn.fcpn.umsa.bo/docs/reglamento.pdf?dl=1",
    ),
]


# ──────────────────────────────────────────────────────────────────────────────
# Azure AI Search — gestión del índice
# ──────────────────────────────────────────────────────────────────────────────

def crear_indice_si_no_existe():
    """Crea el índice vectorial en Azure AI Search si todavía no existe."""
    existing = [idx.name for idx in search_index_client.list_indexes()]
    if AZURE_SEARCH_INDEX_NAME in existing:
        print(f"✅ Índice '{AZURE_SEARCH_INDEX_NAME}' ya existe.")
        return

    fields = [
        SimpleField(name="id",         type=SearchFieldDataType.String, key=True, filterable=True),
        SearchableField(name="content", type=SearchFieldDataType.String, analyzer_name="es.microsoft"),
        SimpleField(name="source",     type=SearchFieldDataType.String, filterable=True),
        SimpleField(name="file_title", type=SearchFieldDataType.String, filterable=True),
        SimpleField(name="container",  type=SearchFieldDataType.String, filterable=True),
        SimpleField(name="materia",    type=SearchFieldDataType.String, filterable=True),
        SimpleField(name="tipo",       type=SearchFieldDataType.String, filterable=True),
        SearchField(
            name="content_vector",
            type=SearchFieldDataType.Collection(SearchFieldDataType.Single),
            searchable=True,
            vector_search_dimensions=EMBEDDING_DIMENSIONS,
            vector_search_profile_name="fcpn-hnsw-profile",
        ),
    ]

    vector_search = VectorSearch(
        algorithms=[HnswAlgorithmConfiguration(name="fcpn-hnsw")],
        profiles=[VectorSearchProfile(name="fcpn-hnsw-profile", algorithm_configuration_name="fcpn-hnsw")],
    )

    index = SearchIndex(
        name=AZURE_SEARCH_INDEX_NAME,
        fields=fields,
        vector_search=vector_search,
    )
    search_index_client.create_index(index)
    print(f"🆕 Índice '{AZURE_SEARCH_INDEX_NAME}' creado exitosamente.")


# ──────────────────────────────────────────────────────────────────────────────
# Utilidades — Extracción de título para PDF
# ──────────────────────────────────────────────────────────────────────────────

def extraer_titulo_pdf(reader: PdfReader, nombre_archivo: str) -> str:
    """
    Intenta obtener el título real del PDF desde sus metadatos internos.
    Si no existe o está vacío, usa el nombre del archivo como respaldo.
    """
    try:
        meta = reader.metadata
        if meta and meta.title and str(meta.title).strip():
            return str(meta.title).strip()
    except Exception:
        pass
    return os.path.splitext(os.path.basename(nombre_archivo))[0]


# ──────────────────────────────────────────────────────────────────────────────
# Utilidades — OCR para PDF escaneados con Azure Document Intelligence
# ──────────────────────────────────────────────────────────────────────────────

def leer_pdf_con_ocr(data: bytes) -> str:
    """
    Extrae texto de un PDF usando Azure Document Intelligence (prebuilt-read).
    Todo el procesamiento ocurre en la nube de Azure — no consume recursos locales.
    Soporta PDFs nativos y escaneados (imágenes).
    """
    poller = document_intelligence_client.begin_analyze_document(
        "prebuilt-read",
        analyze_request=AnalyzeDocumentRequest(bytes_source=data),
    )
    result = poller.result()
    paginas = []
    for page in result.pages:
        lineas = [line.content for line in (page.lines or [])]
        paginas.append("\n".join(lineas))
    return "\n\n".join(paginas)


# Umbral mínimo de caracteres para considerar que pypdf extrajo texto válido.
# Si el PDF devuelve menos, se asume que es escaneado y se activa OCR.
_UMBRAL_TEXTO_PDF = 100


def leer_pdf_bytes(data: bytes) -> tuple[str, PdfReader]:
    """
    Estrategia en dos pasos para PDFs:
      1. Extracción directa con pypdf (rápido, sin costo).
      2. Si el texto es insuficiente (PDF escaneado), delega a Azure
         Document Intelligence para OCR completo en la nube.
    Retorna (texto, reader) para que el llamador pueda leer
    los metadatos internos del PDF (título, autor, etc.).
    """
    reader = PdfReader(BytesIO(data))
    texto = "".join(page.extract_text() or "" for page in reader.pages)

    if len(texto.strip()) < _UMBRAL_TEXTO_PDF:
        print("  ⚠️  Texto insuficiente en PDF — activando OCR con Azure Document Intelligence…")
        try:
            texto = leer_pdf_con_ocr(data)
        except Exception as e:
            print(f"  ❌ Error en OCR: {e}. Se indexará solo el título del archivo.")
            texto = ""

    return texto, reader


# ──────────────────────────────────────────────────────────────────────────────
# Utilidades — Lectura y extracción de título para TXT y código fuente
# ──────────────────────────────────────────────────────────────────────────────

def extraer_titulo_texto(data: bytes, nombre_archivo: str) -> str:
    """
    Intenta extraer un título significativo del contenido de un archivo
    de texto plano o código fuente.

    Estrategias (en orden de prioridad):
      1. Encabezado Markdown: # Título o ## Título
      2. Comentario de línea:  # Título | // Título | -- Título
      3. Docstring Python en primera línea: \"\"\"Título\"\"\"
      4. Nombre del archivo sin extensión (respaldo final)
    """
    try:
        contenido = data.decode("utf-8", errors="ignore")
        for linea in contenido.splitlines():
            linea = linea.strip()
            if not linea:
                continue

            # 1. Encabezado Markdown
            m = re.match(r'^#{1,2}\s+(.+)', linea)
            if m:
                return m.group(1).strip()

            # 2. Comentario de línea (Python, JS/Java, SQL)
            m = re.match(r'^(?:#|//|--)\s+(.+)', linea)
            if m:
                candidato = m.group(1).strip()
                # Ignorar líneas de shebang o encoding
                if not re.search(r'coding|usr/bin|encoding', candidato, re.IGNORECASE):
                    return candidato

            # 3. Docstring Python en primera línea
            m = re.match(r'^["\'"]{3}(.+?)["\'"]{3}', linea)
            if m:
                return m.group(1).strip()

            # Si la primera línea con contenido no encaja en ningún patrón,
            # salir y usar el nombre del archivo
            break
    except Exception:
        pass

    return os.path.splitext(os.path.basename(nombre_archivo))[0]


def leer_texto_bytes(data: bytes) -> str:
    """Lee archivos de texto plano y código fuente como texto UTF-8."""
    return data.decode("utf-8", errors="ignore")


# ──────────────────────────────────────────────────────────────────────────────
# Utilidades — Chunking y embeddings
# ──────────────────────────────────────────────────────────────────────────────

def chunk_text(texto: str, size: int = 500) -> list[str]:
    return [texto[i:i + size] for i in range(0, len(texto), size)]


def get_embedding(text: str) -> list[float]:
    response = openai_client.embeddings.create(
        model=EMBEDDING_MODEL,
        input=text,
    )
    return response.data[0].embedding


# ──────────────────────────────────────────────────────────────────────────────
# Indexación desde Azure Blob Storage → Azure AI Search
# ──────────────────────────────────────────────────────────────────────────────

def indexar_blob(nombre: str, data: bytes):
    """
    Parsea un blob, lo divide en chunks y los sube al índice de búsqueda.

    Formatos soportados:
      - PDF (.pdf)
          · pypdf extrae el texto si el PDF es nativo.
          · Si el texto es insuficiente (<100 chars), OCR con Azure Document Intelligence.
          · El título se lee de los metadatos internos del PDF; si no existe, usa el nombre del archivo.
      - Texto plano y código fuente (.txt, .py, .js, .ts, .java, .sql, .md, .yaml, etc.)
          · Se decodifica como UTF-8.
          · El título se extrae de la primera línea significativa (encabezado, comentario, docstring).
          · Si no hay patrón reconocible, usa el nombre del archivo.
    """
    ext = os.path.splitext(nombre)[-1].lower()

    if ext == ".pdf":
        texto, reader = leer_pdf_bytes(data)
        file_title    = extraer_titulo_pdf(reader, nombre)

    elif ext in EXTENSIONES_TEXTO:
        texto      = leer_texto_bytes(data)
        file_title = extraer_titulo_texto(data, nombre)

    else:
        print(f"  ⏭️  Extensión no soportada, omitiendo: {nombre}")
        return

    parts   = nombre.split("/")
    materia = parts[0] if len(parts) >= 1 else None
    tipo    = parts[1] if len(parts) >= 2 else None

    # El título se antepone al texto para que influya en la búsqueda semántica
    texto_completo = f"{file_title}\n{texto}"
    chunks = chunk_text(texto_completo)

    documentos_a_subir = []
    for chunk in chunks:
        emb = get_embedding(chunk)
        documentos_a_subir.append({
            "id":             str(uuid.uuid4()),
            "content":        chunk,
            "source":         nombre,
            "file_title":     file_title,
            "container":      BLOB_CONTAINER,
            "materia":        materia or "",
            "tipo":           tipo or "",
            "content_vector": emb,
        })

    # Subida en lotes de 100 (límite recomendado por Azure AI Search)
    batch_size = 100
    for i in range(0, len(documentos_a_subir), batch_size):
        search_client.upload_documents(documents=documentos_a_subir[i:i + batch_size])

    print(f"  ✅ Indexados {len(documentos_a_subir)} chunks de '{nombre}' (título: '{file_title}')")


def eliminar_chunks_de_blob(nombre: str):
    """Elimina del índice todos los chunks que provengan de un blob concreto."""
    resultados = search_client.search(
        search_text="*",
        filter=f"source eq '{nombre}'",
        select=["id"],
        top=1000,
    )
    ids = [r["id"] for r in resultados]
    if ids:
        search_client.delete_documents(documents=[{"id": doc_id} for doc_id in ids])
        print(f"  🗑️  Eliminados {len(ids)} chunks de '{nombre}'")


def sincronizar_indice():
    """
    Sincroniza el índice de Azure AI Search con el estado actual de Blob Storage.
      - Indexa los blobs nuevos.
      - Elimina los chunks de blobs que ya no existen en el storage.
    Se llama automáticamente al startup y desde el endpoint POST /index/sync.
    """
    print("🔄 Sincronizando índice con Blob Storage…")
    container_client = blob_service_client.get_container_client(BLOB_CONTAINER)

    blobs_actuales: dict[str, Any] = {
        b.name: b for b in container_client.list_blobs()
    }

    resultados_indexados = search_client.search(
        search_text="*",
        select=["source"],
        top=10000,
    )
    fuentes_indexadas: set[str] = {r["source"] for r in resultados_indexados}

    nuevos    = set(blobs_actuales.keys()) - fuentes_indexadas
    eliminados = fuentes_indexadas - set(blobs_actuales.keys())

    for nombre in nuevos:
        print(f"  ➕ Indexando nuevo blob: {nombre}")
        data = container_client.get_blob_client(nombre).download_blob().readall()
        indexar_blob(nombre, data)

    for nombre in eliminados:
        print(f"  ➖ Eliminando blob obsoleto del índice: {nombre}")
        eliminar_chunks_de_blob(nombre)

    print(f"✅ Sincronización completa. Nuevos: {len(nuevos)}, Eliminados: {len(eliminados)}")


# ──────────────────────────────────────────────────────────────────────────────
# Búsqueda de contexto — Azure AI Search (búsqueda híbrida vectorial + keyword)
# ──────────────────────────────────────────────────────────────────────────────

def buscar_contexto(pregunta: str, k: int = 5, materia: str | None = None) -> list[dict]:
    emb = get_embedding(pregunta)
    vector_query = VectorizedQuery(
        vector=emb,
        k_nearest_neighbors=k * 4,
        fields="content_vector",
    )
    filtro = f"materia eq '{materia.upper()}'" if materia else None

    resultados = search_client.search(
        search_text=pregunta,
        vector_queries=[vector_query],
        filter=filtro,
        select=["id", "content", "source", "file_title", "materia", "tipo"],
        top=k,
    )

    docs = _procesar_resultados(resultados)

    # Si se filtró por materia pero no se encontró nada, reintentar sin filtro
    if materia and not docs:
        print(f"  ⚠️  Sin resultados para materia '{materia}', reintentando sin filtro…")
        resultados = search_client.search(
            search_text=pregunta,
            vector_queries=[vector_query],
            filter=None,
            select=["id", "content", "source", "file_title", "materia", "tipo"],
            top=k,
        )
        docs = _procesar_resultados(resultados)

    return docs


def _procesar_resultados(resultados) -> list[dict]:
    """Deduplica y estructura los resultados de Azure AI Search."""
    docs: list[dict] = []
    archivos_usados: set[tuple] = set()
    for r in resultados:
        source      = r.get("source", "")
        materia_doc = r.get("materia", "")
        clave       = (source, materia_doc)
        if clave in archivos_usados:
            continue
        archivos_usados.add(clave)
        docs.append({
            "id":         r.get("id"),
            "content":    r.get("content"),
            "source":     source,
            "file_title": r.get("file_title"),
            "materia":    materia_doc,
            "tipo":       r.get("tipo"),
            "score":      r.get("@search.score", 0.0),
        })
    return docs


# ──────────────────────────────────────────────────────────────────────────────
# Detección de materia
# ──────────────────────────────────────────────────────────────────────────────

def detectar_materia(texto: str) -> str | None:
    # Normalizar variantes comunes antes del regex:
    # "inf 111" → "INF-111" | "inf111" → "INF-111"
    texto_normalizado = re.sub(
        r'\b([a-zA-Z]{2,4})\s*[-_]?\s*(\d{3,4})\b',
        lambda m: f"{m.group(1).upper()}-{m.group(2)}",
        texto
    )
    match = re.search(r'[A-Z]{2,4}-\d{3,4}', texto_normalizado)
    return match.group() if match else None


def detectar_materia_semantica(pregunta: str) -> str | None:
    emb = get_embedding(pregunta)

    vector_query = VectorizedQuery(
        vector=emb,
        k_nearest_neighbors=20,
        fields="content_vector",
    )

    resultados = search_client.search(
        search_text=pregunta,
        vector_queries=[vector_query],
        select=["materia"],
        top=20,
    )

    pesos: dict[str, float] = {}
    votos: dict[str, int]   = {}

    for r in resultados:
        mat   = r.get("materia")
        score = r.get("@search.score", 1.0)
        if mat and mat.strip():  # ignorar materia vacía
            pesos[mat] = pesos.get(mat, 0.0) + float(score)
            votos[mat] = votos.get(mat, 0) + 1

    # Si no hay materias en los resultados, no filtrar
    if not pesos:
        return None

    ranking = sorted(pesos, key=pesos.get, reverse=True)
    mejor   = ranking[0]

    # Si hay empate cercano entre materias (diferencia < 20%), no asumir ninguna
    if len(ranking) >= 2:
        if pesos[ranking[1]] / pesos[mejor] > 0.80:
            return None

    # Umbral mínimo de votos
    if votos.get(mejor, 0) < 1:
        return None

    return mejor


# ──────────────────────────────────────────────────────────────────────────────
# Generación de respuesta con GPT
# ──────────────────────────────────────────────────────────────────────────────

def generar_respuesta(pregunta: str, materia: str | None = None) -> tuple[str, list[dict], int]:
    system_prompt = (
        "Eres un asistente académico de la FCPN (Facultad de Ciencias Puras y Naturales, UMSA). "
        "Responde siempre en español de forma clara, amable y concisa. "
        "Si el usuario saluda o hace una pregunta general sin relación académica, responde de forma natural y amigable. "
        "Para preguntas académicas, revisa el contexto de documentos que se te proporciona y úsalo "
        "como fuente principal de tu respuesta. "
        "Si no encuentras documentos relacionados, indícalo brevemente y responde con conocimiento general si puedes."
)

    contexto    = buscar_contexto(pregunta, materia=materia)
    hay_contexto = bool(contexto)

    fuentes = [
        {
            "source":     c.get("source"),
            "file_title": c.get("file_title"),
            "materia":    c.get("materia"),
            "tipo":       c.get("tipo"),
        }
        for c in contexto
    ]

    if hay_contexto:
        textos = "\n\n---\n\n".join(
            f"[Documento: {c.get('file_title', c.get('source', 'sin título'))} | "
            f"Materia: {c.get('materia', 'N/A')} | Tipo: {c.get('tipo', 'N/A')}]\n"
            f"{c['content']}"
            for c in contexto
        )
        prompt = (
            f"Responde la siguiente pregunta basándote en los documentos académicos proporcionados.\n\n"
            f"=== DOCUMENTOS ===\n{textos}\n=== FIN DOCUMENTOS ===\n\n"
            f"PREGUNTA: {pregunta}\n\n"
            f"Usa los documentos como fuente principal. Si no cubren completamente la pregunta, "
            f"complementa con conocimiento general indicándolo claramente."
        )
    else:
        prompt = (
            f"No se encontró ningún documento académico de la FCPN relacionado con esta consulta.\n\n"
            f"PREGUNTA: {pregunta}\n\n"
            f"Indica primero que no encontraste información en los documentos institucionales de la FCPN, "
            f"luego responde con tu conocimiento general si es posible."
        )

    response = openai_client.chat.completions.create(
        model="gpt-4o-mini-2",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": prompt},
        ],
        temperature=0.3,
    )

    tokens = response.usage.total_tokens if response.usage else 0
    return response.choices[0].message.content, fuentes, tokens


# ──────────────────────────────────────────────────────────────────────────────
# Startup
# ──────────────────────────────────────────────────────────────────────────────

@app.on_event("startup")
def startup():
    crear_indice_si_no_existe()
    sincronizar_indice()


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Agents
# ──────────────────────────────────────────────────────────────────────────────

@app.get("/agents", response_model=AgentListResponse, tags=["agents"], summary="Listar agentes disponibles")
async def list_agents(online_only: bool = False) -> AgentListResponse:
    agents = [a for a in _AGENTS if a.online] if online_only else _AGENTS
    return AgentListResponse(total=len(agents), agents=agents)


@app.get("/agents/{agent_id}", response_model=Agent, tags=["agents"], summary="Obtener agente por ID")
async def get_agent(agent_id: str) -> Agent:
    agent = next((a for a in _AGENTS if a.id == agent_id), None)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agente '{agent_id}' no encontrado.")
    return agent


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Chat
# ──────────────────────────────────────────────────────────────────────────────

@app.post("/chat", response_model=ChatResponse, tags=["chat"], summary="Enviar mensaje al agente")
async def chat(request: ChatRequest) -> ChatResponse:
    agent = next((a for a in _AGENTS if a.id == request.agent_id), None)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Agente '{request.agent_id}' no encontrado.")

    respuesta   = ""
    cited_docs  = []
    tokens_used = 0

    if request.agent_id == "agent_general_fcpn":
        try:
            materia_regex     = detectar_materia(request.message)
            materia_semantica = detectar_materia_semantica(request.message) if not materia_regex else None
            materia           = materia_regex or materia_semantica

            print(f"📩 Mensaje: {request.message!r}")
            print(f"🔍 Materia detectada: regex={materia_regex!r} | semántica={materia_semantica!r} | final={materia!r}")

            respuesta, fuentes, tokens_used = generar_respuesta(request.message, materia=materia)

            print(f"📄 Fuentes encontradas: {len(fuentes)} — {[f.get('file_title') or f.get('source') for f in fuentes]}")

            for i, fuente in enumerate(fuentes):
                raw_title = fuente.get("file_title") or fuente.get("source", "")
                title     = os.path.splitext(os.path.basename(raw_title))[0] if raw_title else f"Documento {i+1}"
                title     = title.replace("_", " ").strip() or f"Documento {i+1}"

                materia_str = fuente.get("materia", "").strip()
                tipo_str    = fuente.get("tipo", "").strip()
                parts_exc   = [p for p in [materia_str, tipo_str] if p]
                excerpt     = " — ".join(parts_exc) if parts_exc else "Documento académico FCPN"

                cited_docs.append(
                    CitedDocument(
                        id=f"doc_{i}",
                        title=title,
                        excerpt=excerpt,
                    )
                )
        except Exception as e:
            import traceback
            traceback.print_exc()
            respuesta = f"Error interno: {str(e)}"
    else:
        respuesta = f"[{agent.name}] Respuesta simulada para: {request.message}"

    return ChatResponse(
        session_id=request.session_id or f"sess_{abs(hash(request.message)) % 100000:05d}",
        agent_id=request.agent_id,
        message=respuesta,
        cited_documents=cited_docs,
        suggested_followups=[
            "¿Dónde descargo el Formulario 001?",
            "¿Cuál es la fecha límite de inscripción?",
            "¿Cómo realizo el comprobante de pago?",
        ],
        tokens_used=tokens_used,
    )


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Resources
# ──────────────────────────────────────────────────────────────────────────────

@app.get("/resources", response_model=ResourcesResponse, tags=["resources"], summary="Obtener recursos académicos")
async def get_resources(category: str | None = None) -> ResourcesResponse:
    files = _FILES
    if category:
        files = [f for f in files if f.category.lower() == category.lower()]
    return ResourcesResponse(total=len(files), featured=files[:3], all_files=files)


# ──────────────────────────────────────────────────────────────────────────────
# Routes — Index management
# ──────────────────────────────────────────────────────────────────────────────

@app.post(
    "/index/sync",
    tags=["index"],
    summary="Sincronizar índice con Blob Storage",
    description=(
        "Recorre el contenedor de Blob Storage, indexa los blobs nuevos y elimina "
        "del índice los chunks de blobs que ya no existen. "
        "Llama a este endpoint manualmente después de subir o borrar archivos, "
        "o configúralo como webhook en Azure Event Grid para automatizarlo."
    ),
)
async def sync_index() -> dict[str, str]:
    try:
        sincronizar_indice()
        return {"status": "ok", "message": "Índice sincronizado correctamente."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete(
    "/index/blob",
    tags=["index"],
    summary="Eliminar chunks de un blob del índice",
    description="Elimina del índice todos los chunks asociados a un blob específico.",
)
async def delete_blob_from_index(blob_name: str) -> dict[str, str]:
    try:
        eliminar_chunks_de_blob(blob_name)
        return {"status": "ok", "message": f"Chunks de '{blob_name}' eliminados."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ──────────────────────────────────────────────────────────────────────────────
# Health check
# ──────────────────────────────────────────────────────────────────────────────

@app.get("/health", tags=["health"], summary="Estado del servicio")
async def health() -> dict[str, Any]:
    return {
        "status":       "ok",
        "service":      "FCPN Chat API",
        "version":      "2.0.0",
        "timestamp":    datetime.utcnow().isoformat(),
        "search_index": AZURE_SEARCH_INDEX_NAME,
    }
