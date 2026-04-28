import { useState } from "react";
import { FileText, Download, Eye, ChevronLeft, ChevronRight, ChevronDown, Search, X } from "lucide-react";

const PREVIEW_FILES = [
  { id: 1, name: "Guia_de_Inscripciones_2024.pdf", type: "pdf" },
  { id: 2, name: "Formulario_001_Inscripcion.docx", type: "doc" },
  { id: 3, name: "Calendario_Académico_2024.pdf",  type: "pdf" },
];

// ── Sub-components ────────────────────────────────────────────────────────────
function SectionLabel({ children }) {
  return (
    <p className="text-[9px] font-extrabold tracking-[0.14em] uppercase
      text-navy-400 dark:text-navy-300 opacity-50 mb-2">
      {children}
    </p>
  );
}

function TypeBadge({ type }) {
  const palette = {
    pdf: "bg-red-500/10 text-red-500 border border-red-500/20",
    doc: "bg-blue-500/10 text-blue-500 border border-blue-500/20",
    xls: "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
  };
  return (
    <span className={`inline-block text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded ${palette[type] ?? palette.pdf}`}>
      {type}
    </span>
  );
}

function FileRow({ file, compact = false }) {
  return (
    <div className={`flex items-center gap-2.5 rounded-xl border transition-all duration-200 group
      ${compact ? "px-2.5 py-2" : "p-2.5"}
      border-cream-200 dark:border-navy-650
      bg-cream-50 dark:bg-navy-750
      hover:border-teal-500/25 hover:bg-teal-500/5 dark:hover:bg-teal-500/5`}>

      <FileText size={13} className="text-teal-500 shrink-0" />

      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold text-navy-700 dark:text-navy-300 truncate leading-snug">
          {file.name.replace(/_/g, " ")}
        </p>
        <TypeBadge type={file.type} />
      </div>

      {/* Actions – appear on hover */}
      <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <IconBtn icon={<Eye size={11} />} title="Ver" />
        <IconBtn icon={<Download size={11} />} title="Descargar" teal />
      </div>
    </div>
  );
}

function IconBtn({ icon, title, teal = false }) {
  return (
    <button
      title={title}
      className={[
        "w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200",
        teal
          ? "bg-teal-500/15 text-teal-500 hover:bg-teal-500/30"
          : "bg-cream-200 dark:bg-navy-700 text-navy-400 hover:text-navy-700 dark:hover:text-navy-200",
      ].join(" ")}
    >
      {icon}
    </button>
  );
}

