import React, { useState, useRef } from 'react';
import {
  Upload,
  BookOpen,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
  ArrowRight,
  Eye,
  FileCheck,
  RefreshCw,
  Edit3,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { mockTextbooks, mockChapters } from '../../services/mockData';
import { Textbook, TextbookChapter } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

export const TextbookIngestionView: React.FC = () => {
  const { showToast } = useSchoolData();
  const [textbooks, setTextbooks] = useState<Textbook[]>(mockTextbooks);
  const [selectedBook, setSelectedBook] = useState<Textbook>(mockTextbooks[0]);
  const [activeTab, setActiveTab] = useState<'chapters' | 'ocr-review' | 'urdu-ocr'>('chapters');
  const [ocrText, setOcrText] = useState(
    'The motion of a simple pendulum is another example of simple harmonic motion. It consists of a small bob of mass m suspended from a light string of length l fixed at its upper end. The restoring force is provided by the component of weight mg sin(θ).'
  );
  const [urduOcrText, setUrduOcrText] = useState(
    'حافظِ عالم نے جب مسلمانوں کو دارالامان مدینہ کی طرف ہجرت کا حکم دیا تو کفارِ مکہ کو معلوم ہوا کہ اب مسلمان ایک محفوظ پناہ گاہ میں جمع ہو رہے ہیں۔'
  );
  const [isSavedBanner, setIsSavedBanner] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadSubject, setUploadSubject] = useState('Physics');
  const [uploadGrade, setUploadGrade] = useState('Grade 10 (SSC-II)');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const chapters: TextbookChapter[] = mockChapters[selectedBook.id] || [
    {
      id: 'ch-gen-1',
      textbookId: selectedBook.id,
      chapterNumber: 1,
      title: 'Foundational Principles & Core Concepts',
      pageStart: 1,
      pageEnd: 24,
      learningOutcomes: [
        'Demonstrate understanding of fundamental formulas and definitions.',
        'Analyze practical laboratory apparatus setups and error margins.',
      ],
      sectionsCount: 3,
      passagesCount: 14,
    },
  ];

  const handleSaveCorrection = () => {
    setIsSavedBanner(true);
    setTimeout(() => setIsSavedBanner(false), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        kicker="Curriculum Pipeline · Module C1"
        title="Textbook Ingestion & Curriculum Mapping"
        description="Ingest textbook PDFs, verify page-linked passage segmentation, and audit English/Urdu OCR transcription."
        actions={
          <Button
            size="sm"
            icon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => setIsUploadModalOpen(true)}
          >
            Upload Textbook PDF
          </Button>
        }
      />

      {/* Top Banner Notice */}
      {isSavedBanner && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Manual OCR correction committed to Grounded Knowledge Vector Store.
          </span>
          <span className="font-mono text-[10px]">Passage #TB-P08-SEC3</span>
        </div>
      )}

      {/* Main Grid: Textbook Library Sidebar & Ingestion Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (4 cols): Textbook Library */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Curriculum Textbook Library</CardTitle>
                <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF] font-mono">{textbooks.length} Books</span>
              </div>
              <CardDescription>Select a textbook to inspect segmentation</CardDescription>
            </CardHeader>
            <CardContent className="p-2.5 space-y-1.5">
              {textbooks.map((tb) => {
                const isSelected = tb.id === selectedBook.id;
                return (
                  <div
                    key={tb.id}
                    onClick={() => setSelectedBook(tb)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition ${
                      isSelected
                        ? 'border-[#4F46E5] bg-[#EEF2FF]/70 dark:bg-indigo-500/15 dark:border-indigo-400 shadow-xs'
                        : 'border-[#E5E7EB] dark:border-[#2D2A45] hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? 'text-[#4F46E5] dark:text-[#818CF8]' : 'text-[#6B7280] dark:text-[#9CA3AF]'
                          }`}
                        />
                        <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">{tb.title}</p>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-medium shrink-0 ${
                          tb.status === 'indexed'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                        }`}
                      >
                        {tb.status === 'indexed' ? 'Indexed' : 'Review Needed'}
                      </span>
                    </div>

                    <div className="mt-2 text-[11px] text-[#6B7280] dark:text-[#9CA3AF] space-y-0.5">
                      <p>{tb.board}</p>
                      <div className="flex items-center justify-between pt-1 font-mono text-[10px] tabular-nums">
                        <span>{tb.totalChapters} Ch · {tb.totalPages} Pages</span>
                        <span className="text-[#1E1B2E] dark:text-[#F3F4F6] font-semibold">{tb.ocrAccuracy}% OCR Acc</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Ingestion Pipeline Metric Box */}
          <Card className="bg-gradient-to-br from-[#1E1B4B] to-[#312E81] text-white border border-[#3730A3]">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-indigo-200">Knowledge Grounding</span>
                <span className="text-indigo-300 font-mono font-semibold">C1 Status</span>
              </div>
              <p className="text-lg font-bold">100% Deterministic Passages</p>
              <p className="text-xs text-indigo-100/85 leading-relaxed">
                Zero hallucinated questions. All examinations link strictly back to verified bounding boxes and textbook pages.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column (8 cols): Interactive Workspace */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            {/* Header with segmented tabs */}
            <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-[#2D2A45] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-[#181627] rounded-t-xl">
              <div>
                <h2 className="text-base font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{selectedBook.title}</h2>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 font-mono">
                  Publisher: {selectedBook.publisher} · Grade: {selectedBook.grade}
                </p>
              </div>

              {/* Segmented Control */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#221F35] rounded-lg text-xs self-start sm:self-auto">
                <button
                  onClick={() => setActiveTab('chapters')}
                  className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                    activeTab === 'chapters'
                      ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                      : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  Chapters & Outcomes
                </button>
                <button
                  onClick={() => setActiveTab('ocr-review')}
                  className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                    activeTab === 'ocr-review'
                      ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                      : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  English OCR Audit
                </button>
                <button
                  onClick={() => setActiveTab('urdu-ocr')}
                  className={`px-3 py-1.5 rounded-md font-medium transition cursor-pointer ${
                    activeTab === 'urdu-ocr'
                      ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                      : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  Urdu OCR Review
                </button>
              </div>
            </div>

            <CardContent className="p-3.5 sm:p-4">
              {/* TAB 1: Chapters & Learning Outcomes */}
              {activeTab === 'chapters' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    <span>Chapter Breakdown ({chapters.length} segmented)</span>
                    <span className="font-mono text-[#4F46E5] dark:text-[#818CF8] font-medium">FBISE SSC-II Curriculum Model</span>
                  </div>

                  <div className="space-y-3">
                    {chapters.map((ch) => (
                      <div
                        key={ch.id}
                        className="p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl hover:border-[#D1D5DB] dark:hover:border-[#3D395C] transition space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-md bg-[#1E1B4B] dark:bg-[#4F46E5] text-white flex items-center justify-center font-mono text-xs font-bold tabular-nums">
                              {ch.chapterNumber}
                            </span>
                            <h4 className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{ch.title}</h4>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF] bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] px-2 py-0.5 rounded">
                            Pages {ch.pageStart} – {ch.pageEnd} · {ch.passagesCount} Passages
                          </span>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] uppercase tracking-wider mb-1">
                            Student Learning Outcomes (SLOs):
                          </p>
                          <ul className="space-y-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                            {ch.learningOutcomes.map((slo, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-[#4F46E5] dark:text-[#818CF8] font-bold">•</span>
                                <span>{slo}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: English OCR Audit & Manual Correction Interface */}
              {activeTab === 'ocr-review' && (
                <div className="space-y-4">
                  <div className="p-3 bg-[#EEF2FF]/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 rounded-lg flex items-start gap-2.5 text-xs text-[#1E1B4B] dark:text-indigo-200">
                    <FileCheck className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Page-Linked Passage Inspector: Page 8, Section 3.2</p>
                      <p className="text-[11px] text-[#3730A3] dark:text-indigo-300 mt-0.5">
                        Extracted via high-resolution PDF bounding-box OCR. Edit below if formula symbols require correction.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Left: Raw OCR / Visual Snippet */}
                    <div className="p-4 bg-[#1E1B4B] text-indigo-100 rounded-xl font-mono text-xs space-y-2 border border-[#312E81]">
                      <div className="flex items-center justify-between text-[11px] text-indigo-300 border-b border-white/10 pb-2">
                        <span>ORIGINAL TEXTBOOK CAPTURE</span>
                        <span className="text-emerald-400">Confidence: 98.4%</span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap text-indigo-100/90">
                        {`[Page 8 // Physics SSC-II // Section 3.2: Simple Harmonic Motion]
"The motion of a simple pendulum is another example of simple harmonic motion. It consists of a small bob of mass m suspended from a light string of length l fixed at its upper end. The restoring force is provided by the component of weight mg sin(θ)."`}
                      </p>
                    </div>

                    {/* Right: Manual Correction Editor */}
                    <div className="flex flex-col space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                        <span>Manual Correction Interface</span>
                        <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Commit to Vector Store</span>
                      </div>
                      <textarea
                        value={ocrText}
                        onChange={(e) => setOcrText(e.target.value)}
                        rows={7}
                        className="w-full p-3 text-xs leading-relaxed bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5] font-sans"
                      />
                      <Button
                        size="sm"
                        onClick={handleSaveCorrection}
                        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        className="self-end mt-1"
                      >
                        Save & Ground Passage
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Urdu OCR Review (Nastaliq & Bilingual Support) */}
              {activeTab === 'urdu-ocr' && (
                <div className="space-y-4">
                  <div className="p-3 bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Urdu Nastaliq OCR Review Module</p>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                        Urdu text contains ligature complexity. Review transcription below before generating Urdu question papers.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Visual Urdu Passage */}
                    <div className="p-5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl space-y-2 text-right" dir="rtl">
                      <span className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] block text-left" dir="ltr">
                        TEXTBOOK SCAN (URDU LAZMI GRADE 9 - CH 1)
                      </span>
                      <p className="text-base text-[#1E1B2E] dark:text-[#F3F4F6] leading-loose font-serif">
                        {urduOcrText}
                      </p>
                    </div>

                    {/* Urdu Correction Editor */}
                    <div className="flex flex-col space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                        <span>اردو تصحیح اور تصدیق (Urdu Correction)</span>
                        <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">RTL Mode</span>
                      </div>
                      <textarea
                        value={urduOcrText}
                        onChange={(e) => setUrduOcrText(e.target.value)}
                        rows={7}
                        dir="rtl"
                        className="w-full p-3 text-sm leading-loose bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5] font-serif text-right"
                      />
                      <Button
                        size="sm"
                        onClick={handleSaveCorrection}
                        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        className="self-end mt-1"
                      >
                        تصدیق کریں (Verify Urdu Passage)
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Upload Textbook Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload Textbook PDF & Curricula"
        description="Ingest Punjab, Federal, or Cambridge textbook files for AI passage indexing."
      >
        <div className="space-y-4 text-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setSelectedFile(file);
            }}
          />
          <div className="border-2 border-dashed border-[#D1D5DB] dark:border-[#3D395C] rounded-xl p-8 text-center hover:border-[#4F46E5] transition bg-[#F8F9FC] dark:bg-[#221F35]">
            <Upload className="w-8 h-8 text-[#4F46E5] dark:text-[#818CF8] mx-auto mb-2" />
            <p className="font-semibold text-sm text-[#1E1B2E] dark:text-[#F3F4F6]">
              {selectedFile ? selectedFile.name : 'Select textbook PDF for ingestion'}
            </p>
            <p className="text-[#6B7280] dark:text-[#9CA3AF] mt-1 text-[11px]">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB ready for chapter segmentation`
                : 'Supports searchable or scanned PDF and curriculum document files'}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-4"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Local Files
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Subject</label>
              <input
                type="text"
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value)}
                className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Grade</label>
              <input
                type="text"
                value={uploadGrade}
                onChange={(e) => setUploadGrade(e.target.value)}
                className="w-full h-9 px-3 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
            <Button variant="outline" size="sm" onClick={() => setIsUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                const cleanTitle = selectedFile
                  ? selectedFile.name.replace(/\.[^/.]+$/, '')
                  : `${uploadSubject} Curriculum Textbook`;
                const newBook: Textbook = {
                  id: `tb-${Date.now()}`,
                  title: cleanTitle,
                  board: 'Federal Board (FBISE)',
                  subject: uploadSubject.trim() || 'General',
                  grade: uploadGrade.trim() || 'Grade 10',
                  publisher: 'Al Miftah Curriculum Upload',
                  totalChapters: 1,
                  totalPages: 24,
                  indexedPassages: 14,
                  ocrAccuracy: 98.4,
                  language: 'English',
                  updatedAt: new Date().toISOString().split('T')[0],
                  status: 'indexed',
                };
                setTextbooks((prev) => [newBook, ...prev]);
                setSelectedBook(newBook);
                setSelectedFile(null);
                setIsUploadModalOpen(false);
                showToast({
                  type: 'success',
                  message: 'Textbook ingested & added to library.',
                  description: `${newBook.title} (${newBook.grade}) is ready for chapter mapping.`,
                });
              }}
            >
              Start Ingestion Pipeline
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
