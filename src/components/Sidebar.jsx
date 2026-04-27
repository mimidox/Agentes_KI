import { HelpCircle, Bug, ChevronRight, ExternalLink } from "lucide-react";

// ── Sub-components ────────────────────────────────────────────────────────────
function SectionLabel({ children }) {
  return (
    <p className="text-[9px] font-extrabold tracking-[0.14em] uppercase
      text-navy-400 dark:text-navy-300 opacity-50 px-1 mb-2">
      {children}
    </p>
  );
}

function FooterBtn({ icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl
        text-[11px] font-semibold text-navy-500 dark:text-navy-300
        bg-cream-100 dark:bg-navy-750
        hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
        border border-transparent hover:border-teal-500/20
        transition-all duration-200"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
export default function Sidebar({
  agents,
  channels,
  selectedAgent,
  onSelectAgent,
  mobile = false,
}) {
  return (
    <aside
      className={[
        "flex flex-col overflow-hidden",
        "bg-white dark:bg-navy-800",
        mobile
          // Mobile: full-width card inside the content area
          ? "w-full h-full rounded-2xl border border-cream-300 dark:border-navy-650 shadow-card-light dark:shadow-card-dark"
          // Desktop: full-height side panel
          : "w-60 xl:w-64 h-full border-r border-cream-300 dark:border-navy-650",
      ].join(" ")}
    >
      {/* ── Agents ───────────────────────────────────────────────────────── */}
      <div className="p-3 border-b border-cream-200 dark:border-navy-650 shrink-0">
        <SectionLabel>Agentes de la Facultad</SectionLabel>

        <ul className="space-y-0.5">
          {agents.map(a => {
            const active = selectedAgent?.id === a.id;
            return (
              <li key={a.id}>
                <button
                  onClick={() => onSelectAgent(a)}
                  className={[
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left",
                    "transition-all duration-200 group",
                    active
                      ? "bg-teal-500/10 dark:bg-teal-500/10 text-teal-700 dark:text-teal-400 ring-1 ring-teal-500/20"
                      : "text-navy-700 dark:text-navy-300 hover:bg-cream-100 dark:hover:bg-navy-750",
                  ].join(" ")}
                >
                  {/* Icon bubble */}
                  <div className={[
                    "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                    active
                      ? "bg-teal-500/15 dark:bg-teal-500/15"
                      : "bg-cream-100 dark:bg-navy-700 group-hover:bg-cream-200 dark:group-hover:bg-navy-650",
                  ].join(" ")}>
                    <a.Icon size={14} />
                  </div>

                  {/* Labels */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold truncate leading-snug">{a.name}</p>
                    <p className={[
                      "text-[10px] truncate",
                      active
                        ? "text-teal-600/70 dark:text-teal-400/70"
                        : "text-navy-400 dark:text-navy-400 opacity-60",
                    ].join(" ")}>
                      {a.role}
                    </p>
                  </div>

                  {/* Online dot */}
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* ── Channels ─────────────────────────────────────────────────────── */}
      <div className="p-3 flex-1 overflow-y-auto">
        <SectionLabel>Canales de Comunicación</SectionLabel>

        <ul className="space-y-0.5">
          {channels.map(c => (
            <li key={c.id}>
              <button
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left
                  transition-all duration-200 group
                  text-navy-700 dark:text-navy-300
                  hover:bg-cream-100 dark:hover:bg-navy-750"
              >
                {/* Colored icon bubble */}
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: c.color + "22" }}
                >
                  <c.Icon size={13} style={{ color: c.color }} />
                </div>

                {/* Labels */}
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold truncate">{c.name}</p>
                  <p className="text-[10px] truncate text-navy-400 dark:text-navy-400 opacity-60">{c.sub}</p>
                </div>

                {c.online
                  ? <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  : <ExternalLink
                      size={11}
                      className="shrink-0 text-navy-300 dark:text-navy-500 opacity-0 group-hover:opacity-60 transition-opacity"
                    />
                }
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <div className="p-3 border-t border-cream-200 dark:border-navy-650 shrink-0">
        <div className="flex gap-2">
          <FooterBtn icon={<HelpCircle size={13} />} label="Ayuda / FAQ" />
          <FooterBtn icon={<Bug size={13} />}        label="Reportar bug" />
        </div>
      </div>
    </aside>
  );
}