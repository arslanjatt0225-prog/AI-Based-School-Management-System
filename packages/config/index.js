const APP_CONFIG = {
  name: "SchoolPro",
  version: "1.0.0-phase1",
  tagline: "AI-Powered School Management & Examination SaaS",
  defaultTheme: "light",
  supportedBoards: [
    "Federal Board (FBISE)",
    "Punjab Board (BISE)",
    "Cambridge International (CAIE)",
    "Sindh Board (BIEK)",
    "KPK Board (BISE)"
  ],
  grades: ["Grade 6", "Grade 7", "Grade 8", "Grade 9 (SSC-I)", "Grade 10 (SSC-II)", "Grade 11 (HSSC-I)", "Grade 12 (HSSC-II)"],
  difficultyDistribution: {
    standard: { easy: 30, medium: 50, hard: 20 },
    foundational: { easy: 50, medium: 40, hard: 10 },
    rigorous: { easy: 20, medium: 50, hard: 30 }
  }
};
export {
  APP_CONFIG
};
