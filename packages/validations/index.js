function validateQuestion(data) {
  const errors = {};
  if (!data.questionText || data.questionText.trim().length < 5) {
    errors.questionText = "Question statement must be at least 5 characters long";
  }
  if (data.type === "mcq") {
    if (!data.options || data.options.length < 4) {
      errors.options = "MCQs must provide exactly 4 options";
    } else {
      const emptyOptIndex = data.options.findIndex((opt) => !opt || opt.trim() === "");
      if (emptyOptIndex !== -1) {
        errors[`option_${emptyOptIndex}`] = `Option ${String.fromCharCode(65 + emptyOptIndex)} cannot be empty`;
      }
    }
    if (data.correctOptionIndex === void 0 || data.correctOptionIndex < 0 || data.correctOptionIndex > 3) {
      errors.correctOptionIndex = "Please mark one option as the correct key";
    }
  }
  if ((data.type === "short" || data.type === "long") && (!data.expectedAnswer || data.expectedAnswer.trim().length < 10)) {
    errors.expectedAnswer = "Rubric / expected answer key must have sufficient explanation";
  }
  if (!data.marks || data.marks <= 0) {
    errors.marks = "Marks must be greater than 0";
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}
function validateBlueprint(data) {
  const errors = {};
  if (!data.title || data.title.trim() === "") {
    errors.title = "Blueprint examination title is required";
  }
  if (!data.totalMarks || data.totalMarks < 10) {
    errors.totalMarks = "Total marks must be at least 10";
  }
  if (!data.durationMinutes || data.durationMinutes < 15) {
    errors.durationMinutes = "Duration must be at least 15 minutes";
  }
  if (data.difficultyTotal !== void 0 && data.difficultyTotal !== 100) {
    errors.difficultyTotal = `Difficulty distribution must sum to 100% (currently ${data.difficultyTotal}%)`;
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}
export {
  validateBlueprint,
  validateQuestion
};
