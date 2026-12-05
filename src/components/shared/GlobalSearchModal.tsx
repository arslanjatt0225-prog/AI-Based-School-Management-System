import React, { useState, useEffect } from 'react';
import { Search, BookOpen, GraduationCap, FileText, Sparkles, X, ArrowRight, ClipboardList } from 'lucide-react';
import { mockTextbooks, mockQuestions, mockBlueprints } from '../../services/mockData';
import { useSchoolData } from '../../context/SchoolDataContext';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (navId: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { students, examinations, studyMaterials, activeSchool } = useSchoolData();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else setQuery('');
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const qLower = query.trim().toLowerCase();

  const filteredBooks = mockTextbooks.filter(
    (b) =>
      b.title.toLowerCase().includes(qLower) ||
      b.subject.toLowerCase().includes(qLower)
  );

  const filteredMaterials = studyMaterials.filter(
    (m) =>
      m.schoolId === activeSchool.id &&
      (m.bookTitle.toLowerCase().includes(qLower) ||
        m.subjectName.toLowerCase().includes(qLower) ||
        m.className.toLowerCase().includes(qLower))
  );

  const filteredQuestions = mockQuestions.filter(
    (q) =>
      q.questionText.toLowerCase().includes(qLower) ||
      q.chapterTitle.toLowerCase().includes(qLower)
  );

  const filteredStudents = students.filter(
    (s) =>
      s.schoolId === activeSchool.id &&
      (s.name.toLowerCase().includes(qLower) ||
        s.rollNo.toLowerCase().includes(qLower) ||
        s.class.toLowerCase().includes(qLower))
  );

  const filteredBlueprints = mockBlueprints.filter(
    (bp) =>
      bp.title.toLowerCase().includes(qLower) ||
      bp.subject.toLowerCase().includes(qLower)
  );

  const filteredExams = examinations.filter(
    (ex) =>
      ex.schoolId === activeSchool.id &&
      (ex.name.toLowerCase().includes(qLower) || ex.type.toLowerCase().includes(qLower))
  );

  const hasAnyResults =
    filteredBooks.length > 0 ||
    filteredMaterials.length > 0 ||
    filteredQuestions.length > 0 ||
    filteredStudents.length > 0 ||
    filteredBlueprints.length > 0 ||
    filteredExams.length > 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 p-4 bg-slate-950/65 backdrop-blur-xs sp-modal-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#141729] rounded-2xl shadow-2xl border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden sp-modal-panel"
      >
        <span
          aria-hidden="true"
          className="block h-[3px] w-full"
          style={{
            background:
              'linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED), #06B6D4)',
          }}
        />
        {/* Input Header */}
        <div className="group flex items-center gap-2.5 px-4 py-3.5 border-b border-[#EFF3FA] dark:border-[#1D223A] bg-white dark:bg-[#141729] min-w-0">
          <Search
            aria-hidden="true"
            className="w-5 h-5 text-[#94A3B8] group-focus-within:text-[var(--school-primary,#4F46E5)] transition-colors duration-150 shrink-0 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search curricula, textbooks, questions, students, or exams..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            aria-label="Global search"
            className="flex-1 w-full min-w-0 max-w-full box-border bg-transparent border-0 px-1 py-1 text-sm text-[#14182E] dark:text-[#F1F5F9] leading-normal placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap overflow-hidden text-ellipsis whitespace-nowrap focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] font-semibold px-2 py-1 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] transition-colors shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search modal"
            className="p-1.5 rounded-xl text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-4 space-y-4">
          {qLower === '' ? (
            <div className="text-center py-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Type keywords like{' '}
              <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">"Physics"</span>,{' '}
              <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">"Zayan"</span>, or{' '}
              <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">"Midterm"</span> to
              jump to records.
            </div>
          ) : !hasAnyResults ? (
            <div className="text-center py-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
              No matching students, textbooks, questions, or examinations found for{' '}
              <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">"{query}"</span>.
            </div>
          ) : (
            <>
              {filteredExams.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1.5">
                    Examinations
                  </p>
                  <div className="space-y-1">
                    {filteredExams.map((ex) => (
                      <div
                        key={ex.id}
                        onClick={() => {
                          onNavigate('examinations');
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] cursor-pointer group text-xs transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
                            <ClipboardList className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#14182E] dark:text-[#F1F5F9] truncate">
                              {ex.name}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                              {ex.type} · {ex.status}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(filteredBooks.length > 0 || filteredMaterials.length > 0) && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF] mb-1.5">
                    Textbooks & Study Materials
                  </p>
                  <div className="space-y-1">
                    {filteredBooks.map((b) => (
                      <div
                        key={b.id}
                        onClick={() => {
                          onNavigate('textbooks');
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] cursor-pointer group text-xs transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BookOpen className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                              {b.title}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              {b.board} · {b.totalPages} pages
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
                      </div>
                    ))}
                    {filteredMaterials.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => {
                          onNavigate('study-material');
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] cursor-pointer group text-xs transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BookOpen className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                              {m.bookTitle}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              {m.className} · {m.subjectName}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filteredQuestions.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF] mb-1.5">
                    Question Bank Items
                  </p>
                  <div className="space-y-1">
                    {filteredQuestions.map((q) => (
                      <div
                        key={q.id}
                        onClick={() => {
                          onNavigate('question-bank');
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] cursor-pointer group text-xs transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Sparkles className="w-4 h-4 text-[#6366F1] dark:text-indigo-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                              {q.questionText}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              {q.chapterTitle} · {q.type.toUpperCase()} ({q.marks}m)
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filteredStudents.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF] mb-1.5">
                    Students
                  </p>
                  <div className="space-y-1">
                    {filteredStudents.map((s) => (
                      <div
                        key={s.id}
                        onClick={() => {
                          onNavigate('students');
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] cursor-pointer group text-xs transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <GraduationCap className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                              {s.name}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              Roll #{s.rollNo} · {s.class} ({s.section})
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {filteredBlueprints.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF] mb-1.5">
                    Examination Blueprints
                  </p>
                  <div className="space-y-1">
                    {filteredBlueprints.map((bp) => (
                      <div
                        key={bp.id}
                        onClick={() => {
                          onNavigate('paper-blueprints');
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] cursor-pointer group text-xs transition-colors duration-150"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                              {bp.title}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              {bp.subject} · {bp.totalMarks} Marks · {bp.durationMinutes} mins
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border-t border-[#E5E7EB] dark:border-[#2D2A45] flex items-center justify-between text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
          <span>Navigation: Select any item to jump directly to its view</span>
          <kbd className="px-1.5 py-0.5 bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-[10px] font-mono">
            ESC to close
          </kbd>
        </div>
      </div>
    </div>
  );
};
