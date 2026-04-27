import { useState, useRef, useEffect } from "react";
import { Bot, User, FileText, Send, Paperclip, AlertCircle } from "lucide-react";

// ── Initial demo messages ─────────────────────────────────────────────────────
const DEMO_MESSAGES = [
  {
    id: 1,
    role: "user",
    text: "Hola, ¿cuáles son los requisitos para la pre-inscripción de este semestre?",
    time: "10:32",
  },
  {
    id: 2,
    role: "agent",
    text: "¡Hola! De acuerdo con la **Guía de Inscripciones 2024**, los requisitos son:\n\n1) Formulario 001 debidamente llenado\n2) Fotocopia legalizada del título de bachiller\n3) Comprobante de pago de la matrícula\n\nHe citado el documento relevante para tu consulta a continuación.",
    cited: "Guía de Inscripciones 2024",
    time: "10:33",
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function renderMd(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br/>");
}

function nowTime() {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ── ChatPanel ─────────────────────────────────────────────────────────────────
export default function ChatPanel({ agent }) {
  const [messages, setMessages] = useState(DEMO_MESSAGES);
  const [input, setInput]       = useState("");
  const [typing, setTyping]     = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef  = useRef();
  const bottomRef = useRef();

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const send = () => {
    const text = input.trim();
    if (!text) return;

    setMessages(m => [...m, { id: Date.now(), role: "user", text, time: nowTime() }]);
    setInput("");
    setTyping(true);

    setTimeout(() => {
      setTyping(false);
      setMessages(m => [...m, {
        id: Date.now() + 1,
        role: "agent",
        text: "Gracias por tu consulta. Estoy procesando tu solicitud y te responderé con la información más actualizada disponible en nuestros registros académicos.",
        time: nowTime(),
      }]);
    }, 1900);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  // Drag-and-drop zone
  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    // Files would be handled here
  };

  return (
    <div
      className="flex flex-col flex-1 rounded-2xl overflow-hidden animate-fade-up
        border border-cream-300 dark:border-navy-650
        bg-cream-50 dark:bg-navy-800
        shadow-card-light dark:shadow-card-dark"
    >
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="px-4 py-3 shrink-0 flex items-center gap-3
        border-b border-cream-200 dark:border-navy-650
        bg-white dark:bg-navy-800">

        <div className="w-9 h-9 rounded-xl bg-teal-500/10 ring-1 ring-teal-500/20 flex items-center justify-center shrink-0">
          <Bot size={16} className="text-teal-500" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-navy-800 dark:text-white leading-none truncate">
            {agent?.name || "Asistente General FCPN"}
          </p>
          <p className="text-[10px] text-navy-400 dark:text-navy-300 mt-0.5 leading-none">
            {agent?.role || "Información general"}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] font-semibold text-emerald-500">En línea</span>
        </div>
      </div>

      {/* ── Messages ────────────────────────────────────────────────────── */}
      <div
        className={`flex-1 overflow-y-auto p-4 space-y-5 transition-colors
          ${dragOver ? "bg-teal-500/5" : ""}`}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        {/* Date divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-cream-300 dark:bg-navy-650" />
          <span className="text-[10px] font-semibold text-navy-400 dark:text-navy-400 opacity-50 tracking-wide">
            Hoy
          </span>
          <div className="flex-1 h-px bg-cream-300 dark:bg-navy-650" />
        </div>

        {messages.map((msg, i) => (
          <MessageRow key={msg.id} msg={msg} index={i} />
        ))}

        {/* Typing indicator */}
        {typing && (
          <div className="flex items-end gap-2.5 animate-fade-up">
            <Avatar isAgent />
            <div className="bg-white dark:bg-navy-750 rounded-2xl rounded-tl-sm px-4 py-3
              border border-cream-200 dark:border-navy-650 shadow-card-light dark:shadow-none">
              <div className="flex gap-1.5 items-center h-4">
                {[0, 1, 2].map(i => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-dot"
                    style={{ animationDelay: `${i * 0.22}s` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Drag-over overlay text */}
        {dragOver && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-teal-500/10 border-2 border-dashed border-teal-500/40 rounded-2xl px-8 py-6 text-center">
              <Paperclip className="mx-auto mb-2 text-teal-500" size={24} />
              <p className="text-sm font-semibold text-teal-600 dark:text-teal-400">Suelta el archivo aquí</p>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Input area ──────────────────────────────────────────────────── */}
      <div className="p-3 shrink-0 border-t border-cream-200 dark:border-navy-650 bg-white dark:bg-navy-800">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl
          border border-cream-300 dark:border-navy-650
          bg-cream-100 dark:bg-navy-750
          focus-within:border-teal-500/40 dark:focus-within:border-teal-500/40
          focus-within:ring-2 focus-within:ring-teal-500/10
          transition-all duration-200">

          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Escribe tu mensaje aquí…"
            className="flex-1 bg-transparent text-sm outline-none
              text-navy-800 dark:text-navy-200
              placeholder:text-navy-400 dark:placeholder:text-navy-500"
          />

          <button
            onClick={() => fileRef.current?.click()}
            className="p-1.5 rounded-lg text-navy-400 dark:text-navy-400
              hover:text-teal-600 dark:hover:text-teal-400
              hover:bg-teal-500/10 transition-all duration-200"
            title="Adjuntar archivo"
          >
            <Paperclip size={15} />
          </button>
          <input ref={fileRef} type="file" className="hidden" multiple />

          <button
            onClick={send}
            disabled={!input.trim()}
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0
              bg-teal-500 hover:bg-teal-600 disabled:opacity-40 disabled:cursor-not-allowed
              shadow-glow-teal active:scale-95 transition-all duration-200"
          >
            <Send size={14} className="text-white" />
          </button>
        </div>

        <p className="text-[9px] text-center mt-2 text-navy-400 dark:text-navy-500 tracking-wide">
          Las respuestas son generadas por IA · Verifica información importante con la Facultad
        </p>
      </div>
    </div>
  );
}

// ── MessageRow ────────────────────────────────────────────────────────────────
function MessageRow({ msg, index }) {
  const isUser = msg.role === "user";
  return (
    <div
      className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"} animate-fade-up`}
      style={{ animationDelay: `${index * 0.04}s` }}
    >
      <Avatar isAgent={!isUser} />

      <div className={`max-w-[78%] flex flex-col ${isUser ? "items-end" : "items-start"}`}>
        {/* Agent name label */}
        {!isUser && (
          <p className="text-[10px] font-extrabold tracking-wide text-teal-600 dark:text-teal-400 mb-1 px-1">
            Asistente FCPN
          </p>
        )}

        {/* Bubble */}
        <div
          className={[
            "rounded-2xl px-4 py-3 text-sm leading-relaxed",
            isUser
              ? "bg-teal-500 text-white rounded-tr-sm shadow-glow-teal"
              : "bg-white dark:bg-navy-750 text-navy-800 dark:text-navy-200 rounded-tl-sm border border-cream-200 dark:border-navy-650 shadow-card-light dark:shadow-none",
          ].join(" ")}
          dangerouslySetInnerHTML={{ __html: renderMd(msg.text) }}
        />

        {/* Cited document chip */}
        {msg.cited && (
          <div className="mt-2 flex items-center gap-2 text-[11px] px-3 py-2 rounded-xl
            bg-white dark:bg-navy-750
            border border-cream-200 dark:border-navy-650
            shadow-card-light dark:shadow-none">
            <FileText size={12} className="text-teal-500 shrink-0" />
            <span className="text-navy-500 dark:text-navy-300">
              Citado: <strong className="text-navy-800 dark:text-white font-semibold">{msg.cited}</strong>
            </span>
            <button className="ml-auto text-[10px] font-extrabold uppercase tracking-wider
              text-teal-600 dark:text-teal-400 hover:text-teal-500 transition-colors">
              Ver →
            </button>
          </div>
        )}

        {/* Timestamp */}
        <p className={`text-[10px] mt-1.5 px-1 text-navy-400 dark:text-navy-500 ${isUser ? "text-right" : ""}`}>
          {msg.time}
        </p>
      </div>
    </div>
  );
}

// ── Avatar ────────────────────────────────────────────────────────────────────
function Avatar({ isAgent }) {
  return (
    <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-1
      ${isAgent ? "bg-teal-500/10 ring-1 ring-teal-500/20" : "bg-teal-500/15"}`}>
      {isAgent
        ? <Bot size={12} className="text-teal-500" />
        : <User size={12} className="text-teal-600 dark:text-teal-400" />
      }
    </div>
  );
}