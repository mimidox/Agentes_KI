import { useState, useRef, useEffect } from "react";
import {
  MessageSquare, FileText, Download, Eye, ChevronLeft, ChevronRight,
  Send, Paperclip, Sun, Moon, HelpCircle, Bug, Wifi, CheckCircle2,
  ChevronDown, X, Bot, User, GraduationCap, ClipboardList, Monitor,
  MessageCircle, Phone
} from "lucide-react";

// ─── Static Data ────────────────────────────────────────────────────────────
const AGENTS = [
  { id: 1, name: "Asistente General FCPN", role: "Información general", icon: GraduationCap, online: true },
  { id: 2, name: "Trámites Académicos",    role: "Gestión de trámites",  icon: ClipboardList,  online: true },
  { id: 3, name: "Soporte Técnico",        role: "Ayuda técnica",        icon: Monitor,        online: true },
];

const CHANNELS = [
  { id: 1, name: "Soporte WhatsApp",       sub: "Online",                  icon: Phone,          color: "#25D366", status: "online" },
  { id: 2, name: "Canal Telegram",         sub: "Actualizado: hace 5 min", icon: MessageCircle,  color: "#229ED9", status: "recent" },
  { id: 3, name: "Página de Facebook",     sub: "Página Oficial FCPN",     icon: MessageSquare,  color: "#1877F2", status: "info"   },
  { id: 4, name: "Consultas por Correo",   sub: "Actualizado: 1 hora ago", icon: MessageSquare,  color: "#6BBBAE", status: "info"   },
];

const FILES = [
  { id: 1, name: "Guia_de_Inscripciones_2024.pdf",  type: "pdf" },
  { id: 2, name: "Formulario_001_Inscripcion.docx", type: "doc" },
  { id: 3, name: "Calendario_Académico.pdf",        type: "pdf" },
];

const MORE_FILES = [
  "Reglamento_Academico.pdf",
  "Plan_de_Estudios_2024.pdf",
  "Mapa_de_Campus.pdf",
  "Contactos_Docentes.xlsx",
];