function ActionBtn({ icon, label, primary = false, onClick }) {
  return (
    <button
      onClick={onClick}
      className={[
        "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-bold",
        "transition-all duration-200 active:scale-[0.97]",
        primary
          ? "bg-teal-500 hover:bg-teal-600 text-white shadow-glow-teal"
          : "bg-cream-100 dark:bg-navy-750 text-navy-600 dark:text-navy-300 border border-cream-200 dark:border-navy-650 hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400 hover:border-teal-500/25",
      ].join(" ")}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// ── ResourcesPanel ────────────────────────────────────────────────────────────
export default function ResourcesPanel({ files }) {
  const [page,     setPage]     = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [search,   setSearch]   = useState("");

  const mainFiles  = files.slice(0, 3);
  const extraFiles = files.slice(3);
  const filtered   = search
    ? extraFiles.filter(f => f.name.toLowerCase().includes(search.toLowerCase()))
    : extraFiles;

  const previewFile = PREVIEW_FILES[page];

  return (
    <aside className="flex flex-col h-full rounded-2xl overflow-hidden
      border border-cream-300 dark:border-navy-650
      bg-white dark:bg-navy-800
      shadow-card-light dark:shadow-card-dark">

      {/* ── Document preview ─────────────────────────────────────────────── */}
      <div className="p-3 border-b border-cream-200 dark:border-navy-650 shrink-0">
        <SectionLabel>Previsualización del Documento</SectionLabel>

        {/* Preview card */}
        <div className="rounded-xl overflow-hidden border border-cream-200 dark:border-navy-650
          bg-cream-100 dark:bg-navy-750 aspect-[4/3] relative">

          {/* Doc mockup */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 select-none">
            <div className="w-20 h-26 rounded-lg bg-white dark:bg-navy-700 flex flex-col overflow-hidden
              shadow-card-light dark:shadow-card-dark ring-1 ring-black/5 dark:ring-white/5">
              {/* Header stripe */}
              <div className="h-3 bg-gradient-to-r from-teal-600 to-teal-500 shrink-0" />
              {/* Lines */}
              <div className="flex-1 p-2 space-y-1.5">
                {[85, 70, 80, 55, 70, 50, 65, 45].map((w, i) => (
                  <div
                    key={i}
                    className="h-[3px] rounded-full bg-navy-200 dark:bg-navy-500"
                    style={{ width: `${w}%` }}
                  />
                ))}
              </div>
            </div>
            <p className="mt-3 text-[11px] font-semibold text-navy-600 dark:text-navy-300 text-center line-clamp-2 px-2">
              {previewFile?.name.replace(/_/g, " ")}
            </p>
          </div>

          {/* Page controls */}
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2
            bg-gradient-to-t from-cream-100 dark:from-navy-750 to-transparent">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="w-6 h-6 rounded-full bg-white dark:bg-navy-700 border border-cream-200 dark:border-navy-650
                flex items-center justify-center text-navy-400 hover:text-teal-500
                hover:border-teal-500/30 disabled:opacity-30 disabled:cursor-not-allowed
                shadow-card-light transition-all duration-200"
            >
              <ChevronLeft size={12} />
            </button>

            <div className="flex gap-1.5 items-center">
              {PREVIEW_FILES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i)}
                  className={`rounded-full transition-all duration-200
                    ${i === page
                      ? "w-4 h-1.5 bg-teal-500"
                      : "w-1.5 h-1.5 bg-navy-300 dark:bg-navy-500 hover:bg-teal-400"}`}
                />
              ))}
            </div>

            <button
              onClick={() => setPage(p => Math.min(PREVIEW_FILES.length - 1, p + 1))}
              disabled={page === PREVIEW_FILES.length - 1}
              className="w-6 h-6 rounded-full bg-white dark:bg-navy-700 border border-cream-200 dark:border-navy-650
                flex items-center justify-center text-navy-400 hover:text-teal-500
                hover:border-teal-500/30 disabled:opacity-30 disabled:cursor-not-allowed
                shadow-card-light transition-all duration-200"
            >
              <ChevronRight size={12} />
            </button>
          </div>
        </div>

        {/* Preview action buttons */}
        <div className="flex gap-2 mt-2.5">
          <ActionBtn icon={<Eye size={13} />}      label="Ver"       />
          <ActionBtn icon={<Download size={13} />} label="Descargar" primary />
        </div>
      </div>

      {/* ── File list ────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-3">
        <SectionLabel>Archivos para Descargar</SectionLabel>

        <ul className="space-y-2">
          {mainFiles.map(f => (
            <li key={f.id}>
              <FileRow file={f} />
            </li>
          ))}
        </ul>

        {/* ── More files dropdown ──────────────────────────────────────── */}
        {extraFiles.length > 0 && (
          <div className="mt-3">
            <button
              onClick={() => setMoreOpen(o => !o)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold
                bg-cream-100 dark:bg-navy-750
                text-navy-500 dark:text-navy-300
                border border-cream-200 dark:border-navy-650
                hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
                hover:border-teal-500/25 transition-all duration-200"
            >
              <span>
                {moreOpen ? "Ocultar archivos" : `${extraFiles.length} archivos más`}
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-300 ${moreOpen ? "rotate-180 text-teal-500" : ""}`}
              />
            </button>

            {moreOpen && (
              <div className="mt-2 space-y-2 animate-fade-up">
                {/* Search field */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl
                  border border-cream-200 dark:border-navy-650
                  bg-cream-50 dark:bg-navy-750
                  focus-within:border-teal-500/40 transition-all duration-200">
                  <Search size={11} className="text-navy-400 shrink-0" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Buscar archivo…"
                    className="flex-1 text-[11px] bg-transparent outline-none
                      text-navy-700 dark:text-navy-300
                      placeholder:text-navy-400 dark:placeholder:text-navy-500"
                  />
                  {search && (
                    <button onClick={() => setSearch("")} className="text-navy-400 hover:text-navy-600">
                      <X size={11} />
                    </button>
                  )}
                </div>

                {/* Results */}
                {filtered.length === 0 ? (
                  <p className="text-[11px] text-center text-navy-400 py-4">
                    No se encontraron archivos
                  </p>
                ) : (
                  filtered.map((f, i) => (
                    <FileRow key={i} file={f} compact />
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}