import { useState, useEffect } from "react";
import { FileText, Download, Eye, ChevronLeft, ChevronRight, ChevronDown, Search, X, AlertCircle, RefreshCw } from "lucide-react";
import { resourcesApi } from "../services/api";

// ── Helpers ───────────────────────────────────────────────────────────────────
function SectionLabel({ children }) {
  return (
    <p className="text-[9px] font-extrabold tracking-[0.14em] uppercase text-navy-400 dark:text-navy-300 opacity-50 mb-2">
      {children}
    </p>
  );
}

const TYPE_STYLE = {
  pdf:  "bg-red-500/10 text-red-500 border-red-500/20",
  docx: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  xlsx: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  image:"bg-purple-500/10 text-purple-500 border-purple-500/20",
};

function TypeBadge({ type }) {
  const style = TYPE_STYLE[type] ?? TYPE_STYLE.pdf;
  return (
    <span className={`inline-block text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded border ${style}`}>
      {type}
    </span>
  );
}

function SkeletonFile() {
  return (
    <div className="flex items-center gap-2.5 p-2.5 rounded-xl border border-cream-200 dark:border-navy-650 animate-pulse">
      <div className="w-5 h-5 rounded bg-cream-200 dark:bg-navy-700 shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-2.5 w-3/4 rounded bg-cream-200 dark:bg-navy-700" />
        <div className="h-2 w-1/3 rounded bg-cream-200 dark:bg-navy-700" />
      </div>
    </div>
  );
}

function FileRow({ file }) {
  const openInTab = (url) => window.open(url, "_blank", "noopener,noreferrer");
  const prettyName = (file.display_name || file.name).replace(/_/g, " ");

  return (
    <div className="flex items-center gap-2.5 p-2.5 rounded-xl border transition-all duration-200 group
      border-cream-200 dark:border-navy-650
      bg-cream-50 dark:bg-navy-750
      hover:border-teal-500/25 hover:bg-teal-500/5 dark:hover:bg-teal-500/5">
      <FileText size={13} className="text-teal-500 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold text-navy-700 dark:text-navy-300 truncate leading-snug" title={prettyName}>
          {prettyName}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <TypeBadge type={file.file_type ?? file.type} />
          {file.size_kb && (
            <span className="text-[9px] text-navy-400 dark:text-navy-500">{file.size_kb} KB</span>
          )}
        </div>
      </div>
      {/* Actions — visible on hover */}
      <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <button
          onClick={() => openInTab(file.view_url)}
          title="Ver documento"
          className="w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200
            bg-cream-200 dark:bg-navy-700 text-navy-400 hover:text-navy-700 dark:hover:text-navy-200">
          <Eye size={11} />
        </button>
        <a
          href={file.download_url}
          download
          title="Descargar"
          className="w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200
            bg-teal-500/15 text-teal-500 hover:bg-teal-500/30">
          <Download size={11} />
        </a>
      </div>
    </div>
  );
}

