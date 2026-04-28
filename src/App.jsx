import { useState, useEffect } from "react";
import { GraduationCap, ClipboardList, Monitor, Files, MessageSquare } from "lucide-react";
import Sidebar        from "./components/Sidebar";
import ChatPanel      from "./components/ChatPanel";
import ResourcesPanel from "./components/ResourcesPanel";
import { agentsApi }  from "./services/api";

// ── Mapa de ícono por tipo de agente (backend devuelve: "general"|"tramites"|"soporte")
const ICON_MAP = {
  general:  GraduationCap,
  tramites: ClipboardList,
  soporte:  Monitor,
};

const CHANNELS = [
  { id: 1, name: "Soporte WhatsApp",    sub: "Gratuito · Online",       color: "#25D366", online: true,  href: "https://wa.me/59179000000" },
  { id: 2, name: "Canal Telegram",      sub: "Actualizado: hace 5 min", color: "#229ED9", online: false, href: "https://t.me/fcpn_umsa" },
  { id: 3, name: "Página de Facebook",  sub: "Página Oficial FCPN",     color: "#1877F2", online: false, href: "https://facebook.com/fcpn.umsa" },
  { id: 4, name: "Consultas por Correo",sub: "Resp. aprox. 1 hora",     color: "#C9A84C", online: false, href: "mailto:info@fcpn.umsa.bo" },
];

const TABS = [
  { id: "agents",    label: "Agentes",    Icon: GraduationCap },
  { id: "chat",      label: "Chat",       Icon: MessageSquare },
  { id: "resources", label: "Documentos", Icon: Files         },
];

export default function App() {
  const [dark, setDark]             = useState(true);
  const [agents, setAgents]         = useState([]);
  const [agentsLoading, setLoading] = useState(true);
  const [agentsError, setError]     = useState(null);
  const [selectedAgent, setAgent]   = useState(null);
  const [mobileView, setMobileView] = useState("chat");
  const [showResources, setShowRes] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    agentsApi.list()
      .then(({ agents: list }) => {
        if (cancelled) return;
        const enriched = list.map(a => ({ ...a, Icon: ICON_MAP[a.type] ?? GraduationCap }));
        setAgents(enriched);
        setAgent(enriched[0] ?? null);
      })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const selectAgent = (a) => { setAgent(a); setMobileView("chat"); };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-cream-200 dark:bg-navy-900 transition-colors duration-300 font-sans">

      {/* Header */}
      <header className="h-14 shrink-0 flex items-center gap-3 px-4 md:px-5 z-30
        border-b border-cream-300 dark:border-navy-650
        bg-white/95 dark:bg-navy-850/95 backdrop-blur-sm shadow-header">
        <div className="w-8 h-8 rounded-xl bg-teal-500/10 ring-1 ring-teal-500/25 flex items-center justify-center shrink-0">
          <GraduationCap size={16} className="text-teal-500" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-navy-800 dark:text-white leading-none">FCPN · UMSA</p>
          <p className="text-[9px] tracking-[0.14em] uppercase text-navy-400 dark:text-navy-300 opacity-60 mt-0.5 leading-none">
            Sistema de Asistencia Académica
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setShowRes(r => !r)}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold
              bg-cream-100 dark:bg-navy-750 text-navy-400 dark:text-navy-300
              hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
              border border-transparent hover:border-teal-500/25 transition-all duration-200"
          >
            <Files size={13} />
            <span>{showResources ? "Ocultar docs" : "Ver documentos"}</span>
          </button>
          <button
            onClick={() => setDark(d => !d)}
            title={dark ? "Modo claro" : "Modo oscuro"}
            className="p-2 rounded-lg text-navy-400 dark:text-navy-300 bg-cream-100 dark:bg-navy-750
              hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
              border border-transparent hover:border-teal-500/25 transition-all duration-200"
          >
            {dark
              ? <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
              : <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            }
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="hidden md:flex shrink-0">
          <Sidebar agents={agents} channels={CHANNELS} selectedAgent={selectedAgent} onSelectAgent={selectAgent} loading={agentsLoading} error={agentsError} />
        </div>
        <div className="flex flex-1 gap-3 p-3 overflow-hidden min-w-0">
          {/* Mobile agents */}
          <div className={`flex-col flex-1 min-w-0 md:hidden ${mobileView === "agents" ? "flex" : "hidden"}`}>
            <Sidebar agents={agents} channels={CHANNELS} selectedAgent={selectedAgent} onSelectAgent={selectAgent} loading={agentsLoading} error={agentsError} mobile />
          </div>
          {/* Chat */}
          <div className={`flex-col flex-1 min-w-0 ${mobileView === "chat" ? "flex" : "hidden"} md:flex`}>
            {selectedAgent
              ? <ChatPanel key={selectedAgent.id} agent={selectedAgent} />
              : <EmptyState loading={agentsLoading} error={agentsError} />
            }
          </div>
          {/* Resources */}
          <div className={`flex-col w-full md:w-72 xl:w-80 shrink-0
            ${mobileView === "resources" ? "flex" : "hidden"}
            ${showResources ? "lg:flex" : "lg:hidden"}`}>
            <ResourcesPanel />
          </div>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden shrink-0 flex border-t border-cream-300 dark:border-navy-650 bg-white dark:bg-navy-850">
        {TABS.map(tab => {
          const active = mobileView === tab.id;
          return (
            <button key={tab.id} onClick={() => setMobileView(tab.id)}
              className={`relative flex-1 flex flex-col items-center gap-1 pt-3 pb-4 transition-all duration-200
                ${active ? "text-teal-500" : "text-navy-400 dark:text-navy-400 opacity-50"}`}>
              {active && <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-teal-500" />}
              <tab.Icon size={18} strokeWidth={active ? 2.5 : 1.75} />
              <span className="text-[9px] font-bold tracking-wider uppercase">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function EmptyState({ loading, error }) {
  return (
    <div className="flex flex-1 items-center justify-center rounded-2xl border border-cream-300 dark:border-navy-650 bg-white dark:bg-navy-800">
      <div className="text-center px-6">
        <GraduationCap size={32} className="mx-auto text-teal-500/40 mb-3" />
        <p className="text-sm font-semibold text-navy-400">
          {error ? `Error: ${error}` : loading ? "Cargando agentes…" : "Selecciona un agente para comenzar"}
        </p>
        {error && <p className="text-xs mt-1 text-navy-400 opacity-60">Verifica que el backend esté corriendo en localhost:8000</p>}
      </div>
    </div>
  );
}