import React, { useState } from 'react';
import {
  Printer,
  Download,
  X,
  FileText,
  CheckCircle2,
  Settings,
  Layers,
  Sparkles,
  Eye,
  FileCheck,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { GeneratedQuestionPaper, School, PDFTemplateType } from '../../types';
import { downloadPaperPDF, generateQuestionPaperPDF } from '../../services/pdfGenerator';

interface PaperPDFPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  paper: GeneratedQuestionPaper;
  school: School;
}

export const PaperPDFPreviewModal: React.FC<PaperPDFPreviewModalProps> = ({
  isOpen,
  onClose,
  paper,
  school,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<PDFTemplateType>(
    paper.template || 'Classic Board Pattern'
  );
  const [showLogo, setShowLogo] = useState(true);
  const [showSlogan, setShowSlogan] = useState(true);
  const [showWritingLines, setShowWritingLines] = useState(true);
  const [showWatermark, setShowWatermark] = useState(false);
  const [activeTab, setActiveTab] = useState<'paper' | 'answer-key'>('paper');

  const pdfOptions = {
    school,
    paper: { ...paper, template: selectedTemplate },
    template: selectedTemplate,
    showLogo,
    showSlogan,
    showWritingLines,
    watermark: showWatermark,
  };

  const handleDownloadPaper = () => {
    downloadPaperPDF(pdfOptions, 'paper');
  };

  const handleDownloadAnswerKey = () => {
    downloadPaperPDF(pdfOptions, 'answer-key');
  };

  const handleDownloadBoth = () => {
    downloadPaperPDF(pdfOptions, 'both');
  };

  const handleDirectPrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Print-Ready Examination Paper & Answer Key Preview"
      description="Inspect A4 layout formatting, switch board-certified templates, customize print parameters, and download official PDF files."
      maxWidth="4xl"
    >
      <div className="space-y-4 text-xs">
        {/* Controls Bar */}
        <div className="bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
          {/* View Tab */}
          <div className="flex items-center gap-1 bg-[#F3F4F6] dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] p-0.5 rounded-lg">
            <button
              onClick={() => setActiveTab('paper')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                activeTab === 'paper'
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
              }`}
            >
              Question Paper
            </button>
            <button
              onClick={() => setActiveTab('answer-key')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                activeTab === 'answer-key'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
              }`}
            >
              Faculty Answer Key
            </button>
          </div>

          {/* Template Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#1E1B2E] dark:text-[#F3F4F6] uppercase">Template:</span>
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value as PDFTemplateType)}
              className="h-8 bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg px-2.5 text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
            >
              <option value="Classic Board Pattern">Classic Board Pattern</option>
              <option value="Modern School Pattern">Modern School Pattern</option>
              <option value="Minimal Print Pattern">Minimal Print Pattern (Ink Saver)</option>
            </select>
          </div>

          {/* Customization Options */}
          <div className="flex items-center gap-3 text-[11px]">
            <label className="flex items-center gap-1.5 cursor-pointer text-[#1E1B2E] dark:text-[#F3F4F6]">
              <input
                type="checkbox"
                checked={showWritingLines}
                onChange={(e) => setShowWritingLines(e.target.checked)}
                className="rounded accent-[#4F46E5]"
              />
              Writing Lines
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-[#1E1B2E] dark:text-[#F3F4F6]">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => setShowWatermark(e.target.checked)}
                className="rounded accent-[#4F46E5]"
              />
              Watermark
            </label>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<Printer className="w-3.5 h-3.5" />}
              onClick={handleDirectPrint}
            >
              Print
            </Button>
            <Button
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={activeTab === 'paper' ? handleDownloadPaper : handleDownloadAnswerKey}
            >
              {activeTab === 'paper' ? 'Download Paper PDF' : 'Download Key PDF'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleDownloadBoth}
            >
              Download Both
            </Button>
          </div>
        </div>

        {/* Paper Document Preview Frame (A4 Aspect Ratio Container) */}
        <div className="bg-[#E5E7EB]/70 dark:bg-[#0F0E1A]/90 p-2 sm:p-6 rounded-xl overflow-y-auto max-h-[68vh] flex justify-center">
          <div
            id="printable-paper-view"
            className="bg-white text-slate-900 w-full max-w-[800px] shadow-xl p-4 sm:p-12 rounded-sm border border-slate-300 transition-all font-['Plus_Jakarta_Sans',sans-serif]"
          >
            {activeTab === 'paper' ? (
              // --- STUDENT QUESTION PAPER PREVIEW ---
              <div className="space-y-6">
                {/* Header Layout based on Template */}
                {selectedTemplate === 'Classic Board Pattern' ? (
                  <div className="border-2 border-slate-900 p-4 text-center space-y-1">
                    <h2 className="text-base sm:text-xl font-bold uppercase tracking-wider text-slate-900">
                      {school.name}
                    </h2>
                    <p className="text-xs italic text-slate-600">
                      {showSlogan && school.slogan ? school.slogan : `Affiliated with ${school.board || 'Federal Board'} · ${school.district || ''}`}
                    </p>
                    <h3 className="text-sm font-bold text-blue-900 uppercase pt-1">
                      {paper.paperTitle}
                    </h3>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Academic Session: {paper.academicSession} · SSC Annual / Term Examination
                    </p>
                  </div>
                ) : selectedTemplate === 'Modern School Pattern' ? (
                  <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{school.name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {school.campusName || 'Main Campus'} · {school.address}
                      </p>
                      <h3 className="text-sm font-bold text-blue-600 mt-2">{paper.paperTitle}</h3>
                    </div>
                    <div className="text-right text-xs space-y-0.5">
                      <p className="font-bold text-slate-700">SESSION: {paper.academicSession}</p>
                      <p className="text-slate-500">DATE: {paper.examDate}</p>
                      <p className="font-mono text-[11px] text-slate-400">PAPER: {paper.id.toUpperCase()}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center pb-3 border-b-2 border-slate-900">
                    <h2 className="text-lg font-bold text-slate-900 uppercase">{school.name}</h2>
                    <p className="text-xs text-slate-600">
                      {paper.paperTitle} · Session {paper.academicSession}
                    </p>
                  </div>
                )}

                {/* Candidate Info Grid Box */}
                <div className="border border-slate-300 p-3 bg-slate-50/50 rounded text-xs space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-slate-500">Student Name: </span>
                      <span className="inline-block border-b border-slate-400 w-36"></span>
                    </div>
                    <div>
                      <span className="text-slate-500">Roll Number: </span>
                      <span className="inline-block border-b border-slate-400 w-28"></span>
                    </div>
                    <div>
                      <span className="text-slate-500">Section: </span>
                      <span className="font-bold text-slate-900">{paper.section || 'A'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-200">
                    <div>
                      <span className="text-slate-500">Class: </span>
                      <span className="font-bold text-slate-900">{paper.className}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Subject: </span>
                      <span className="font-bold text-slate-900">{paper.subjectName}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Duration: </span>
                      <span className="font-bold text-slate-900">{paper.durationMinutes} Mins</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Total Marks: </span>
                      <span className="font-bold text-slate-900">{paper.totalMarks}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-2 pt-1 border-t border-slate-200 text-[11px]">
                    <span className="text-slate-500">Date: {paper.examDate}</span>
                    <span className="font-bold text-slate-700">Obtained Marks: [ ____________ / {paper.totalMarks} ]</span>
                  </div>
                </div>

                {/* Instructions */}
                <div className="text-[11px] text-slate-600 bg-amber-50/50 border border-amber-200/60 p-2.5 rounded">
                  <span className="font-bold text-slate-800">INSTRUCTIONS: </span>
                  Attempt all sections according to given instructions. Section A is compulsory. Write neatly in blue/black ink. Overwriting on MCQs carries zero credit.
                </div>

                {/* Sections & Questions */}
                <div className="space-y-6">
                  {paper.sections.map((sec, sIdx) => {
                    const sectionQuestions = paper.questions.filter(
                      (q) => q.sectionId === sec.id || q.sectionName === sec.name
                    );

                    return (
                      <div key={sec.id || sIdx} className="space-y-3">
                        {/* Section Header */}
                        <div className="bg-slate-100 border-y border-slate-300 py-1.5 px-3 flex justify-between items-center">
                          <span className="font-bold text-xs uppercase tracking-wide text-slate-900">
                            {sec.name}
                          </span>
                          <span className="font-mono font-bold text-xs text-slate-700">
                            Total Marks: {sec.totalMarks}
                          </span>
                        </div>

                        <p className="text-[11px] italic text-slate-600 px-1">
                          {sec.instructions}
                        </p>

                        {/* Questions List */}
                        <div className="space-y-4 pt-1">
                          {sectionQuestions.map((q, qIdx) => (
                            <div key={q.id || qIdx} className="space-y-2 text-xs">
                              {/* Question Heading */}
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                  <span className="font-bold text-slate-900 mr-2">
                                    Q{q.questionNumber || qIdx + 1}.
                                  </span>
                                  <span className="text-slate-900 leading-relaxed">
                                    {q.questionText}
                                  </span>
                                  {q.questionTextUrdu && (
                                    <p className="text-[11px] text-slate-600 italic mt-0.5">
                                      {q.questionTextUrdu}
                                    </p>
                                  )}
                                </div>
                                <span className="font-mono font-bold text-slate-600 shrink-0 text-xs">
                                  [{q.marks} Mark{q.marks > 1 ? 's' : ''}]
                                </span>
                              </div>

                              {/* MCQs Option Grid */}
                              {sec.type === 'mcq' && q.options && q.options.length > 0 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pl-3 sm:pl-6 pt-1 text-slate-800">
                                  {q.options.map((opt, oIdx) => {
                                    const letters = ['(a)', '(b)', '(c)', '(d)'];
                                    return (
                                      <div key={oIdx} className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-600">
                                          {letters[oIdx]}
                                        </span>
                                        <span>{opt}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Subjective Writing Lines */}
                              {showWritingLines && (sec.type === 'short' || sec.type === 'long') && (
                                <div className="pl-6 pt-1 space-y-3.5">
                                  {Array.from({ length: sec.type === 'short' ? 3 : 6 }).map((_, l) => (
                                    <div key={l} className="border-b border-dashed border-slate-300 h-1"></div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Footer Note */}
                <div className="pt-6 border-t border-slate-300 text-center text-slate-400 font-semibold text-[10px]">
                  *** END OF EXAMINATION PAPER · BEST OF LUCK ***
                </div>
              </div>
            ) : (
              // --- FACULTY ANSWER KEY & MARKING SCHEME PREVIEW ---
              <div className="space-y-6">
                <div className="bg-rose-50 border-2 border-rose-600 p-4 rounded text-center">
                  <span className="text-[10px] font-bold tracking-widest uppercase bg-rose-600 text-white px-2 py-0.5 rounded">
                    Strictly Confidential · Faculty Only
                  </span>
                  <h2 className="text-lg font-bold text-rose-950 mt-1">
                    OFFICIAL ANSWER KEY & MARKING SCHEME
                  </h2>
                  <p className="text-xs text-rose-800">
                    {paper.paperTitle} — {paper.className} ({paper.section})
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Approved by: {paper.approvedBy || 'Academic Council'} · Total Marks: {paper.totalMarks}
                  </p>
                </div>

                {/* MCQ Key Table */}
                <div className="space-y-2">
                  <h3 className="font-bold text-xs uppercase tracking-wide text-slate-900">
                    Section A: Multiple Choice Question Solutions
                  </h3>
                  <div className="border border-slate-300 rounded overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 text-slate-700 text-[10px] font-bold uppercase border-b border-slate-300">
                        <tr>
                          <th className="p-2">Q#</th>
                          <th className="p-2">Correct Option</th>
                          <th className="p-2">Answer Content</th>
                          <th className="p-2">Source Reference</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {paper.questions
                          .filter((q) => q.type === 'mcq')
                          .map((q) => {
                            const letters = ['(a)', '(b)', '(c)', '(d)'];
                            const correctLetter =
                              q.correctOptionIndex !== undefined ? letters[q.correctOptionIndex] : '(a)';
                            const correctText =
                              q.options && q.correctOptionIndex !== undefined
                                ? q.options[q.correctOptionIndex]
                                : q.expectedAnswer;

                            return (
                              <tr key={q.id}>
                                <td className="p-2 font-bold font-mono">Q{q.questionNumber}</td>
                                <td className="p-2 font-bold text-emerald-700">{correctLetter}</td>
                                <td className="p-2 text-slate-800">{correctText}</td>
                                <td className="p-2 text-slate-500 text-[11px]">
                                  {q.chapterTitle} (p. {q.sourcePage})
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Subjective Model Answers & Marking Schemes */}
                <div className="space-y-4">
                  <h3 className="font-bold text-xs uppercase tracking-wide text-slate-900">
                    Sections B & C: Subjective Marking Schemes & Model Answers
                  </h3>

                  {paper.questions
                    .filter((q) => q.type !== 'mcq')
                    .map((q) => (
                      <div key={q.id} className="p-3 bg-slate-50 border border-slate-300 rounded space-y-2">
                        <div className="flex justify-between items-start">
                          <span className="font-bold text-slate-900">
                            Q{q.questionNumber}. {q.questionText}
                          </span>
                          <span className="font-mono font-bold text-xs text-slate-600">
                            [{q.marks} Marks]
                          </span>
                        </div>

                        <div>
                          <span className="text-[11px] font-bold text-slate-700 block">Model Answer:</span>
                          <p className="text-xs text-slate-800 bg-white p-2 border border-slate-200 rounded mt-0.5">
                            {q.expectedAnswer}
                          </p>
                        </div>

                        {q.markingScheme && q.markingScheme.length > 0 && (
                          <div>
                            <span className="text-[11px] font-bold text-amber-800 block">
                              Marking Allocation Rubric:
                            </span>
                            <ul className="list-disc pl-5 text-xs text-slate-700 space-y-0.5 mt-0.5">
                              {q.markingScheme.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="text-[10px] text-slate-500 italic pt-1">
                          Source: {q.sourceTextbook || 'Textbook'}, {q.chapterTitle}, Page {q.sourcePage} · Outcome: {q.learningOutcome}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