const INITIAL_MESSAGES = [
  {
    id: 1, role: "user",
    text: "Hola, ¿cuáles son los requisitos para la pre-inscripción de este semestre?",
    time: "10:32",
  },
  {
    id: 2, role: "agent",
    agent: "Asistente General FCPN",
    text: "Hola. De acuerdo con la **Guía de Inscripciones 2024**, los requisitos son:\n\n1) Formulario 001,\n2) Fotocopia legalizada de título,\n3) Comprobante de pago.\n\nHe citado el documento relevante para tu consulta.",
    cited: "Guía de Inscripciones 2024",
    time: "10:33",
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function renderMd(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br/>");
}

function FileIcon({ type }) {
  return (
    <div className={`w-7 h-7 rounded flex items-center justify-center text-[9px] font-bold
      ${type === "pdf" ? "bg-red-500/20 text-red-400" : "bg-blue-500/20 text-blue-400"}`}>
      {type.toUpperCase()}
    </div>
  );
}

// ─── Panels ──────────────────────────────────────────────────────────────────
function AgentsPanel({ dark, selected, onSelect, onToggleDark }) {
  return (
    <aside className={`flex flex-col rounded-2xl border overflow-hidden
      ${dark ? "bg-[#1a2332] border-[#2a3a4e]" : "bg-white border-gray-200"}`}
      style={{ width: 280, minWidth: 240 }}>

      {/* Agents */}
      <div className="p-4 border-b border-[#2a3a4e]/50">
        <h2 className={`text-xs font-bold tracking-widest mb-3 uppercase
          ${dark ? "text-[#6BBBAE]" : "text-[#1a6e64]"}`}>
          Agentes de la Facultad
        </h2>
        <ul className="space-y-1">
          {AGENTS.map(a => {
            const Icon = a.icon;
            const active = selected?.id === a.id;
            return (
              <li key={a.id}>
                <button onClick={() => onSelect(a)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all
                    ${active
                      ? dark ? "bg-[#6BBBAE]/15 text-[#6BBBAE]" : "bg-[#6BBBAE]/10 text-[#1a6e64]"
                      : dark ? "hover:bg-white/5 text-gray-300" : "hover:bg-gray-100 text-gray-700"
                    }`}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                    ${active ? "bg-[#6BBBAE]/20" : dark ? "bg-white/5" : "bg-gray-100"}`}>
                    <Icon size={15} />
                  </div>
                  <span className="text-sm font-medium flex-1 text-left leading-tight">{a.name}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Channels */}
      <div className="p-4 flex-1">
        <h2 className={`text-xs font-bold tracking-widest mb-3 uppercase
          ${dark ? "text-[#6BBBAE]" : "text-[#1a6e64]"}`}>
          Canales de Comunicación
        </h2>
        <ul className="space-y-1">
          {CHANNELS.map(c => {
            const Icon = c.icon;
            return (
              <li key={c.id}>
                <button className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all
                  ${dark ? "hover:bg-white/5 text-gray-300" : "hover:bg-gray-100 text-gray-700"}`}>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: c.color + "22" }}>
                    <Icon size={13} style={{ color: c.color }} />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium truncate">{c.name}</p>
                    <p className={`text-[11px] truncate ${dark ? "text-gray-500" : "text-gray-400"}`}>{c.sub}</p>
                  </div>
                  {c.status === "online" && <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Bottom Buttons */}
      <div className={`p-4 border-t flex gap-2 ${dark ? "border-[#2a3a4e]" : "border-gray-200"}`}>
        <button onClick={onToggleDark}
          className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-xl text-[11px] font-medium transition-all
            ${dark ? "bg-white/5 hover:bg-white/10 text-gray-400" : "bg-gray-100 hover:bg-gray-200 text-gray-600"}`}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          <span>Modo {dark ? "Claro" : "Oscuro"}</span>
        </button>
        <button className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-xl text-[11px] font-medium transition-all
            ${dark ? "bg-white/5 hover:bg-white/10 text-gray-400" : "bg-gray-100 hover:bg-gray-200 text-gray-600"}`}>
          <div className="flex gap-1"><HelpCircle size={14} /><Bug size={14} /></div>
          <span>FAQ & Bug</span>
        </button>
      </div>
    </aside>
  );
}

function ChatPanel({ dark, agent }) {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const fileRef = useRef();
  const bottomRef = useRef();

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, typing]);
//se actualizo la simulacion pero solo para agent_id: "agent_general_fcpn"
  const send = async () => {
  const text = input.trim();
  if (!text) return;

  const now = new Date();
  const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;

  // mensaje del usuario
  setMessages(m => [...m, { id: Date.now(), role: "user", text, time }]);
  setInput("");
  setTyping(true);

  try {
    const response = await fetch("http://127.0.0.1:8000/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agent_id: "agent_general_fcpn",
        message: text,
      }),
    });

    const data = await response.json();

    setTyping(false);

    setMessages(m => [...m, {
      id: Date.now() + 1,
      role: "agent",
      agent: "Asistente General FCPN",
      text: data.message,
      cited: data.cited_documents?.[0]?.title,
      time: `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`,
    }]);

  } catch (error) {
    setTyping(false);
    console.error(error);

    setMessages(m => [...m, {
      id: Date.now() + 1,
      role: "agent",
      text: "Error al conectar con el servidor",
      time,
    }]);
  }
};

  return (
    <div className={`flex flex-col flex-1 rounded-2xl border overflow-hidden min-w-0
      ${dark ? "bg-[#151e2b] border-[#2a3a4e]" : "bg-gray-50 border-gray-200"}`}>

      {/* Header */}
      <div className={`px-5 py-3.5 border-b flex items-center gap-3
        ${dark ? "bg-[#1a2332] border-[#2a3a4e]" : "bg-white border-gray-200"}`}>
        <div className="w-8 h-8 rounded-lg bg-[#6BBBAE]/20 flex items-center justify-center">
          <Bot size={16} className="text-[#6BBBAE]" />
        </div>
        <div>
          <h2 className={`text-sm font-bold ${dark ? "text-white" : "text-gray-800"}`}>
            Área de Chat FCPN
          </h2>
          <p className={`text-[11px] ${dark ? "text-gray-500" : "text-gray-400"}`}>
            {agent?.name || "Asistente General FCPN"}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className={`text-[11px] ${dark ? "text-gray-500" : "text-gray-400"}`}>En línea</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "agent" && (
              <div className="w-7 h-7 rounded-full bg-[#6BBBAE]/20 flex items-center justify-center mr-2 mt-1 shrink-0">
                <Bot size={13} className="text-[#6BBBAE]" />
              </div>
            )}
            <div className={`max-w-[75%]`}>
              {msg.role === "agent" && (
                <p className="text-[11px] font-semibold text-[#6BBBAE] mb-1">{msg.agent}</p>
              )}
              <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
                ${msg.role === "user"
                  ? "bg-[#6BBBAE] text-white rounded-tr-sm"
                  : dark ? "bg-[#1e2d3f] text-gray-200 rounded-tl-sm border border-[#2a3a4e]"
                          : "bg-white text-gray-700 rounded-tl-sm border border-gray-200 shadow-sm"
                }`}
                dangerouslySetInnerHTML={{ __html: renderMd(msg.text) }} />
              {msg.cited && (
                <div className={`mt-2 flex items-center gap-2 text-[11px] border rounded-lg px-3 py-2
                  ${dark ? "border-[#2a3a4e] bg-[#1a2332] text-gray-400" : "border-gray-200 bg-gray-50 text-gray-500"}`}>
                  <FileText size={12} className="text-[#6BBBAE] shrink-0" />
                  <span>Documento Citado: <strong className={dark ? "text-gray-200" : "text-gray-700"}>{msg.cited}</strong></span>
                  <button className="ml-auto text-[#6BBBAE] hover:underline font-medium">Ver</button>
                </div>
              )}
              <p className={`text-[10px] mt-1 ${msg.role === "user" ? "text-right" : ""} ${dark ? "text-gray-600" : "text-gray-400"}`}>
                {msg.time}
              </p>
            </div>
            {msg.role === "user" && (
              <div className="w-7 h-7 rounded-full bg-[#6BBBAE]/30 flex items-center justify-center ml-2 mt-1 shrink-0">
                <User size={13} className="text-[#6BBBAE]" />
              </div>
            )}
          </div>
        ))}
        {typing && (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#6BBBAE]/20 flex items-center justify-center">
              <Bot size={13} className="text-[#6BBBAE]" />
            </div>
            <div className={`rounded-2xl rounded-tl-sm px-4 py-3 border
              ${dark ? "bg-[#1e2d3f] border-[#2a3a4e]" : "bg-white border-gray-200"}`}>
              <div className="flex gap-1 items-center h-4">
                {[0,1,2].map(i => (
                  <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#6BBBAE] animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className={`p-4 border-t ${dark ? "bg-[#1a2332] border-[#2a3a4e]" : "bg-white border-gray-200"}`}>
        <div className={`flex items-center gap-2 rounded-xl border px-3 py-2
          ${dark ? "bg-[#151e2b] border-[#2a3a4e]" : "bg-gray-100 border-gray-300"}`}>
          <input
            className={`flex-1 bg-transparent text-sm outline-none placeholder:text-gray-500
              ${dark ? "text-gray-200" : "text-gray-700"}`}
            placeholder="Escribe tu mensaje..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !e.shiftKey && send()}
          />
          <button onClick={() => fileRef.current?.click()}
            className={`p-1.5 rounded-lg transition-colors ${dark ? "hover:bg-white/10 text-gray-500" : "hover:bg-gray-200 text-gray-400"}`}>
            <Paperclip size={16} />
          </button>
          <input ref={fileRef} type="file" className="hidden" multiple />
          <button onClick={send}
            className="w-8 h-8 rounded-lg bg-[#6BBBAE] hover:bg-[#5aaa9d] flex items-center justify-center transition-colors">
            <Send size={14} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ResourcesPanel({ dark }) {
  const [docPage, setDocPage] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <aside className={`flex flex-col rounded-2xl border overflow-hidden
      ${dark ? "bg-[#1a2332] border-[#2a3a4e]" : "bg-white border-gray-200"}`}
      style={{ width: 280, minWidth: 240 }}>

      {/* Doc Viewer */}
      <div className="p-4 border-b border-[#2a3a4e]/50">
        <h2 className={`text-xs font-bold tracking-widest mb-3 uppercase
          ${dark ? "text-[#6BBBAE]" : "text-[#1a6e64]"}`}>
          Previsualización del Documento
        </h2>
        <div className={`rounded-xl overflow-hidden border aspect-[3/4] flex items-center justify-center relative
          ${dark ? "bg-[#0f1720] border-[#2a3a4e]" : "bg-gray-100 border-gray-200"}`}>
          <div className="text-center p-4">
            <div className="w-16 h-20 mx-auto mb-3 rounded bg-white shadow-lg flex flex-col overflow-hidden">
              <div className="h-2 bg-[#1a3a5c]" />
              <div className="flex-1 p-1.5 space-y-1">
                {[70,50,60,40,55,45,50].map((w,i) => (
                  <div key={i} className="h-0.5 rounded bg-gray-300" style={{ width: `${w}%` }} />
                ))}
              </div>
            </div>
            <p className={`text-[11px] font-semibold ${dark ? "text-gray-300" : "text-gray-600"}`}>
              {FILES[docPage]?.name.replace(/_/g, " ")}
            </p>
          </div>
          <div className={`absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2
            ${dark ? "bg-[#151e2b]/80" : "bg-white/80"} backdrop-blur-sm`}>
            <button onClick={() => setDocPage(p => Math.max(0, p-1))}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition
                ${dark ? "hover:bg-white/10 text-gray-400" : "hover:bg-gray-200 text-gray-500"}`}>
              <ChevronLeft size={14} />
            </button>
            <span className={`text-[10px] ${dark ? "text-gray-500" : "text-gray-400"}`}>
              {docPage + 1} de {FILES.length}
            </span>
            <button onClick={() => setDocPage(p => Math.min(FILES.length-1, p+1))}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition
                ${dark ? "hover:bg-white/10 text-gray-400" : "hover:bg-gray-200 text-gray-500"}`}>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Files */}
      <div className="p-4 flex-1 overflow-y-auto">
        <h2 className={`text-xs font-bold tracking-widest mb-3 uppercase
          ${dark ? "text-[#6BBBAE]" : "text-[#1a6e64]"}`}>
          Archivos para Descargar
        </h2>
        <ul className="space-y-2">
          {FILES.map(f => (
            <li key={f.id} className={`flex items-center gap-2 rounded-xl p-2.5 border
              ${dark ? "bg-[#151e2b] border-[#2a3a4e]" : "bg-gray-50 border-gray-200"}`}>
              <FileIcon type={f.type} />
              <span className={`flex-1 text-[11px] font-medium truncate min-w-0
                ${dark ? "text-gray-300" : "text-gray-600"}`}>
                {f.name}
              </span>
              <div className="flex gap-1 shrink-0">
                <button className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition
                  ${dark ? "bg-white/5 hover:bg-white/10 text-gray-400" : "bg-gray-200 hover:bg-gray-300 text-gray-600"}`}>
                  <Eye size={10} /> Ver
                </button>
                <button className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium
                  bg-[#6BBBAE]/20 hover:bg-[#6BBBAE]/30 text-[#6BBBAE] transition">
                  <Download size={10} /> Desc
                </button>
              </div>
            </li>
          ))}
        </ul>

        {/* More Files Dropdown */}
        <div className="mt-3 relative">
          <p className={`text-[10px] font-bold tracking-widest uppercase mb-2
            ${dark ? "text-gray-600" : "text-gray-400"}`}>Más Archivos</p>
          <button onClick={() => setMoreOpen(o => !o)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-sm transition
              ${dark ? "bg-[#151e2b] border-[#2a3a4e] text-gray-400 hover:border-[#6BBBAE]/40"
                     : "bg-gray-50 border-gray-200 text-gray-500 hover:border-[#6BBBAE]"}`}>
            <span className="text-[12px]">Seleccione para ver/descargar</span>
            <ChevronDown size={14} className={`transition-transform ${moreOpen ? "rotate-180" : ""}`} />
          </button>
          {moreOpen && (
            <div className={`mt-1 rounded-xl border shadow-xl overflow-hidden z-10
              ${dark ? "bg-[#1a2332] border-[#2a3a4e]" : "bg-white border-gray-200"}`}>
              {MORE_FILES.map((f, i) => (
                <div key={i} className={`flex items-center gap-2 px-3 py-2 text-[12px] transition
                  ${dark ? "hover:bg-white/5 text-gray-300 border-b border-[#2a3a4e] last:border-0"
                          : "hover:bg-gray-50 text-gray-600 border-b border-gray-100 last:border-0"}`}>
                  <FileText size={11} className="text-[#6BBBAE] shrink-0" />
                  <span className="flex-1 truncate">{f}</span>
                  <div className="flex gap-1">
                    <button className={`px-1.5 py-0.5 rounded text-[10px] transition
                      ${dark ? "bg-white/5 hover:bg-white/10 text-gray-500" : "bg-gray-100 hover:bg-gray-200 text-gray-500"}`}>
                      <Eye size={9} />
                    </button>
                    <button className="px-1.5 py-0.5 rounded text-[10px] bg-[#6BBBAE]/20 hover:bg-[#6BBBAE]/30 text-[#6BBBAE] transition">
                      <Download size={9} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

// ─── Root ────────────────────────────────────────────────────────────────────
export default function App() {
  const [dark, setDark] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState(AGENTS[0]);

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300
      ${dark ? "bg-[#0f1720]" : "bg-slate-100"}`}
      style={{ fontFamily: "'DM Sans', 'Segoe UI', sans-serif" }}>

      {/* Top Bar */}
      <header className={`px-6 py-3 border-b flex items-center gap-3
        ${dark ? "bg-[#0d1520] border-[#1e2d3f]" : "bg-white border-gray-200"}`}>
        <div className="w-8 h-8 rounded-lg bg-[#6BBBAE]/20 flex items-center justify-center">
          <GraduationCap size={17} className="text-[#6BBBAE]" />
        </div>
        <div>
          <h1 className={`text-sm font-bold tracking-wide ${dark ? "text-white" : "text-gray-800"}`}>
            FCPN · UMSA
          </h1>
          <p className={`text-[10px] tracking-widest uppercase ${dark ? "text-gray-600" : "text-gray-400"}`}>
            Sistema de Asistencia Académica
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Wifi size={13} className="text-emerald-400" />
          <span className={`text-[11px] ${dark ? "text-gray-500" : "text-gray-400"}`}>Conectado</span>
        </div>
      </header>

      {/* Main Layout */}
      <main className="flex-1 flex gap-4 p-4 overflow-hidden" style={{ height: "calc(100vh - 53px)" }}>
        <AgentsPanel dark={dark} selected={selectedAgent} onSelect={setSelectedAgent} onToggleDark={() => setDark(d => !d)} />
        <ChatPanel dark={dark} agent={selectedAgent} />
        <ResourcesPanel dark={dark} />
      </main>
    </div>
  );
}
