import { HelpCircle, Bug, ExternalLink, Phone, MessageCircle, MessageSquare } from "lucide-react";

// ── Icono de canal por color ──────────────────────────────────────────────────
const CHANNEL_ICONS = { Phone, MessageCircle, MessageSquare };

function SectionLabel({ children }) {
  return (
    <p className="text-[9px] font-extrabold tracking-[0.14em] uppercase text-navy-400 dark:text-navy-300 opacity-50 px-1 mb-2">
      {children}
    </p>
  );
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl">
      <div className="w-8 h-8 rounded-xl bg-cream-200 dark:bg-navy-700 animate-pulse shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-2.5 w-3/4 rounded-full bg-cream-200 dark:bg-navy-700 animate-pulse" />
        <div className="h-2 w-1/2 rounded-full bg-cream-200 dark:bg-navy-700 animate-pulse" />
      </div>
    </div>
  );
}

export default function Sidebar({ agents, channels, selectedAgent, onSelectAgent, loading, error, mobile = false }) {
  return (
    <aside className={[
      "flex flex-col overflow-hidden",
      "bg-white dark:bg-navy-800",
      mobile
        ? "w-full h-full rounded-2xl border border-cream-300 dark:border-navy-650 shadow-card-light dark:shadow-card-dark"
        : "w-60 xl:w-64 h-full border-r border-cream-300 dark:border-navy-650",
    ].join(" ")}>

      {/* Agentes */}
      <div className="p-3 border-b border-cream-200 dark:border-navy-650 shrink-0">
        <SectionLabel>Agentes de la Facultad</SectionLabel>

        {error && (
          <p className="text-[11px] text-umsa-red px-2 py-2">
            No se pudo conectar con el servidor.
          </p>
        )}

        <ul className="space-y-0.5">
          {loading
            ? [1, 2, 3].map(i => <li key={i}><SkeletonRow /></li>)
            : agents.map(a => {
                const active = selectedAgent?.id === a.id;
                return (
                  <li key={a.id}>
                    <button
                      onClick={() => onSelectAgent(a)}
                      className={[
                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200 group",
                        active
                          ? "bg-teal-500/10 dark:bg-teal-500/10 text-teal-700 dark:text-teal-400 ring-1 ring-teal-500/20"
                          : "text-navy-700 dark:text-navy-300 hover:bg-cream-100 dark:hover:bg-navy-750",
                      ].join(" ")}
                    >
                      <div className={[
                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                        active ? "bg-teal-500/15" : "bg-cream-100 dark:bg-navy-700 group-hover:bg-cream-200 dark:group-hover:bg-navy-650",
                      ].join(" ")}>
                        <a.Icon size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-bold truncate leading-snug">{a.name}</p>
                        <p className={["text-[10px] truncate", active ? "text-teal-600/70 dark:text-teal-400/70" : "text-navy-400 dark:text-navy-400 opacity-60"].join(" ")}>
                          {a.role || a.description?.slice(0, 30) + "…"}
                        </p>
                      </div>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    </button>
                  </li>
                );
              })
          }
        </ul>
      </div>

      {/* Canales */}
      <div className="p-3 flex-1 overflow-y-auto">
        <SectionLabel>Canales de Comunicación</SectionLabel>
        <ul className="space-y-0.5">
          {channels.map(c => (
            <li key={c.id}>
              <a
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left
                  transition-all duration-200 group
                  text-navy-700 dark:text-navy-300
                  hover:bg-cream-100 dark:hover:bg-navy-750"
              >
                <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: c.color + "22" }}>
                  <MessageSquare size={13} style={{ color: c.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold truncate">{c.name}</p>
                  <p className="text-[10px] truncate text-navy-400 dark:text-navy-400 opacity-60">{c.sub}</p>
                </div>
                {c.online
                  ? <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  : <ExternalLink size={11} className="shrink-0 text-navy-300 dark:text-navy-500 opacity-0 group-hover:opacity-60 transition-opacity" />
                }
              </a>
            </li>
          ))}
        </ul>
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-cream-200 dark:border-navy-650 shrink-0">
        <div className="flex gap-2">
          {[
            { Icon: HelpCircle, label: "Ayuda / FAQ" },
            { Icon: Bug,        label: "Reportar bug" },
          ].map(({ Icon, label }) => (
            <button key={label}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-semibold
                bg-cream-100 dark:bg-navy-750 text-navy-500 dark:text-navy-300
                hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
                border border-transparent hover:border-teal-500/20 transition-all duration-200">
              <Icon size={13} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}