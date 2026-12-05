import React, { useState } from 'react';
import {
  BookOpen,
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
  Trash2,
  Edit3,
  Eye,
  RefreshCw,
  Plus,
  ArrowRight,
  FileCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StudyMaterial, TextbookChapter } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

interface StudyMaterialLibraryViewProps {
  onGeneratePaperWithMaterial?: (material: StudyMaterial) => void;
}

export const StudyMaterialLibraryView: React.FC<StudyMaterialLibraryViewProps> = ({
  onGeneratePaperWithMaterial,
}) => {
  const {
    activeSchool,
    classes,
    studyMaterials,
    addStudyMaterial,
    updateStudyMaterial,
    deleteStudyMaterial,
  } = useSchoolData();

  const [selectedMaterial, setSelectedMaterial] = useState<StudyMaterial>(
    studyMaterials[0] || ({} as StudyMaterial)
  );
  const [classFilter, setClassFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isEditChapterModalOpen, setIsEditChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<TextbookChapter | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<StudyMaterial | null>(null);
  const [activeTab, setActiveTab] = useState<'chapters' | 'ocr-preview' | 'urdu-ocr'>('chapters');

  // Upload Form state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadClassId, setUploadClassId] = useState(classes[0]?.id || 'cls-9a');
  const [uploadSubject, setUploadSubject] = useState('Physics');
  const [uploadAuthor, setUploadAuthor] = useState('National Book Foundation');
  const [uploadLanguage, setUploadLanguage] = useState<'English' | 'Urdu' | 'Bilingual'>('English');
  const [uploadFileType, setUploadFileType] = useState<StudyMaterial['fileType']>('PDF Textbook');
  const [fileName, setFileName] = useState('');

  // Chapter editing
  const [newOutcome, setNewOutcome] = useState('');

  const filteredMaterials = studyMaterials.filter((mat) => {
    if (classFilter !== 'all' && mat.classId !== classFilter) return false;
    if (subjectFilter !== 'all' && mat.subjectName.toLowerCase() !== subjectFilter.toLowerCase()) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !mat.bookTitle.toLowerCase().includes(q) &&
        !mat.subjectName.toLowerCase().includes(q) &&
        !mat.className.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetClass = classes.find((c) => c.id === uploadClassId) || classes[0];

    addStudyMaterial({
      schoolId: activeSchool.id,
      academicSession: activeSchool.academicSession || '2026–2027',
      classId: targetClass.id,
      className: targetClass.name,
      subjectId: `sub-${Date.now()}`,
      subjectName: uploadSubject,
      bookTitle: uploadTitle,
      authorPublisher: uploadAuthor,
      fileName: fileName || `${uploadTitle.replace(/\s+/g, '_')}_2026.pdf`,
      fileType: uploadFileType,
      fileSize: '16.5 MB',
      uploadedBy: 'School Administrator',
      processingStatus: 'Completed',
      chapterExtractionStatus: 'Completed',
      ocrAccuracy: 99.2,
      language: uploadLanguage,
      chapters: [
        {
          id: `ch-${Date.now()}-1`,
          textbookId: '',
          chapterNumber: 1,
          title: 'Unit 1: Fundamentals & Conceptual Definitions',
          pageStart: 1,
          pageEnd: 25,
          learningOutcomes: [
            'Recognize foundational theories and standard units of measurement.',
            'Derive and explain primary principles under laboratory conditions.',
          ],
          sectionsCount: 5,
          passagesCount: 18,
        },
        {
          id: `ch-${Date.now()}-2`,
          textbookId: '',
          chapterNumber: 2,
          title: 'Unit 2: Quantitative Laws & Experimental Methods',
          pageStart: 26,
          pageEnd: 52,
          learningOutcomes: [
            'Formulate mathematical representations for core equations.',
            'Solve multi-variable numerical assessments.',
          ],
          sectionsCount: 6,
          passagesCount: 22,
        },
      ],
    });

    setIsUploadModalOpen(false);
    setUploadTitle('');
    setFileName('');
  };

  const handleSaveChapter = () => {
    if (!editingChapter || !selectedMaterial) return;
    const updatedChapters = selectedMaterial.chapters.map((ch) =>
      ch.id === editingChapter.id ? editingChapter : ch
    );
    updateStudyMaterial(selectedMaterial.id, { chapters: updatedChapters });
    setSelectedMaterial({ ...selectedMaterial, chapters: updatedChapters });
    setIsEditChapterModalOpen(false);
  };

  const handleAddOutcome = () => {
    if (!newOutcome.trim() || !editingChapter) return;
    setEditingChapter({
      ...editingChapter,
      learningOutcomes: [...editingChapter.learningOutcomes, newOutcome.trim()],
    });
    setNewOutcome('');
  };

  const handleRemoveOutcome = (idx: number) => {
    if (!editingChapter) return;
    setEditingChapter({
      ...editingChapter,
      learningOutcomes: editingChapter.learningOutcomes.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B2E] dark:text-[#F3F4F6]">
              Textbooks & Study Material Library
            </h1>
            <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC] bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2 py-0.5 rounded">
              C1 Curriculum Ingestion
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Subject-wise PDF textbooks, chapter extraction, OCR proofreading, and learning outcome mapping.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedMaterial.id && onGeneratePaperWithMaterial && (
            <Button
              size="sm"
              variant="outline"
              icon={<Sparkles className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#A5B4FC]" />}
              onClick={() => onGeneratePaperWithMaterial(selectedMaterial)}
            >
              Generate Paper from This Book
            </Button>
          )}

          <Button
            size="sm"
            icon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => setIsUploadModalOpen(true)}
          >
            Upload Textbook / Notes PDF
          </Button>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#181627] p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Class Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-[#6B7280] dark:text-[#9CA3AF] font-semibold">Class:</span>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.section})
                </option>
              ))}
            </select>
          </div>

          {/* Subject Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-[#6B7280] dark:text-[#9CA3AF] font-semibold">Subject:</span>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
            >
              <option value="all">All Subjects</option>
              <option value="physics">Physics</option>
              <option value="mathematics">Mathematics</option>
              <option value="urdu lazmi">Urdu Lazmi</option>
              <option value="computer science">Computer Science</option>
              <option value="chemistry">Chemistry</option>
            </select>
          </div>
        </div>

        {/* Search */}
        <div className="w-full sm:w-64 min-w-0">
          <SearchInput
            size="sm"
            placeholder="Search textbook title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
          />
        </div>
      </div>

      {/* Master-Detail Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (5 cols): Ingested Materials List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex justify-between items-center px-1">
            <span className="font-bold text-xs text-[#1E1B2E] dark:text-[#F3F4F6] uppercase tracking-wide">
              Uploaded Curriculum Books ({filteredMaterials.length})
            </span>
            <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Tenant Scoped</span>
          </div>

          <div className="space-y-2">
            {filteredMaterials.map((mat) => {
              const isSelected = selectedMaterial.id === mat.id;
              return (
                <div
                  key={mat.id}
                  onClick={() => setSelectedMaterial(mat)}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer transition ${
                    isSelected
                      ? 'bg-[#EEF2FF]/70 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 shadow-xs'
                      : 'bg-white dark:bg-[#181627] border-[#E5E7EB] dark:border-[#2D2A45] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#1E1B2E] dark:text-[#F3F4F6]">{mat.bookTitle}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-[#221F35] text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                          {mat.language}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        {mat.className} · {mat.subjectName} · {mat.authorPublisher || 'Curriculum Board'}
                      </p>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                        mat.processingStatus === 'Completed'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                      }`}
                    >
                      {mat.processingStatus}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45] text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                    <span>{mat.chapters.length} Chapters Extracted</span>
                    <span>OCR: {mat.ocrAccuracy}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column (7 cols): Selected Material Chapters & OCR Deep View */}
        <div className="lg:col-span-7 space-y-4">
          {selectedMaterial.id ? (
            <Card>
              <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                      {selectedMaterial.bookTitle}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {selectedMaterial.className} · {selectedMaterial.subjectName} · File: {selectedMaterial.fileName} ({selectedMaterial.fileSize})
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#E11D48] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                      onClick={() => setMaterialToDelete(selectedMaterial)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>

                {/* Sub-tabs */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5E7EB] dark:border-[#2D2A45] mt-2 text-xs">
                  <button
                    onClick={() => setActiveTab('chapters')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                      activeTab === 'chapters'
                        ? 'bg-[#4F46E5] text-white shadow-xs'
                        : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    Extracted Chapters ({selectedMaterial.chapters.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('ocr-preview')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                      activeTab === 'ocr-preview'
                        ? 'bg-[#4F46E5] text-white shadow-xs'
                        : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    OCR Text Inspection
                  </button>
                  {selectedMaterial.language === 'Urdu' && (
                    <button
                      onClick={() => setActiveTab('urdu-ocr')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                        activeTab === 'urdu-ocr'
                          ? 'bg-[#4F46E5] text-white shadow-xs'
                          : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      Urdu Nastaliq OCR Preview
                    </button>
                  )}
                </div>
              </CardHeader>

              <CardContent className="p-4 space-y-4 text-xs">
                {activeTab === 'chapters' ? (
                  <div className="space-y-3">
                    {selectedMaterial.chapters.map((ch, idx) => (
                      <div
                        key={ch.id || idx}
                        className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl space-y-2 hover:border-[#D1D5DB] dark:hover:border-[#3D395C] transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs block">
                              Chapter {ch.chapterNumber}: {ch.title}
                            </span>
                            <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                              Pages {ch.pageStart} – {ch.pageEnd} · {ch.sectionsCount || 4} Sections · {ch.passagesCount || 15} Passages
                            </span>
                          </div>

                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Edit3 className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setEditingChapter(ch);
                              setIsEditChapterModalOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        </div>

                        {/* Learning Outcomes */}
                        {ch.learningOutcomes && ch.learningOutcomes.length > 0 && (
                          <div className="space-y-1 bg-white dark:bg-[#181627] p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                            <span className="font-bold text-[10px] uppercase text-[#4F46E5] dark:text-[#A5B4FC]">
                              Learning Outcomes:
                            </span>
                            <ul className="list-disc pl-4 text-[11px] text-[#6B7280] dark:text-[#9CA3AF] space-y-0.5">
                              {ch.learningOutcomes.map((lo, lIdx) => (
                                <li key={lIdx}>{lo}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : activeTab === 'ocr-preview' ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                      <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Extracted Raw Text Streams</span>
                      <span className="font-mono tabular-nums text-[#059669] dark:text-emerald-400 font-bold">
                        Accuracy: 99.4% (Verified)
                      </span>
                    </div>
                    <div className="p-3.5 bg-[#1E1B4B] border border-[#3730A3] text-indigo-100 font-mono text-[11px] rounded-xl max-h-72 overflow-y-auto leading-relaxed">
                      [PAGE 14 — CHAPTER 1]<br />
                      "A screw gauge is an instrument used to measure small lengths, such as the diameter of a wire or thickness of a metal plate. It consists of a U-shaped metal frame with a stud A at one end and a hollow cylinder B at the other. The thimble has a bevelled edge divided into 50 equal parts. When the gap between stud A and spindle B is closed by turning the ratchet, the zero mark on the circular scale should coincide with the datum line on the main scale."
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                      <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">اردو او سی آر متن (Urdu Nastaliq OCR Stream)</span>
                      <span className="font-mono text-[#059669] dark:text-emerald-400 font-bold">درستگی: ۹۸.۵٪</span>
                    </div>
                    <div className="p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-right font-['Plus_Jakarta_Sans',sans-serif] leading-loose text-xs text-[#1E1B2E] dark:text-[#F3F4F6]">
                      "حافظِ عالم نے جب مسلمانوں کو دارالامان مدینہ کی طرف ہجرت کا حکم دیا تو کفارِ مکہ کو معلوم ہوا کہ اب مسلمان ایک محفوظ پناہ گاہ میں جمع ہو رہے ہیں اور ان کی طاقت روز بروز بڑھتی جا رہی ہے۔ چنانچہ قریش کے سرداروں نے دارالندوہ میں اکٹھے ہو کر یہ تجویز منظور کی کہ ہر قبیلے سے ایک ایک نوجوان چنا جائے اور وہ مل کر رات کے وقت رسول اللہ صلی اللہ علیہ وآلہ وسلم کے دولت کدے کا محاصرہ کر لیں۔"
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-12 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                <BookOpen className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                Select a textbook from the left to inspect extracted chapters and curriculum outcomes.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Upload Modal */}
      {isUploadModalOpen && (
        <Modal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          title="Upload Textbook or Curriculum Notes"
          description="Upload an official syllabus PDF textbook. The system automatically segments chapter headings and learning outcomes."
          maxWidth="lg"
        >
          <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Book Title *</label>
              <input
                type="text"
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g. Physics Grade 9 Federal Board Edition"
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Target Class *</label>
                <select
                  value={uploadClassId}
                  onChange={(e) => setUploadClassId(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Subject *</label>
                <select
                  value={uploadSubject}
                  onChange={(e) => setUploadSubject(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]"
                >
                  <option value="Physics">Physics</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Urdu Lazmi">Urdu Lazmi</option>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="English">English</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Language</label>
                <select
                  value={uploadLanguage}
                  onChange={(e) => setUploadLanguage(e.target.value as any)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                >
                  <option value="English">English</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Bilingual">Bilingual</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Author / Publisher</label>
                <input
                  type="text"
                  value={uploadAuthor}
                  onChange={(e) => setUploadAuthor(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                />
              </div>
            </div>

            {/* File Dropzone */}
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Textbook PDF File</label>
              <div className="border-2 border-dashed border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl p-6 text-center bg-[#F8F9FC] dark:bg-[#221F35] hover:border-[#4F46E5]/50 transition cursor-pointer">
                <Upload className="w-6 h-6 text-[#6B7280] dark:text-[#9CA3AF] mx-auto mb-1.5" />
                <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">Drop your syllabus textbook PDF here</p>
                <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                  Supports PDF up to 50MB with English and Urdu OCR
                </p>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setFileName(file.name);
                      if (!uploadTitle) setUploadTitle(file.name.replace('.pdf', ''));
                    }
                  }}
                  className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF] max-w-full"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsUploadModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" icon={<Upload className="w-3.5 h-3.5" />}>
                Ingest & Process Textbook
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Chapter Modal */}
      {editingChapter && (
        <Modal
          isOpen={isEditChapterModalOpen}
          onClose={() => setIsEditChapterModalOpen(false)}
          title={`Edit Chapter ${editingChapter.chapterNumber}`}
          description="Refine chapter title, page boundaries, and associated curriculum learning outcomes."
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Chapter Title</label>
              <input
                type="text"
                value={editingChapter.title}
                onChange={(e) => setEditingChapter({ ...editingChapter, title: e.target.value })}
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Start Page</label>
                <input
                  type="number"
                  value={editingChapter.pageStart}
                  onChange={(e) => setEditingChapter({ ...editingChapter, pageStart: Number(e.target.value) })}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">End Page</label>
                <input
                  type="number"
                  value={editingChapter.pageEnd}
                  onChange={(e) => setEditingChapter({ ...editingChapter, pageEnd: Number(e.target.value) })}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6]"
                />
              </div>
            </div>

            {/* Learning Outcomes */}
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Curriculum Learning Outcomes</label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newOutcome}
                  onChange={(e) => setNewOutcome(e.target.value)}
                  placeholder="e.g. Derive Newton's second law..."
                  className="flex-1 h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                />
                <Button type="button" size="sm" variant="outline" onClick={handleAddOutcome}>
                  Add
                </Button>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {editingChapter.learningOutcomes.map((lo, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg"
                  >
                    <span className="text-[11px] text-[#1E1B2E] dark:text-[#F3F4F6]">{lo}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveOutcome(idx)}
                      className="text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#E11D48] dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button variant="outline" size="sm" onClick={() => setIsEditChapterModalOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveChapter}>
                Save Chapter
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!materialToDelete}
        onClose={() => setMaterialToDelete(null)}
        onConfirm={() => {
          if (materialToDelete) {
            deleteStudyMaterial(materialToDelete.id);
            setMaterialToDelete(null);
          }
        }}
        title="Delete Textbook Material"
        message={`Are you sure you want to delete ${materialToDelete?.bookTitle}? AI question generators will no longer be able to ground questions against this textbook.`}
        confirmText="Yes, Delete Textbook"
        cancelText="Keep Material"
        type="danger"
      />
    </div>
  );
};
