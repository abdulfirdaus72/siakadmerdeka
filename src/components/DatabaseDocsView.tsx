import React, { useState } from 'react';
import { Check, Copy, Database, Search, Table2 } from 'lucide-react';
import { DATABASE_TABLES, FULL_SQL_DDL, TableSchemaDoc } from '../data/databaseSchema';

type ModuleFilter = 'Semua' | TableSchemaDoc['module'];

export const DatabaseDocsView: React.FC = () => {
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'schema' | 'sql'>('schema');
  const [copied, setCopied] = useState(false);

  const filteredTables = DATABASE_TABLES.filter((t) => {
    const matchesModule = moduleFilter === 'Semua' || t.module === moduleFilter;
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.summary.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesModule && matchesSearch;
  });

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(FULL_SQL_DDL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Dokumentasi & Skema Database Relasional
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Rancangan 17 tabel PostgreSQL / MySQL untuk integrasi RBAC, LMS, Presensi, dan e-Rapor Kurikulum Merdeka.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('schema')}
            className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'schema'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Eksplorasi Tabel (17)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('sql')}
            className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'sql'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Skrip SQL DDL Lengkap
          </button>
        </div>
      </div>

      {/* Ringkasan Relasi Alur Data */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Database className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>Peta Alur Relasi Antar-Modul (ERD Ringkas)</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-slate-600 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-semibold text-slate-900">1. Master & RBAC</p>
            <p className="mt-1 leading-relaxed">
              <span className="font-mono text-blue-700">roles</span> &rarr;{' '}
              <span className="font-mono text-blue-700">users</span> &rarr;{' '}
              <span className="font-mono text-blue-700">student_parents</span>,{' '}
              <span className="font-mono text-blue-700">classes</span>,{' '}
              <span className="font-mono text-blue-700">subjects</span>,{' '}
              <span className="font-mono text-blue-700">academic_years</span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-semibold text-slate-900">2. LMS & Presensi Otomatis</p>
            <p className="mt-1 leading-relaxed">
              <span className="font-mono text-emerald-700">lms_assignments</span> &rarr;{' '}
              <span className="font-mono text-emerald-700">lms_submissions</span>;{' '}
              <span className="font-mono text-emerald-700">attendances</span> (S/I/A) &rarr;{' '}
              <span className="font-mono text-emerald-700">parent_notifications</span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-semibold text-slate-900">3. Sinkronisasi e-Rapor</p>
            <p className="mt-1 leading-relaxed">
              <span className="font-mono text-blue-700">learning_objectives_tp</span> &rarr;{' '}
              <span className="font-mono text-blue-700">grades</span> +{' '}
              <span className="font-mono text-blue-700">p5_assessments</span> +{' '}
              <span className="font-mono text-blue-700">extracurriculars</span> &rarr;{' '}
              <span className="font-mono text-blue-700">report_cards</span>
            </p>
          </div>
        </div>
      </div>

      {viewMode === 'schema' ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(['Semua', 'Core & RBAC', 'LMS', 'Presensi', 'e-Rapor Kurikulum Merdeka'] as ModuleFilter[]).map(
                (mod) => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setModuleFilter(mod)}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      moduleFilter === mod
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mod}
                  </button>
                )
              )}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama tabel..."
                aria-label="Cari nama tabel database"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredTables.map((table) => (
              <div
                key={table.name}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Table2 className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                      <h2 className="font-mono text-sm font-semibold text-slate-900 truncate">
                        {table.name}
                      </h2>
                    </div>
                    <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                      {table.module} · {table.columns.length} kolom
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{table.summary}</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-2 font-medium">Kolom</th>
                        <th className="px-3 py-2 font-medium">Tipe</th>
                        <th className="px-3 py-2 font-medium">Kunci / Relasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {table.columns.map((col) => (
                        <tr key={col.name} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2 align-top">
                            <div className="font-mono font-medium text-slate-900">{col.name}</div>
                            <div className="text-[11px] text-slate-500">{col.note}</div>
                          </td>
                          <td className="px-3 py-2 align-top font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {col.type}
                          </td>
                          <td className="px-3 py-2 align-top text-[11px]">
                            {col.key ? (
                              <span
                                className={`font-mono font-semibold ${
                                  col.key === 'PK'
                                    ? 'text-blue-700'
                                    : col.key === 'FK'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {col.key}
                                {col.references ? ` → ${col.references}` : ''}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <span className="font-mono text-xs text-slate-300">
              siakad_merdeka_schema.sql (PostgreSQL 15+)
            </span>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin SQL</span>
                </>
              )}
            </button>
          </div>
          <pre className="max-h-[600px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
            <code>{FULL_SQL_DDL}</code>
          </pre>
        </div>
      )}
    </div>
  );
};
