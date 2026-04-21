# FCPN Chat — Sistema de Asistencia Académica Multi-Agente

> **FCPN · UMSA** | Paleta institucional: azul/gris oscuro + verde teal `#6BBBAE`

---

## Estructura del proyecto

```
fcpn-chat/
├── src/
│   ├── App.jsx          # SPA principal con los 3 paneles
│   ├── main.jsx         # Entry point React
│   └── index.css        # Tailwind directives + scrollbar custom
├── backend/
│   ├── main.py          # FastAPI: /agents, /chat, /resources, /health
│   └── requirements.txt
├── tailwind.config.js   # Paleta UMSA personalizada
├── vite.config.js       # Proxy al backend FastAPI
├── postcss.config.js
├── package.json
└── index.html
```

---

## Setup — Frontend (React + Vite)

```bash
# 1. Instalar dependencias
npm install

# 2. Desarrollo (proxy → FastAPI en :8000)
npm run dev
# → http://localhost:5173

# 3. Build producción
npm run build
```

---

## Setup — Backend (FastAPI)

```bash
cd backend/

# 1. Crear entorno virtual
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate

# 2. Instalar dependencias
pip install -r requirements.txt

# 3. Iniciar servidor
uvicorn main:app --reload --port 8000
```

### Documentación automática

| URL | Descripción |
|-----|-------------|
| `http://localhost:8000/docs`  | **Swagger UI** — Interfaz interactiva |
| `http://localhost:8000/redoc` | **ReDoc** — Documentación legible |

---

## Endpoints principales

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET`  | `/agents` | Lista todos los agentes con onboarding |
| `GET`  | `/agents/{id}` | Detalle de un agente |
| `POST` | `/chat` | Enviar mensaje al agente |
| `GET`  | `/resources` | Archivos académicos (featured + all) |
| `GET`  | `/health` | Estado del servicio |

---

## Paleta de colores (tailwind.config.js)

| Token | Hex | Uso |
|-------|-----|-----|
| `umsa-900` | `#0d1520` | Background más oscuro |
| `umsa-800` | `#0f1720` | Background página |
| `umsa-600` | `#1a2332` | Paneles |
| `umsa-400` | `#2a3a4e` | Bordes |
| `umsa-teal` | `#6BBBAE` | Acento institucional |
| `umsa-tealDark` | `#5aaa9d` | Hover states |

---

## Características de la UI

- **3 paneles** alineados horizontalmente con `gap-4`
- **Toggle Dark/Light** — implementado con `useState`
- **Selector de agentes** — cambia el agente activo
- **Indicadores de estado** — puntos verdes animados
- **Burbujas de chat** diferenciadas usuario/agente
- **Documentos citados** dentro de la respuesta del agente
- **Visor de documentos** con paginación (chevron left/right)
- **Lista de archivos** con botones Ver y Descargar independientes
- **Dropdown "Más Archivos"** con `useState`
- **Typing indicator** animado (3 puntos bounce)
- **Scrollbar** personalizado con teal institucional
