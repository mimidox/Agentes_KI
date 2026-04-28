import { useState, useRef, useEffect, useCallback } from "react";
import { Bot, User, FileText, Send, Paperclip, AlertCircle, RefreshCw } from "lucide-react";
import { chatApi } from "../services/api";

// ── Markdown renderer simple (negrita, listas, tablas) ───────────────────────
function renderMd(text) {
  if (!text) return "";
  const lines = text.split("\n");
  let html = "";
  let inList = false;
  let inTable = false;
  let tableHeader = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Detectar tabla (líneas que empiezan con |)
    if (line.trim().startsWith("|")) {
      // Línea separadora de tabla (|---|---|)
      if (/^\|[\s\-|:]+\|$/.test(line.trim())) {
        tableHeader = false;
        continue;
      }
      if (!inTable) {
        if (inList) { html += "</ul>"; inList = false; }
        html += '<div class="overflow-x-auto my-2"><table class="w-full text-[12px] border-collapse">';
        inTable = true;
        tableHeader = true;
      }
      const cells = line.split("|").filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      const tag = tableHeader ? "th" : "td";
      const rowClass = tableHeader
        ? 'class="border border-cream-300 dark:border-navy-600 bg-cream-100 dark:bg-navy-750 px-3 py-1.5 font-bold text-left"'
        : 'class="border border-cream-300 dark:border-navy-600 px-3 py-1.5"';
      html += `<tr>${cells.map(c => `<${tag} ${rowClass}>${inline(c.trim())}</${tag}>`).join("")}</tr>`;
      if (tableHeader) tableHeader = false;
      continue;
    } else if (inTable) {
      html += "</table></div>";
      inTable = false;
    }

    // Listas numeradas y con viñetas
    const listMatch = line.match(/^(\d+\.\s|\*\s|-\s)(.+)/);
    if (listMatch) {
      if (!inList) { html += '<ul class="list-disc list-inside space-y-0.5 my-1 pl-1">'; inList = true; }
      html += `<li>${inline(listMatch[2])}</li>`;
      continue;
    } else if (inList) {
      html += "</ul>"; inList = false;
    }

    // Línea vacía
    if (!line.trim()) { html += "<br/>"; continue; }

    html += `<p class="mb-1">${inline(line)}</p>`;
  }
  if (inList)  html += "</ul>";
  if (inTable) html += "</table></div>";
  return html;
}

function inline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g,   "<em>$1</em>")
    .replace(/`(.+?)`/g,     '<code class="bg-cream-100 dark:bg-navy-700 px-1 rounded text-[11px] font-mono">$1</code>');
}

