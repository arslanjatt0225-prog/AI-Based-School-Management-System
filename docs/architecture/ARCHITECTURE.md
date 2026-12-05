# SchoolPro Monorepo & System Architecture

## Overview
SchoolPro is an enterprise-grade, multi-tenant AI-powered School Management and Examination SaaS platform. This document outlines the architectural blueprint, tenancy boundary model, modular package boundaries, and frontend-to-backend progression roadmap.

## 1. Monorepo Structure
```
SchoolPro/
├── apps/
│   ├── web/                    # Primary Next.js / React 19 Frontend SaaS Portal
│   └── api/                    # Future backend microservices (Node/Express/FastAPI)
├── packages/
│   ├── types/                  # Shared TypeScript models (School, Question, Blueprint, Student)
│   ├── validations/            # Zod & pure validation rules for question/blueprint validation
│   ├── config/                 # Common configuration, boards, grading systems
│   └── ui/                     # Reusable design primitives
├── docs/
│   ├── architecture/           # Architecture & multi-tenant isolation documentation
│   ├── requirements/           # Functional specifications & user stories
│   └── evaluation/             # Testing criteria & phase deliverables checklist
├── pnpm-workspace.yaml
└── package.json
```

## 2. Multi-Tenant Isolation Strategy (Future Backend Compatibility)
- **Tenant Scope Identifier**: Every entity (Student, Teacher, Textbook, Question, Blueprint, Exam, FeeChallan) includes a mandatory `schoolId` foreign key.
- **Role-Based Access Control (RBAC)**:
  1. `super-admin`: Platform operator across all tenant schools.
  2. `school-admin`: Tenant manager with school-wide read/write permissions.
  3. `teacher`: Scoped to assigned subjects and classes.
  4. `accountant`: Scoped to fees, challans, and collections.
  5. `receptionist`: Scoped to admissions and student registration.
  6. `student`: Self-service portal scoped exclusively to the student's personal records.

## 3. AI Examination Pipeline Modules
- **C1: Textbook Ingestion**: Ingests textbook PDFs, runs page-level Urdu and English OCR, segments into chapters and sections, and extracts verifiable learning outcomes with bounding-box passage anchors.
- **C2: Source-Grounded Question Generation**: Enforces source passage traceability. Every generated item cites textbook ID, chapter, page number, and original passage excerpt.
- **C3: Blueprint Assembly**: Algorithmic assembly balancing Bloom taxonomy, chapter weightage, and difficulty parameters with Federal and Cambridge board templates.
- **C4: Duplicate Detection & Difficulty Calibration**: Compares semantic embeddings against historical question bank items to avoid repetition; recalculates item difficulty dynamically using classical test theory (Item Difficulty $p$-value and Discrimination Index $D$).
- **C5: Item Analysis & Feedback Loop**: Post-exam psychometric feedback identifying flawed items and recommending targeted remediation questions.
- **C6: Messaging & Notifications**: Tenant WhatsApp notifications for attendance alerts, fee challans, and date sheets.