// ── ResourcesPanel ────────────────────────────────────────────────────────────
export default function ResourcesPanel() {
  const [data, setData]       = useState(null);   // { featured[], all_files[] }
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [page, setPage]       = useState(0);
  const [moreOpen, setMore]   = useState(false);
  const [search, setSearch]   = useState("");

  const load = () => {
    setLoading(true);
    setError(null);
    resourcesApi.list()
      .then(setData)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const featured  = data?.featured  ?? [];
  const allFiles  = data?.all_files ?? [];
  const extraFiles = allFiles.slice(featured.length);
  const filtered  = search
    ? extraFiles.filter(f => (f.display_name || f.name).toLowerCase().includes(search.toLowerCase()))
    : extraFiles;
  const previewFile = featured[page];

  return (
    <aside className="flex flex-col h-full rounded-2xl overflow-hidden
      border border-cream-300 dark:border-navy-650
      bg-white dark:bg-navy-800
      shadow-card-light dark:shadow-card-dark">

      {/* Preview */}
      <div className="p-3 border-b border-cream-200 dark:border-navy-650 shrink-0">
        <SectionLabel>Previsualización del Documento</SectionLabel>

        {/* Preview card */}
        <div className="rounded-xl overflow-hidden border border-cream-200 dark:border-navy-650
          bg-cream-100 dark:bg-navy-750 aspect-[4/3] relative">
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 select-none">
            {loading
              ? <div className="w-20 h-24 rounded-lg bg-cream-200 dark:bg-navy-700 animate-pulse" />
              : (
                <>
                  <div className="w-20 h-24 rounded-lg bg-white dark:bg-navy-700 flex flex-col overflow-hidden
                    shadow-card-light dark:shadow-card-dark ring-1 ring-black/5 dark:ring-white/5">
                    <div className="h-3 bg-gradient-to-r from-teal-600 to-teal-500 shrink-0" />
                    <div className="flex-1 p-2 space-y-1.5">
                      {[85, 70, 80, 55, 70, 50, 65].map((w, i) => (
                        <div key={i} className="h-[3px] rounded-full bg-navy-200 dark:bg-navy-500" style={{ width: `${w}%` }} />
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 text-[10px] font-semibold text-navy-600 dark:text-navy-300 text-center line-clamp-2 px-2">
                    {previewFile
                      ? (previewFile.display_name || previewFile.name).replace(/_/g, " ")
                      : "Sin documento seleccionado"}
                  </p>
                </>
              )
            }
          </div>

          {/* Page controls */}
          {featured.length > 0 && (
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3 py-2
              bg-gradient-to-t from-cream-100 dark:from-navy-750 to-transparent">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="w-6 h-6 rounded-full bg-white dark:bg-navy-700 border border-cream-200 dark:border-navy-650
                  flex items-center justify-center text-navy-400 hover:text-teal-500
                  hover:border-teal-500/30 disabled:opacity-30 disabled:cursor-not-allowed
                  shadow-card-light transition-all duration-200">
                <ChevronLeft size={12} />
              </button>
              <div className="flex gap-1.5 items-center">
                {featured.map((_, i) => (
                  <button key={i} onClick={() => setPage(i)}
                    className={`rounded-full transition-all duration-200
                      ${i === page ? "w-4 h-1.5 bg-teal-500" : "w-1.5 h-1.5 bg-navy-300 dark:bg-navy-500 hover:bg-teal-400"}`}
                  />
                ))}
              </div>
              <button
                onClick={() => setPage(p => Math.min(featured.length - 1, p + 1))}
                disabled={page === featured.length - 1}
                className="w-6 h-6 rounded-full bg-white dark:bg-navy-700 border border-cream-200 dark:border-navy-650
                  flex items-center justify-center text-navy-400 hover:text-teal-500
                  hover:border-teal-500/30 disabled:opacity-30 disabled:cursor-not-allowed
                  shadow-card-light transition-all duration-200">
                <ChevronRight size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Preview actions */}
        {previewFile && (
          <div className="flex gap-2 mt-2.5">
            <button
              onClick={() => window.open(previewFile.view_url, "_blank", "noopener,noreferrer")}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-bold
                bg-cream-100 dark:bg-navy-750 text-navy-600 dark:text-navy-300
                border border-cream-200 dark:border-navy-650
                hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400 hover:border-teal-500/25
                transition-all duration-200 active:scale-[0.97]">
              <Eye size={13} /> Ver
            </button>
            <a
              href={previewFile.download_url}
              download
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-bold
                bg-teal-500 hover:bg-teal-600 text-white shadow-glow-teal
                transition-all duration-200 active:scale-[0.97]">
              <Download size={13} /> Descargar
            </a>
          </div>
        )}
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto p-3">
        <SectionLabel>Archivos para Descargar</SectionLabel>

        {error && (
          <div className="flex items-center gap-2 text-[11px] text-umsa-redSoft mb-3 px-1">
            <AlertCircle size={12} />
            <span className="flex-1">{error}</span>
            <button onClick={load} className="hover:underline flex items-center gap-1">
              <RefreshCw size={10} /> Reintentar
            </button>
          </div>
        )}

        <div className="space-y-2">
          {loading
            ? [1, 2, 3].map(i => <SkeletonFile key={i} />)
            : featured.map(f => <FileRow key={f.id} file={f} />)
          }
        </div>

        {/* Más archivos dropdown */}
        {!loading && extraFiles.length > 0 && (
          <div className="mt-3">
            <button
              onClick={() => setMore(o => !o)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold
                bg-cream-100 dark:bg-navy-750 text-navy-500 dark:text-navy-300
                border border-cream-200 dark:border-navy-650
                hover:bg-teal-500/10 hover:text-teal-600 dark:hover:text-teal-400
                hover:border-teal-500/25 transition-all duration-200">
              <span>{moreOpen ? "Ocultar archivos" : `${extraFiles.length} archivos más`}</span>
              <ChevronDown size={14} className={`transition-transform duration-300 ${moreOpen ? "rotate-180 text-teal-500" : ""}`} />
            </button>

            {moreOpen && (
              <div className="mt-2 space-y-2 animate-fade-up">
                {/* Búsqueda */}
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
                      text-navy-700 dark:text-navy-300 placeholder:text-navy-400 dark:placeholder:text-navy-500"
                  />
                  {search && (
                    <button onClick={() => setSearch("")} className="text-navy-400 hover:text-navy-600">
                      <X size={11} />
                    </button>
                  )}
                </div>

                {filtered.length === 0
                  ? <p className="text-[11px] text-center text-navy-400 py-4">No se encontraron archivos</p>
                  : filtered.map(f => <FileRow key={f.id} file={f} />)
                }
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}