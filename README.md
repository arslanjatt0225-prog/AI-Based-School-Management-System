# SchoolPro — AI-Powered School Management & Examination SaaS (Phase 1)

**SchoolPro** is an enterprise-grade, multi-tenant SaaS platform engineered for modern schools, featuring source-grounded AI textbook ingestion, curriculum mapping, blueprint-based examination paper assembly, psychometric item analysis, student assessment, attendance, and fee management.

> **Phase 1 Status**: Complete Frontend Foundation & Architecture established. All routes, interactive modules, realistic academic mock data, and role personas are implemented without backend stubs or dead clicks.

---

## 1. Monorepo & Folder Architecture

```
SchoolPro/
├── apps/
│   └── web/                   # Primary Web Application UI (React 19 / TypeScript / Vite / Tailwind)
├── packages/
│   ├── types/                 # Shared domain interfaces (School, Textbook, Question, Blueprint)
│   ├── validations/           # Strict validation schemas for questions and blueprints
│   ├── config/                # Platform configuration, supported curriculum boards & grades
│   └── ui/                    # Reusable UI component library
├── docs/
│   ├── architecture/          # Multi-tenancy isolation and future backend design
│   ├── requirements/          # Phase 1 specifications and non-goals
│   └── evaluation/            # Phase deliverables and verification checklist
├── public/
│   ├── logo/schoolpro-logo.svg# Vector brand insignia
│   └── manifest.json          # PWA Web App Manifest
├── src/
│   ├── components/            # Sidebar, Header, Modal, Card, Button, Input, Select
│   ├── features/              # Feature-based architecture
│   │   ├── dashboard/         # Super Admin, School Admin & Role Dashboards
│   │   ├── textbooks/         # C1: Textbook Ingestion & OCR Review
│   │   ├── questions/         # C2: Source-Grounded Question Generation & Bank
│   │   ├── papers/            # C3: Blueprint Builder & C4: Duplicate Detection
│   │   ├── analytics/         # C5: Item Analysis & Classical Test Theory
│   │   ├── security/          # C6: Tenant Roles & WhatsApp Messaging Queue
│   │   ├── students/          # Student directory & Excel batch import
│   │   ├── attendance/        # Daily register, tap-to-mark touch grid, QR badge
│   │   ├── fees/              # Monthly challans, 3-copy bank voucher, defaulters
│   │   ├── reports/           # English, Urdu RTL, and Bilingual report cards
│   │   ├── academic/          # Classes, subjects, and marks entry
│   │   └── settings/          # Institution metadata & AI grounding safeguards
│   ├── hooks/                 # usePWAInstall, useOnlineStatus
│   └── services/              # Realistic academic mock data store
```

---

## 2. Core Color Palette & Design System

- **Primary Navy**: `#0F172A`
- **Primary Blue**: `#2563EB`
- **Blue Background**: `#EFF6FF`
- **Main Background**: `#F8FAFC`
- **Card Background**: `#FFFFFF`
- **Borders**: `#E2E8F0`
- **Success / Warning / Danger**: `#16A34A` / `#D97706` / `#DC2626`
- **Typography**: Plus Jakarta Sans (Clean geometric body & display) + JetBrains Mono (Tabular numerals & IDs)

---

## 3. Role-Based Personas Supported

Use the **Role Switcher** in the top navigation header to test any role:
1. **Super Admin**: Platform-wide tenant governance, school registrations, multi-tenant analytics, system audit trails.
2. **School Admin**: Full school overview, curriculum, textbooks, examination assembly, attendance, fees, and messaging.
3. **Teacher**: My classes, daily attendance, question bank contribution, AI question generation, and marks entry.
4. **Accountant**: Fee structures, monthly 3-copy bank challans, realized collections, and defaulter tracking.
5. **Receptionist**: New student admissions, directory search, and Excel roster batch import.
6. **Student**: Personal attendance rate, subject marks, term results, and downloadable report cards (strictly scoped to self).

---

## 4. AI Examination System (C1 – C6)

- **C1. Textbook Ingestion & Curriculum Mapping**: Multi-book library (Physics, Chemistry, Computer Science, Urdu), PDF ingestion area, chapter segmentation, and side-by-side English/Urdu OCR transcription audit.
- **C2. Source-Grounded Question Generation**: Form targeting textbook chapters, Bloom taxonomy, cognitive difficulty, 4-option MCQ editor with marked keys, and verifiable page-linked passage citations.
- **C3. Blueprint-Based Paper Assembly**: Board pattern configuration (Federal FBISE, Cambridge, Standard), difficulty balance sliders ($p$-ratio), and print-ready examination paper generator.
- **C4. Duplicate Detection & Calibration**: Semantic cosine similarity flags, side-by-side comparison with historical exam papers, and empirical difficulty calibration.
- **C5. Item Analysis & Feedback**: Classical Test Theory metrics (Difficulty Index $p$ and Discrimination Power $D$), student weak topics detection, and automated remediation loop.
- **C6. Tenant Security & WhatsApp Messaging**: Multi-tenant RBAC permissions matrix, live audit stream, and parent WhatsApp dispatch status queue (Delivered, Queued, Retrying).

---

## 5. PWA (Progressive Web App) Compliance

- Complete `manifest.json` with standalone display, `#0F172A` theme color, and icons.
- In-app install banner with iOS Safari guidance modal.
- Real-time offline connectivity status banner (`useOnlineStatus`).
