# ProcureAI

Evidence-first government procurement compliance and bid preparation portal for MSMEs and vendors.

## Project Overview

ProcureAI is a comprehensive procurement compliance and bid preparation platform designed to streamline the government tender process for MSMEs and vendors. The system automates evidence collection, requirement extraction, compliance analysis, and bid readiness assessment through AI-powered document processing and deterministic rule evaluation.

## Problem Statement

Government procurement processes are often complex, time-consuming, and difficult for MSMEs to navigate. Key challenges include:

- Manual evidence collection and verification from multiple sources
- Complex tender requirement analysis and compliance checking
- Lack of transparent evaluation criteria
- Time-consuming bid preparation and documentation
- Difficulty in tracking capability compliance across multiple tenders
- Inefficient corrigendum and amendment management

ProcureAI addresses these challenges by providing an integrated platform that automates document processing, extracts key procurement evidence, and generates compliance matrices to help vendors understand their readiness status.

## Key Features

### Backend Features (FastAPI)

- Evidence Upload & Processing with SHA256 hashing
- AI-Powered Extraction using Gemini API with deterministic mock fallback
- Tender Requirement Extraction with rule-based evaluation
- Compliance Matrix Generation evaluating status (PASS/FAIL/REVIEW/MISSING/CONFLICT)
- Corrigendum Management with upload, processing, acknowledgment, and retry
- Vendor Capability Tracking with categorization (Identity, Financial, Experience, Certifications, Technical, Authorization)
- Vendor Intelligence with risk detection, benefit analysis, and readiness scoring
- In-Memory and PostgreSQL repository support

### Frontend Features (Vite + React 19 + TypeScript)

- Dashboard overview with tender status and bid readiness
- Compliance Matrix interactive evaluation grid
- Evidence Investigation with logic trace and document viewer
- Capability Passport for vendor capability management
- Evidence Vault with metadata and hash verification
- Corrigendum & Diff upload and comparison
- Bid Readiness Center with real-time scoring
- Activity & Audit Trail with complete operation logging
- Role-Based Access (Owner, Admin, Bid Manager, Compliance Reviewer, Contributor, Viewer)

### Vendor Portal Features

- Tender upload and processing
- Evidence upload with capability linking
- Compliance matrix visualization
- Corrigendum management
- Bid readiness assessment
- Government tender link integration

## Technology Stack

- **Backend**: FastAPI, PostgreSQL, Google Generative AI (Gemini), PyPDF2
- **Frontend**: Vite 6, React 19, TypeScript, Tailwind CSS v4
- **Vendor Portal**: Vite 6, React 19, TypeScript, Tailwind CSS v4
- **Infrastructure**: Docker, PowerShell startup scripts

## Installation

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Vendor Portal

```bash
cd procureai-vendor-portal
npm install
npm run dev
```

## License

MIT License - see LICENSE file

## System Architecture

### Data Flow

1. **Evidence Upload**: Vendor uploads PDF → FastAPI receives file → SHA256 hashing → Storage in filesystem/PostgreSQL
2. **Extraction Pipeline**: Extractor (Gemini or mock) processes PDF → Extracts key fields (annual_turnover, PAN, GSTIN, Udyam, etc.) → Stores extractions with confidence scores
3. **Requirement Evaluation**: extracted fields matched against tender requirements → Rule-based evaluation (>=, ==, EXISTS, CONTAINS) → Status determination (PASS/FAIL/REVIEW/MISSING/CONFLICT)
4. **Compliance Matrix**: Aggregated evaluation results organized into matrix format → Visualization in frontend
5. **Vendor Intelligence**: Risk detection, benefit analysis, expiry tracking derived from evaluations and evidence
6. **Corrigendum Processing**: Amendment extraction → Change tracking → Re-evaluation of compliance matrix

### Key Components

- **Repository Pattern**: InMemoryRepository (test) / PostgresRepository (production) with idempotent schema initialization
- **Extractor Strategy**: DeterministicMockExtractor / GeminiDocumentExtractor / TenderRequirementExtractor
- **Lifecycle Management**: Evidence (UPLOADED/PROCESSING/COMPLETED/FAILED), Tender (UPLOADED/PROCESSING/READY/EVALUATED/CORRIGENDUM_UPDATED)
- **Audit Trail**: Complete event logging for all operations with provenance tracking (AI_EXTRACTED, DETERMINISTIC_EVALUATED, VENDOR_VERIFIED, OFFICER_VERIFIED)
- **Configuration**: Pydantic Settings model with environment variable defaults and validation

## Installation Instructions

### Prerequisites

- Python 3.11+
- Node.js 18+ (with npm)
- PostgreSQL (for production) or Docker

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   # Or using Makefile:
   make install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   # Required: DATABASE_URL, GEMINI_API_KEY (if using Gemini extractor)
   ```

4. Initialize the database schema:
   ```bash
   python -m backend.app.db_schema.sql
   # Or via uvicorn startup (automatic)
   ```

5. Start the backend server:
   ```bash
   uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
   # Or using Makefile:
   make api
   ```

The backend will be available at http://localhost:8000 with automatic API documentation at http://localhost:8000/docs.

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install Node.js dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   # Default: http://localhost:3000
   ```

