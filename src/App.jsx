import { useState, useEffect } from "react";
import {
  GraduationCap, ClipboardList, Monitor,
  Phone, MessageCircle, MessageSquare,
  Sun, Moon, Files, Wifi,
} from "lucide-react";
import Sidebar   from "./components/Sidebar";
import ChatPanel from "./components/ChatPanel";
import ResourcesPanel from "./components/ResourcesPanel";

// ── Static data ──────────────────────────────────────────────────────────────
export const AGENTS = [
  { id: 1, name: "Asistente General FCPN", role: "Información general",  Icon: GraduationCap },
  { id: 2, name: "Trámites Académicos",    role: "Gestión de trámites",   Icon: ClipboardList  },
  { id: 3, name: "Soporte Técnico",        role: "Ayuda técnica",         Icon: Monitor        },
];

export const CHANNELS = [
  { id: 1, name: "Soporte WhatsApp",    sub: "Gratuito · Online",        Icon: Phone,          color: "#25D366", online: true },
  { id: 2, name: "Canal Telegram",      sub: "Actualizado: hace 5 min",  Icon: MessageCircle,  color: "#229ED9" },
  { id: 3, name: "Página de Facebook",  sub: "Página Oficial FCPN",      Icon: MessageSquare,  color: "#1877F2" },
  { id: 4, name: "Consultas por Correo",sub: "Resp. aprox. 1 hora",      Icon: MessageSquare,  color: "#C9A84C" },
];

export const FILES = [
  { id: 1, name: "Guia_de_Inscripciones_2024.pdf",  type: "pdf" },
  { id: 2, name: "Formulario_001_Inscripcion.docx", type: "doc" },
  { id: 3, name: "Calendario_Académico_2024.pdf",   type: "pdf" },
  { id: 4, name: "Reglamento_Academico.pdf",         type: "pdf" },
  { id: 5, name: "Plan_de_Estudios_2024.pdf",        type: "pdf" },
  { id: 6, name: "Contactos_Docentes.xlsx",          type: "xls" },
];

// ── Root component ───────────────────────────────────────────────────────────
export default function App() {
  const [dark, setDark] = useState(true);
  const [agent, setAgent] = useState(AGENTS[0]);

  // Mobile: one panel visible at a time
  const [mobileView, setMobileView] = useState("chat"); // "agents" | "chat" | "resources"

  // Desktop: toggle resources panel
  const [showResources, setShowResources] = useState(true);

  // Apply dark class to <html> so dark: variants work throughout
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const selectAgent = (a) => {
    setAgent(a);
    setMobileView("chat"); // auto-navigate to chat on mobile
  };

  // ── Bottom nav tabs definition ────────────────────────────────────────────
  const TABS = [
    { id: "agents",    label: "Agentes",    Icon: GraduationCap },
    { id: "chat",      label: "Chat",       Icon: MessageSquare },
    { id: "resources", label: "Documentos", Icon: Files         },
  ];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-cream-200 dark:bg-navy-900 transition-colors duration-300 font-sans">

      {/* ══ Header ══════════════════════════════════════════════════════════ */}
      <header className="h-14 shrink-0 flex items-center gap-3 px-4 md:px-5 z-30
        border-b border-cream-300 dark:border-navy-650
        bg-white/95 dark:bg-navy-850/95 backdrop-blur-sm shadow-header">

        {/* Logo */}
        <div className="w-8 h-8 rounded-xl bg-teal-500/10 ring-1 ring-teal-500/25 flex items-center justify-center shrink-0">
          <GraduationCap size={16} className="text-teal-500" />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-bold text-navy-800 dark:text-white leading-none">FCPN · UMSA</p>
          <p className="text-[9px] tracking-[0.14em] uppercase text-navy-400 dark:text-navy-300 opacity-60 mt-0.5 leading-none">
            Sistema de Asistencia Académica
          </p>
        </div>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-2">
          {/* Status pill */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg
            bg-cream-100 dark:bg-navy-750 text-[11px] font-semibold">
            <Wifi size={10} className="text-emerald-400" />
            <span className="text-emerald-500">Conectado</span>
          </div>

          {/* Toggle resources – desktop only */}
          <button
            onClick={() => setShowResources(r => !r)}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold
              bg-cream-100 dark:bg-navy-750 text-navy-400 dark:text-navy-300
              hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
              border border-transparent hover:border-teal-500/25 transition-all duration-200"
          >
            <Files size={13} />
            <span>{showResources ? "Ocultar docs" : "Ver documentos"}</span>
          </button>

          {/* Dark mode toggle */}
          <button
            onClick={() => setDark(d => !d)}
            title={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="p-2 rounded-lg text-navy-400 dark:text-navy-300
              bg-cream-100 dark:bg-navy-750
              hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
              border border-transparent hover:border-teal-500/25 transition-all duration-200"
          >
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* ══ Body ═══════════════════════════════════════════════════════════ */}
      <div className="flex flex-1 overflow-hidden">

        {/* Desktop sidebar – always visible on md+ */}
        <div className="hidden md:flex flex-col shrink-0">
          <Sidebar
            agents={AGENTS}
            channels={CHANNELS}
            selectedAgent={agent}
            onSelectAgent={selectAgent}
          />
        </div>

        {/* Content area */}
        <div className="flex flex-1 gap-3 p-3 overflow-hidden min-w-0">

          {/* ── Mobile: Agents view ────────────────────────────── */}
          <div className={`flex-col flex-1 min-w-0 md:hidden
            ${mobileView === "agents" ? "flex" : "hidden"}`}>
            <Sidebar
              agents={AGENTS}
              channels={CHANNELS}
              selectedAgent={agent}
              onSelectAgent={selectAgent}
              mobile
            />
          </div>

          {/* ── Chat panel ─────────────────────────────────────── */}
          {/*   mobile: only when mobileView=chat                  */}
          {/*   desktop: always visible (md:flex)                   */}
          <div className={`flex-col flex-1 min-w-0
            ${mobileView === "chat" ? "flex" : "hidden"}
            md:flex`}>
            {/* key={agent.id} remounts the component on agent change → triggers animate-fade-up */}
            <ChatPanel key={agent.id} agent={agent} />
          </div>

          {/* ── Resources panel ────────────────────────────────── */}
          {/*   mobile: only when mobileView=resources             */}
          {/*   lg+: based on showResources toggle                  */}
          <div className={`flex-col w-full md:w-72 xl:w-80 shrink-0
            ${mobileView === "resources" ? "flex" : "hidden"}
            ${showResources ? "lg:flex" : "lg:hidden"}`}>
            <ResourcesPanel files={FILES} />
          </div>

        </div>
      </div>

      {/* ══ Mobile bottom navigation ════════════════════════════════════════ */}
      <nav className="md:hidden shrink-0 flex
        border-t border-cream-300 dark:border-navy-650
        bg-white dark:bg-navy-850">
        {TABS.map(tab => {
          const active = mobileView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setMobileView(tab.id)}
              className={`relative flex-1 flex flex-col items-center gap-1 pt-3 pb-4 transition-all duration-200
                ${active
                  ? "text-teal-500"
                  : "text-navy-400 dark:text-navy-400 opacity-50 hover:opacity-80"
                }`}
            >
              {/* Active indicator bar at top */}
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-teal-500" />
              )}
              <tab.Icon size={18} strokeWidth={active ? 2.5 : 1.75} />
              <span className="text-[9px] font-bold tracking-wider uppercase">{tab.label}</span>
            </button>
          );
        })}
      </nav>

    </div>
  );
}