function nowTime() {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ── Componentes menores ───────────────────────────────────────────────────────
function Avatar({ isAgent }) {
  return (
    <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-1
      ${isAgent ? "bg-teal-500/10 ring-1 ring-teal-500/20" : "bg-teal-500/15"}`}>
      {isAgent ? <Bot size={12} className="text-teal-500" /> : <User size={12} className="text-teal-600 dark:text-teal-400" />}
    </div>
  );
}

function CitedChip({ doc }) {
  return (
    <div className="flex items-center gap-2 text-[11px] px-3 py-2 rounded-xl mt-2
      bg-white dark:bg-navy-750
      border border-cream-200 dark:border-navy-650
      shadow-card-light dark:shadow-none">
      <FileText size={12} className="text-teal-500 shrink-0" />
      <span className="text-navy-500 dark:text-navy-300 flex-1 min-w-0 truncate">
        Citado: <strong className="text-navy-800 dark:text-white font-semibold">{doc.title}</strong>
        {doc.page ? <span className="opacity-60"> · Pág. {doc.page}</span> : null}
      </span>
      {doc.excerpt && (
        <button
          title={doc.excerpt}
          className="ml-auto text-[10px] font-extrabold uppercase tracking-wider text-teal-600 dark:text-teal-400 hover:text-teal-500 transition-colors whitespace-nowrap">
          Ver →
        </button>
      )}
    </div>
  );
}

function FollowupPills({ followups, onSelect }) {
  if (!followups?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-2.5">
      {followups.map((q, i) => (
        <button
          key={i}
          onClick={() => onSelect(q)}
          className="text-[11px] font-medium px-3 py-1.5 rounded-full
            border border-teal-500/25 text-teal-700 dark:text-teal-400
            bg-teal-500/5 hover:bg-teal-500/15 hover:border-teal-500/50
            transition-all duration-150 active:scale-[0.97] text-left"
        >
          {q}
        </button>
      ))}
    </div>
  );
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl mx-4
      bg-umsa-red/10 border border-umsa-red/20 text-umsa-redSoft text-[12px]">
      <AlertCircle size={14} className="shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="flex items-center gap-1 font-semibold hover:underline">
          <RefreshCw size={11} /> Reintentar
        </button>
      )}
    </div>
  );
}

// ── ChatPanel ─────────────────────────────────────────────────────────────────
export default function ChatPanel({ agent }) {
  const [messages, setMessages]   = useState([]);
  const [input, setInput]         = useState("");
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const fileRef   = useRef();
  const bottomRef = useRef();
  const inputRef  = useRef();

  // Scroll al fondo en cada nuevo mensaje
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Mostrar mensaje de bienvenida del agente al montar
  useEffect(() => {
    if (agent?.onboarding?.welcome_message) {
      setMessages([{
        id: "welcome",
        role: "agent",
        text: agent.onboarding.welcome_message,
        cited: [],
        followups: agent.onboarding.suggested_questions ?? [],
        time: nowTime(),
      }]);
    }
  }, [agent]);

  const send = useCallback(async (text) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;

    setInput("");
    setError(null);

    // Mensaje del usuario en UI
    const userMsg = { id: Date.now(), role: "user", text: trimmed, time: nowTime() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    // Construir historial para el backend (últimos 20 mensajes, formato API)
    const historyForApi = messages
      .filter(m => m.id !== "welcome")
      .slice(-20)
      .map(m => ({
        role: m.role === "user" ? "user" : "agent",
        content: m.text,
        timestamp: new Date().toISOString(),
      }));
    historyForApi.push({ role: "user", content: trimmed, timestamp: new Date().toISOString() });

    try {
      const res = await chatApi.send({
        agent_id:   agent.id,
        message:    trimmed,
        history:    historyForApi,
        session_id: sessionId,
      });

      if (!sessionId && res.session_id) setSessionId(res.session_id);

      setMessages(prev => [...prev, {
        id:        Date.now() + 1,
        role:      "agent",
        text:      res.message,
        cited:     res.cited_documents ?? [],
        followups: res.suggested_followups ?? [],
        time:      nowTime(),
      }]);
    } catch (err) {
      setError(err.message ?? "Error al conectar con el servidor. Verifica que el backend esté corriendo.");
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [input, loading, messages, agent, sessionId]);

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="flex flex-col flex-1 rounded-2xl overflow-hidden animate-fade-up
      border border-cream-300 dark:border-navy-650
      bg-cream-50 dark:bg-navy-800
      shadow-card-light dark:shadow-card-dark">

      {/* Header */}
      <div className="px-4 py-3 shrink-0 flex items-center gap-3
        border-b border-cream-200 dark:border-navy-650 bg-white dark:bg-navy-800">
        <div className="w-9 h-9 rounded-xl bg-teal-500/10 ring-1 ring-teal-500/20 flex items-center justify-center shrink-0">
          <Bot size={16} className="text-teal-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-navy-800 dark:text-white leading-none truncate">
            {agent?.name ?? "Agente FCPN"}
          </p>
          <p className="text-[10px] text-navy-400 dark:text-navy-300 mt-0.5 leading-none">
            {agent?.description?.slice(0, 55)}{agent?.description?.length > 55 ? "…" : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] font-semibold text-emerald-500">En línea</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-cream-300 dark:bg-navy-650" />
          <span className="text-[10px] font-semibold text-navy-400 dark:text-navy-400 opacity-50 tracking-wide">Hoy</span>
          <div className="flex-1 h-px bg-cream-300 dark:bg-navy-650" />
        </div>

        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          return (
            <div key={msg.id} className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"} animate-fade-up`}
              style={{ animationDelay: `${Math.min(i * 0.04, 0.3)}s` }}>
              <Avatar isAgent={!isUser} />
              <div className={`max-w-[80%] flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                {!isUser && (
                  <p className="text-[10px] font-extrabold tracking-wide text-teal-600 dark:text-teal-400 mb-1 px-1">
                    {agent?.name ?? "Asistente FCPN"}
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
                {/* Documentos citados */}
                {!isUser && msg.cited?.length > 0 && (
                  <div className="w-full space-y-1">
                    {msg.cited.map((doc, di) => <CitedChip key={di} doc={doc} />)}
                  </div>
                )}
                {/* Followups */}
                {!isUser && (
                  <FollowupPills followups={msg.followups} onSelect={send} />
                )}
                {/* Timestamp */}
                <p className={`text-[10px] mt-1.5 px-1 text-navy-400 dark:text-navy-500 ${isUser ? "text-right" : ""}`}>
                  {msg.time}
                </p>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {loading && (
          <div className="flex items-end gap-2.5 animate-fade-up">
            <Avatar isAgent />
            <div className="bg-white dark:bg-navy-750 rounded-2xl rounded-tl-sm px-4 py-3
              border border-cream-200 dark:border-navy-650 shadow-card-light dark:shadow-none">
              <div className="flex gap-1.5 items-center h-4">
                {[0, 1, 2].map(i => (
                  <span key={i} className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-dot"
                    style={{ animationDelay: `${i * 0.22}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error banner */}
      {error && (
        <div className="px-3 pb-2 shrink-0">
          <ErrorBanner message={error} onRetry={() => { setError(null); }} />
        </div>
      )}

      {/* Input */}
      <div className="p-3 shrink-0 border-t border-cream-200 dark:border-navy-650 bg-white dark:bg-navy-800">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl
          border border-cream-300 dark:border-navy-650
          bg-cream-100 dark:bg-navy-750
          focus-within:border-teal-500/40 dark:focus-within:border-teal-500/40
          focus-within:ring-2 focus-within:ring-teal-500/10
          transition-all duration-200">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            disabled={loading}
            placeholder={loading ? "Procesando…" : "Escribe tu pregunta aquí…"}
            className="flex-1 bg-transparent text-sm outline-none
              text-navy-800 dark:text-navy-200
              placeholder:text-navy-400 dark:placeholder:text-navy-500
              disabled:opacity-50"
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="p-1.5 rounded-lg text-navy-400 dark:text-navy-400
              hover:text-teal-600 dark:hover:text-teal-400 hover:bg-teal-500/10 transition-all duration-200"
            title="Adjuntar archivo"
          >
            <Paperclip size={15} />
          </button>
          <input ref={fileRef} type="file" className="hidden" multiple />
          <button
            onClick={() => send()}
            disabled={!input.trim() || loading}
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0
              bg-teal-500 hover:bg-teal-600 disabled:opacity-40 disabled:cursor-not-allowed
              shadow-glow-teal active:scale-95 transition-all duration-200"
          >
            <Send size={14} className="text-white" />
          </button>
        </div>
        <p className="text-[9px] text-center mt-2 text-navy-400 dark:text-navy-500 tracking-wide">
          Las respuestas se basan en documentos académicos de la FCPN · Verifica información importante con la Facultad
        </p>
      </div>
    </div>
  );
}