import React from 'react';
import { Check } from 'lucide-react';
import { SchoolClass } from '../types/academic';
import { sortClassesNaturally } from '../utils/academicLogic';

interface TargetClassesSelectorProps {
  classes: SchoolClass[];
  subjectClassIds?: string[];
  selectedClassIds: string[];
  currentClassId?: string;
  onChange: (nextIds: string[]) => void;
  label?: string;
}

export const TargetClassesSelector: React.FC<TargetClassesSelectorProps> = ({
  classes,
  subjectClassIds = [],
  selectedClassIds,
  currentClassId,
  onChange,
  label = 'Target Kelas Penerima',
}) => {
  const sortedClasses = React.useMemo(() => sortClassesNaturally(classes), [classes]);
  const selectedSet = React.useMemo(() => new Set(selectedClassIds), [selectedClassIds]);
  const validSubjectClassIds = React.useMemo(
    () =>
      sortedClasses
        .filter((c) => subjectClassIds.includes(c.id))
        .map((c) => c.id),
    [sortedClasses, subjectClassIds]
  );

  const availableGrades = React.useMemo(
    () => Array.from(new Set(sortedClasses.map((c) => c.gradeLevel))).sort((a, b) => a - b),
    [sortedClasses]
  );

  const toggleClass = (classId: string) => {
    if (selectedSet.has(classId)) {
      onChange(selectedClassIds.filter((id) => id !== classId));
    } else {
      onChange([...selectedClassIds, classId]);
    }
  };

  const selectAll = () => onChange(sortedClasses.map((c) => c.id));
  const clearAll = () => onChange([]);
  const selectSubjectClasses = () => {
    if (validSubjectClassIds.length > 0) onChange(validSubjectClassIds);
  };
  const selectByGrade = (grade: number) => {
    const gradeIds = sortedClasses.filter((c) => c.gradeLevel === grade).map((c) => c.id);
    const allGradeSelected =
      gradeIds.length > 0 && gradeIds.every((id) => selectedSet.has(id));
    if (allGradeSelected) {
      onChange(selectedClassIds.filter((id) => !gradeIds.includes(id)));
    } else {
      const merged = Array.from(new Set([...selectedClassIds, ...gradeIds]));
      onChange(merged);
    }
  };

  const allSelected =
    sortedClasses.length > 0 && sortedClasses.every((c) => selectedSet.has(c.id));

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-800">
          {label}{' '}
          <span className="font-mono text-blue-700">
            ({selectedClassIds.length}/{sortedClasses.length} dipilih)
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          {validSubjectClassIds.length > 0 &&
            validSubjectClassIds.length < sortedClasses.length && (
              <button
                type="button"
                onClick={selectSubjectClasses}
                className="min-h-[28px] rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
              >
                Kelas Mapel ({validSubjectClassIds.length})
              </button>
            )}
          {availableGrades.length > 1 &&
            availableGrades.map((grade) => {
              const gradeIds = sortedClasses
                .filter((c) => c.gradeLevel === grade)
                .map((c) => c.id);
              const allGradeChecked =
                gradeIds.length > 0 && gradeIds.every((id) => selectedSet.has(id));
              return (
                <button
                  key={grade}
                  type="button"
                  onClick={() => selectByGrade(grade)}
                  className={`min-h-[28px] rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    allGradeChecked
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Kelas {grade}
                </button>
              );
            })}
          <button
            type="button"
            onClick={allSelected ? clearAll : selectAll}
            className="min-h-[28px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            {allSelected ? 'Kosongkan' : 'Pilih Semua'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
        {sortedClasses.map((cls) => {
          const checked = selectedSet.has(cls.id);
          const isCurrent = currentClassId === cls.id;
          return (
            <label
              key={cls.id}
              className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors select-none ${
                checked
                  ? 'border-blue-700 bg-blue-50 text-blue-950 font-semibold'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleClass(cls.id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  checked
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {checked && <Check className="h-3 w-3" />}
              </span>
              <span className="truncate">
                {cls.name}
                {isCurrent ? ' (Aktif)' : ''}
              </span>
            </label>
          );
        })}
      </div>

      {selectedClassIds.length === 0 && (
        <p className="text-[11px] font-medium text-amber-800">
          Pilih minimal 1 kelas tujuan agar item ini dapat diterbitkan.
        </p>
      )}
    </div>
  );
};
