import { jsPDF } from "jspdf";
function generateQuestionPaperPDF(options) {
  const {
    school,
    paper,
    template = paper.template || "Classic Board Pattern",
    showLogo = true,
    showSlogan = true,
    showWritingLines = true,
    watermark = false
  } = options;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;
  const checkPageBreak = (neededHeight) => {
    if (y + neededHeight > pageHeight - 18) {
      addFooter(doc.getNumberOfPages());
      doc.addPage();
      y = margin;
      addHeaderMin();
    }
  };
  const addFooter = (pageNum) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.setDrawColor(200, 205, 215);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.text(`${school.name} \xB7 ${paper.academicSession} \xB7 Confidential Examination Paper`, margin, pageHeight - 8);
    doc.text(`Page ${pageNum}`, pageWidth - margin, pageHeight - 8, { align: "right" });
  };
  const addHeaderMin = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 110, 120);
    doc.text(`${school.name} \u2014 ${paper.paperTitle} (${paper.className} ${paper.section})`, margin, y);
    doc.text(`Total Marks: ${paper.totalMarks}`, pageWidth - margin, y, { align: "right" });
    y += 4;
    doc.setLineWidth(0.2);
    doc.setDrawColor(220, 225, 230);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  };
  if (watermark) {
    doc.setTextColor(240, 243, 246);
    doc.setFontSize(42);
    doc.setFont("helvetica", "bold");
    doc.text(school.name.toUpperCase(), pageWidth / 2, pageHeight / 2, {
      align: "center",
      angle: 45
    });
  }
  if (template === "Classic Board Pattern") {
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.6);
    doc.rect(margin, y, contentWidth, 24);
    doc.setLineWidth(0.2);
    doc.rect(margin + 1, y + 1, contentWidth - 2, 22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(school.name.toUpperCase(), pageWidth / 2, y + 7, { align: "center" });
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const subHeader = showSlogan && school.slogan ? school.slogan : `Affiliated with ${school.board || "Federal Board"} \xB7 ${school.district || ""}`;
    doc.text(subHeader, pageWidth / 2, y + 12, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 58, 138);
    doc.text(paper.paperTitle.toUpperCase(), pageWidth / 2, y + 17, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Academic Session: ${paper.academicSession}`, pageWidth / 2, y + 21, { align: "center" });
    y += 28;
  } else if (template === "Modern School Pattern") {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, 26, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text(school.name, margin + 5, y + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${school.campusName || "Main Campus"} \xB7 ${school.address || ""}`, margin + 5, y + 13);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text(paper.paperTitle, margin + 5, y + 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`SESSION: ${paper.academicSession}`, pageWidth - margin - 5, y + 8, { align: "right" });
    doc.text(`DATE: ${paper.examDate}`, pageWidth - margin - 5, y + 14, { align: "right" });
    doc.text(`CODE: ${paper.id.toUpperCase()}`, pageWidth - margin - 5, y + 20, { align: "right" });
    y += 30;
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(0, 0, 0);
    doc.text(school.name, pageWidth / 2, y + 5, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`${paper.paperTitle} \xB7 Session ${paper.academicSession}`, pageWidth / 2, y + 10, { align: "center" });
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.line(margin, y + 13, pageWidth - margin, y + 13);
    y += 16;
  }
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text("Student Name:", margin + 3, y + 5);
  doc.setDrawColor(180, 190, 200);
  doc.line(margin + 24, y + 5.5, margin + 75, y + 5.5);
  doc.text("Roll Number:", margin + 80, y + 5);
  doc.line(margin + 100, y + 5.5, margin + 135, y + 5.5);
  doc.text("Section:", margin + 140, y + 5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(paper.section || "A", margin + 155, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Class:", margin + 3, y + 11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(paper.className, margin + 14, y + 11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Subject:", margin + 45, y + 11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(paper.subjectName, margin + 58, y + 11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Date & Day:", margin + 105, y + 11);
  doc.text(`${paper.examDate}`, margin + 125, y + 11);
  doc.text("Duration:", margin + 3, y + 17);
  doc.setFont("helvetica", "bold");
  doc.text(`${paper.durationMinutes} Minutes (${Math.floor(paper.durationMinutes / 60)}h ${paper.durationMinutes % 60}m)`, margin + 18, y + 17);
  doc.setFont("helvetica", "normal");
  doc.text("Total Marks:", margin + 75, y + 17);
  doc.setFont("helvetica", "bold");
  doc.text(`${paper.totalMarks}`, margin + 94, y + 17);
  doc.setFont("helvetica", "normal");
  doc.text("Obtained Marks: [               ]", margin + 125, y + 17);
  y += 25;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("GENERAL INSTRUCTIONS:", margin, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("1. Read each question carefully before attempting. Write legibly using blue or black ink.", margin, y);
  y += 3.5;
  doc.text("2. Calculators are permitted only for approved scientific papers. No unauthorized paper or mobile phones.", margin, y);
  y += 3.5;
  doc.text("3. Section A is compulsory. Follow choice instructions strictly in Sections B and C.", margin, y);
  y += 6;
  paper.sections.forEach((sec, sIdx) => {
    checkPageBreak(20);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 7, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sec.name, margin + 3, y + 4.8);
    doc.text(`Total Marks: ${sec.totalMarks}`, pageWidth - margin - 3, y + 4.8, { align: "right" });
    y += 10;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const instrLines = doc.splitTextToSize(`Instructions: ${sec.instructions}`, contentWidth);
    doc.text(instrLines, margin, y);
    y += instrLines.length * 4 + 2;
    const sectionQuestions = paper.questions.filter(
      (q) => q.sectionId === sec.id || q.sectionName === sec.name
    );
    sectionQuestions.forEach((q, qIdx) => {
      checkPageBreak(sec.type === "mcq" ? 18 : sec.type === "short" ? 24 : 35);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      const qLabel = `Q${q.questionNumber || qIdx + 1}.`;
      doc.text(qLabel, margin, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 41, 59);
      const textLines = doc.splitTextToSize(q.questionText, contentWidth - 25);
      doc.text(textLines, margin + 10, y);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`[${q.marks} Mark${q.marks > 1 ? "s" : ""}]`, pageWidth - margin, y, { align: "right" });
      y += textLines.length * 4.5 + 1;
      if (q.questionTextUrdu) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        const urduLines = doc.splitTextToSize(`\u0627\u0631\u062F\u0648: ${q.questionTextUrdu}`, contentWidth - 25);
        doc.text(urduLines, margin + 10, y);
        y += urduLines.length * 4 + 1;
      }
      if (sec.type === "mcq" && q.options && q.options.length > 0) {
        const letters = ["(a)", "(b)", "(c)", "(d)"];
        const colW = (contentWidth - 10) / 2;
        q.options.forEach((opt, oIdx) => {
          const col = oIdx % 2;
          const row = Math.floor(oIdx / 2);
          const optX = margin + 10 + col * colW;
          const optY = y + row * 5;
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8);
          doc.setTextColor(71, 85, 105);
          doc.text(letters[oIdx] || `(${oIdx + 1})`, optX, optY);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(30, 41, 59);
          doc.text(opt, optX + 8, optY);
        });
        y += Math.ceil(q.options.length / 2) * 5 + 3;
      }
      if (showWritingLines && (sec.type === "short" || sec.type === "long")) {
        const lineCount = sec.type === "short" ? 3 : 7;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        for (let l = 0; l < lineCount; l++) {
          doc.line(margin + 10, y + l * 4.5, pageWidth - margin, y + l * 4.5);
        }
        y += lineCount * 4.5 + 3;
      } else {
        y += 2;
      }
    });
    y += 4;
  });
  checkPageBreak(12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("*** END OF QUESTION PAPER ***", pageWidth / 2, y + 4, { align: "center" });
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    addFooter(i);
  }
  return doc;
}
function generateAnswerKeyPDF(options) {
  const { school, paper } = options;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;
  const checkPageBreak = (neededHeight) => {
    if (y + neededHeight > pageHeight - 16) {
      addFooter(doc.getNumberOfPages());
      doc.addPage();
      y = margin;
    }
  };
  const addFooter = (pageNum) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.setDrawColor(200, 205, 215);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.text(`${school.name} \xB7 STRICTLY CONFIDENTIAL \xB7 FACULTY ANSWER KEY`, margin, pageHeight - 8);
    doc.text(`Page ${pageNum}`, pageWidth - margin, pageHeight - 8, { align: "right" });
  };
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(239, 68, 68);
  doc.rect(margin, y, contentWidth, 26, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(153, 27, 27);
  doc.text("OFFICIAL ANSWER KEY & MARKING SCHEME", pageWidth / 2, y + 8, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`${paper.paperTitle} \u2014 ${paper.className} (${paper.section})`, pageWidth / 2, y + 14, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Verified by: ${paper.approvedBy || "Senior Academic Board"} \xB7 Total Marks: ${paper.totalMarks} \xB7 Pass Threshold: ${paper.passingMarks}`,
    pageWidth / 2,
    y + 20,
    { align: "center" }
  );
  y += 32;
  const mcqQuestions = paper.questions.filter((q) => q.type === "mcq");
  if (mcqQuestions.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("SECTION A: OBJECTIVE MCQ QUICK EVALUATION GRID", margin, y);
    y += 5;
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 6, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("Q#", margin + 3, y + 4.2);
    doc.text("Correct Option", margin + 15, y + 4.2);
    doc.text("Answer Text / Explanation", margin + 50, y + 4.2);
    doc.text("Source Textbook & Page", pageWidth - margin - 40, y + 4.2);
    y += 7;
    const letters = ["(a)", "(b)", "(c)", "(d)"];
    mcqQuestions.forEach((q) => {
      checkPageBreak(8);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text(`Q${q.questionNumber}`, margin + 3, y + 4);
      const optLetter = q.correctOptionIndex !== void 0 ? letters[q.correctOptionIndex] : "(a)";
      const optText = q.options && q.correctOptionIndex !== void 0 ? q.options[q.correctOptionIndex] : q.expectedAnswer;
      doc.setTextColor(16, 185, 129);
      doc.text(optLetter, margin + 15, y + 4);
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "normal");
      doc.text(optText.substring(0, 50), margin + 50, y + 4);
      doc.setTextColor(100, 116, 139);
      doc.text(`p. ${q.sourcePage || 1} \xB7 ${q.chapterTitle.substring(0, 24)}`, pageWidth - margin - 40, y + 4);
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + 5.5, pageWidth - margin, y + 5.5);
      y += 6.5;
    });
    y += 6;
  }
  const subjectiveQuestions = paper.questions.filter((q) => q.type !== "mcq");
  if (subjectiveQuestions.length > 0) {
    checkPageBreak(15);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("SECTIONS B & C: DESCRIPTIVE MARKING SCHEME & MODEL ANSWERS", margin, y);
    y += 6;
    subjectiveQuestions.forEach((q) => {
      checkPageBreak(25);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 6, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(30, 58, 138);
      doc.text(`Q${q.questionNumber}. ${q.questionText.substring(0, 75)}...`, margin + 3, y + 4.2);
      doc.text(`[${q.marks} Marks]`, pageWidth - margin - 3, y + 4.2, { align: "right" });
      y += 8;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text("Model Answer:", margin + 3, y);
      y += 3.5;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      const answerLines = doc.splitTextToSize(q.expectedAnswer, contentWidth - 6);
      doc.text(answerLines, margin + 3, y);
      y += answerLines.length * 3.8 + 2;
      if (q.markingScheme && q.markingScheme.length > 0) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(217, 119, 6);
        doc.text("Marking Allocation Breakdown:", margin + 3, y);
        y += 3.5;
        doc.setFont("helvetica", "normal");
        doc.setTextColor(71, 85, 105);
        q.markingScheme.forEach((rubric) => {
          doc.text(`\u2022 ${rubric}`, margin + 6, y);
          y += 3.5;
        });
      }
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(`Verified against: ${q.sourceTextbook || "National Textbook"}, ${q.chapterTitle}, Page ${q.sourcePage}. Outcome: ${q.learningOutcome}`, margin + 3, y);
      y += 6;
    });
  }
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    addFooter(i);
  }
  return doc;
}
function downloadPaperPDF(options, mode = "paper") {
  const { school, paper } = options;
  const sanitize = (str) => str.replace(/[^a-zA-Z0-9_-]/g, "_");
  if (mode === "paper" || mode === "both") {
    const doc = generateQuestionPaperPDF(options);
    const fileName = `${sanitize(school.name)}-Class-${sanitize(paper.className)}-${sanitize(paper.subjectName)}-${sanitize(paper.examinationName || "Exam")}.pdf`;
    doc.save(fileName);
  }
  if (mode === "answer-key" || mode === "both") {
    const answerKeyDoc = generateAnswerKeyPDF(options);
    const answerKeyFileName = `${sanitize(school.name)}-Class-${sanitize(paper.className)}-${sanitize(paper.subjectName)}-ANSWER_KEY.pdf`;
    answerKeyDoc.save(answerKeyFileName);
  }
}
export {
  downloadPaperPDF,
  generateAnswerKeyPDF,
  generateQuestionPaperPDF
};