3. The frontend proxies API calls to the backend via Vite config:
   - /api/* → http://localhost:8000
   - /health → http://localhost:8000
```

## Project Folder Structure

```
SIH-PRG/
├── backend/                    # FastAPI Backend
│   ├── app/                    # Application source code
│   │   ├── __init__.py         # Package init
│   │   ├── main.py           # FastAPI app entry point
│   │   ├── config.py         # Environment configuration
│   │   ├── database.sql      # Database schema
│   │   ├── pipeline.py       # AI extraction pipeline
│   │   ├── core/           # Core business logic
│   │   ├── domain/           # Domain models
│   │   ├── api/            # API routes and handlers
│   │   ├── repository/     # Data repository layer
│   │   ├── storage/        # Object storage layer
│   │   ├── vendor_auth.py  # Vendor authentication
│   │   ├── vendor_tender.py # Tender extraction logic
│   │   ├── vendor_capability.py # Capability management
│   │   ├── vendor_intelligence.py # Intelligence analysis
│   │   └── vendor_evidence.py # Evidence management
│   ├── tests/                # Test suite
│   ├── requirements.txt      # Python dependencies
│   ├── Dockerfile            # Container definition
│   └── Makefile              # Build and test commands
├── frontend/                 # Government Portal (Vite + React)
│   ├── src/                  # Source code
│   │   ├── components/     # UI components
│   │   ├── lib/            # API clients and types
│   │   ├── pages/          # Page components
│   │   └── App.tsx         # Root component
│   ├── vite.config.ts      # Vite configuration
│   ├── tsconfig.json       # TypeScript config
│   └── README.md           # Frontend documentation
├── procureai-vendor-portal/  # Vendor Portal (React Vite)
│   ├── src/                # Source code
│   │   ├── components/   # UI components
│   │   ├── data/         # Mock data and types
│   │   ├── lib/          # API clients
│   │   └── App.tsx       # Root component
│   ├── package.json        # npm dependencies
│   ├── vite.config.ts    # Vite configuration
│   └── tsconfig.json     # TypeScript config
├── docker-compose.yml      # Docker infrastructure (PostgreSQL)
├── start-demo.ps1          # Demo startup script (PowerShell)
├── Makefile                # Build and test commands
├── .gitignore              # Git exclusion patterns
├── LICENSE                 # MIT license
└── .env.example            # Environment variables template
```

## System Architecture

### Data Flow

1. **Evidence Upload**: Vendor uploads PDF → FastAPI receives file → SHA256 hashing → Storage in filesystem/PostgreSQL
2. **Extraction Pipeline**: Extractor (Gemini or mock) processes PDF → Extracts key fields (annual_turnover, PAN, GSTIN, Udyam, etc.) → Stores extractions with confidence scores
3. **Requirement Evaluation**: extracted fields matched against tender requirements → Rule-based evaluation (>=, ==, EXISTS, CONTAINS) → Status determination (PASS/FAIL/REVIEW/MISSING/CONFLICT)
4. **Compliance Matrix**: Aggregated evaluation results organized into matrix format → Visualization in frontend
5. **Vendor Intelligence**: Risk detection, benefit analysis, expiry tracking derived from evaluations and evidence
6. **Corrigendum Processing**: Amendment extraction → Change tracking → Re-evaluation of compliance matrix

### Key Components

- **Repository Pattern**: InMemoryRepository (test) / PostgresRepository (production) with idempotent schema initialization
- **Extractor Strategy**: DeterministicMockExtractor / GeminiDocumentExtractor / TenderRequirementExtractor
- **Lifecycle Management**: Evidence (UPLOADED/PROCESSING/COMPLETED/FAILED), Tender (UPLOADED/PROCESSING/READY/EVALUATED/CORRIGENDUM_UPDATED)
- **Audit Trail**: Complete event logging for all operations with provenance tracking (AI_EXTRACTED, DETERMINISTIC_EVALUATED, VENDOR_VERIFIED, OFFICER_VERIFIED)
- **Configuration**: Pydantic Settings model with environment variable defaults and validation

## Installation Instructions

### Prerequisites

- Python 3.11+
- Node.js 18+ (with npm)
- PostgreSQL (for production) or Docker

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   # Or using Makefile:
   make install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   # Required: DATABASE_URL, GEMINI_API_KEY (if using Gemini extractor)
   ```

4. Initialize the database schema:
   ```bash
   python -m backend.app.db_schema.sql
   # Or via uvicorn startup (automatic)
   ```

5. Start the backend server:
   ```bash
   uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
   # Or using Makefile:
   make api
   ```

The backend will be available at http://localhost:8000 with automatic API documentation at http://localhost:8000/docs.

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install Node.js dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   # Default: http://localhost:3000
   ```

3. The frontend proxies API calls to the backend via Vite config:
   - /api/* → http://localhost:8000
   - /health → http://localhost:8000
```

## Future Enhancements

### Planned Features

- **Azure OpenAI Integration**: Full Azure OpenAI provider support for enterprise compliance
- **Advanced VLM Extraction**: Multi-modal large model processing for scanned documents and images
- **Real-time Collaboration**: Multi-user real-time editing and comment features
- **Advanced Analytics**: Predictive readiness scoring, trend analysis, and benchmarking
- **Integration APIs**: Government portal APIs (GeM, CPPP, etc.) integration
- **Mobile Responsiveness**: Full mobile-responsive design for all portal views
- **Export Functions**: PDF/CSV export of compliance matrices and evaluation reports
- **Workflow Engine**: BPMN-based workflow automation for tender processing
- **Template Library**: Pre-built tender template library with auto-population

### Technical Improvements

- **Async PDF Processing**: Enhanced parallel processing for large document sets
- **Caching Layer**: Redis caching for frequently accessed compliance matrices
- **Queue System**: Celery/Redis queue for background processing jobs
- **API Versioning**: Formal API versioning strategy
- **Contract Testing**: Pact contract testing for backend-frontend integration
- **Performance Optimization**: Query optimization and connection pooling
- **Security Hardening**: Enhanced authentication, rate limiting, and audit logging

## License

This project is licensed under the **MIT License**.

See the [LICENSE](LICENSE) file for full details.