# HunarSetu

**Your Craft. Your Identity. Your Market.**

HunarSetu is an AI-assisted product digitization platform designed to help traditional artisans turn product photographs and spoken Hindi descriptions into structured, editable digital product catalogues.

The V1 prototype focuses on the artisan-side catalogue creation workflow: upload a product image, describe the product in Hindi, generate bilingual catalogue content, review and edit the result, and save the product record.

> **Project status:** V1 prototype. This repository documents the current working scope; it is not a claim that the full buyer marketplace or production deployment is complete.

---

## Table of contents

- [Problem](#problem)
- [Solution](#solution)
- [V1 features](#v1-features)
- [How it works](#how-it-works)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [ML background-removal service](#ml-background-removal-service)
- [API overview](#api-overview)
- [Database and image storage](#database-and-image-storage)
- [Current limitations](#current-limitations)
- [Future scope](#future-scope)
- [Contributing](#contributing)

---

## Problem

Many traditional artisans have limited access to digital tools and online markets. Creating professional product listings can be difficult when it requires writing descriptions, choosing categories, preparing product photographs, and working in unfamiliar languages.

HunarSetu aims to reduce this effort through a simple, conversation-driven product cataloguing workflow.

## Solution

An artisan can provide a product photograph and describe the item in Hindi. HunarSetu uses AI to generate structured catalogue information, including bilingual product content and suggested attributes. The artisan can review and edit the generated information before saving it.

The goal is to make product digitization more accessible while keeping the artisan in control of the final listing.

## V1 features

- **Product image upload:** Upload and preview a product photograph.
- **Background removal:** Send an image to the U²-Net inference service and receive a transparent PNG.
- **Hindi voice input:** Capture a spoken product description using the browser's Web Speech API with the `hi-IN` language setting.
- **AI catalogue generation:** Use the Gemini API to generate structured product information from the image and transcript.
- **Bilingual catalogue content:** Generate Hindi and English product titles and descriptions.
- **Editable review:** Review and edit the generated catalogue before saving.
- **Product management:** Create, retrieve, update, and delete product records.
- **Artisan dashboard:** View saved product records from the backend.

## How it works

1. The artisan opens the Product Studio.
2. The artisan uploads a product photograph.
3. The artisan describes the product in Hindi using voice input or the available text input.
4. The backend sends the image and description to Gemini for catalogue generation.
5. The artisan reviews and edits the suggested catalogue fields.
6. The product information is saved to the database.
7. Saved products appear in the artisan dashboard and can be managed later.

Background removal is an optional image-processing step and depends on the Kaggle inference notebook and its active tunnel.

## Architecture

```text
                         HUNARSETU V1

       Artisan
          |
          v
  Next.js / React frontend
  - Product Studio
  - Hindi voice input
  - Catalogue review and editing
  - Artisan dashboard
          |
          | HTTP API
          v
       FastAPI backend
       - Product endpoints
       - Image endpoints
       - Catalogue endpoint
          |
          +--------------------------+
          |                          |
          v                          v
    Gemini API                 Supabase PostgreSQL
    - Image + transcript       - Product metadata
    - Catalogue generation     - Product records
          |
          |
    Image background removal (optional)
          |
          v
    Cloudflare Quick Tunnel
          |
          v
    Kaggle inference notebook
    - FastAPI inference service
    - U²-Net
    - ONNX Runtime
          |
          v
    Transparent PNG returned
```

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Voice input | Browser Web Speech API (`hi-IN`) |
| Backend | Python, FastAPI |
| AI catalogue generation | Google Gemini API |
| Image background removal | U²-Net, ONNX Runtime |
| ML runtime | Kaggle Notebook |
| Temporary inference connectivity | Cloudflare Quick Tunnel |
| Database | Supabase PostgreSQL |
| Database access | SQLAlchemy, Psycopg 3 |

---

## Repository structure

```text
HunarSetu/
├── frontend/
│   ├── src/
│   │   └── app/
│   │       ├── artisan/
│   │       │   ├── dashboard/
│   │       │   └── products/
│   │       ├── globals.css
│   │       ├── layout.tsx
│   │       └── page.tsx
│   ├── public/
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── database.py
│   │   └── models.py
│   └── requirements.txt
│
├── ml/
│   ├── notebooks/
│   │   └── background_removal.ipynb
│   ├── README.md
│   └── requirements.txt
│
├── .gitignore
└── README.md
```

The backend application package is located at `backend/app`. The Python virtual environment is local and should not be committed.

## Getting started

### Prerequisites

Install the following before running the project:

- Python 3.12
- Node.js and npm
- Git
- A Supabase project and PostgreSQL connection string
- A Google Gemini API key

For the optional background-removal workflow, you also need a Kaggle account with notebook GPU access and a Cloudflare Quick Tunnel.

### 1. Clone the repository

```bash
git clone https://github.com/adarshkumar-rgb/Hunarsethu.git
cd Hunarsethu
```

### 2. Set up the backend

Open a terminal in the repository root:

```bash
cd backend

python -m venv .venv
```

Activate the environment.

**Windows Command Prompt:**

```cmd
.venv\Scripts\activate
```

**Windows PowerShell:**

```powershell
.\.venv\Scripts\Activate.ps1
```

Install the backend dependencies:

```bash
pip install -r requirements.txt
```

Configure the environment variables required by the backend (see [Environment configuration](#environment-configuration)).

Start the API from the `backend` directory:

```bash
uvicorn app.main:app --reload --port 8000
```

Backend URLs:

- API: `http://localhost:8000`
- Swagger documentation: `http://localhost:8000/docs`

### 3. Set up the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Start the development server:

```bash
npm run dev
```

Open:

- Application: `http://localhost:3000`
- Artisan dashboard: `http://localhost:3000/artisan/dashboard`

Keep the backend and frontend terminals running while using the application.

---

## Environment configuration

Never commit real API keys, passwords, database URLs, Kaggle tokens, or tunnel credentials.

Configure the backend with the variables expected by the backend code. The deployment values should be supplied through local environment files or the hosting environment.

Example variable names (replace the placeholders locally):

```env
GEMINI_API_KEY=your_gemini_api_key
DATABASE_URL=your_supabase_postgresql_connection_string
KAGGLE_INFERENCE_URL=https://your-current-tunnel-url
KAGGLE_INFERENCE_TOKEN=your_inference_bearer_token
```

The exact environment variable names must match the configuration read by the checked-in backend code. Do not commit a populated `.env` file.

For the frontend, use:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Only public, browser-safe values should use the `NEXT_PUBLIC_` prefix. Never put secret keys in frontend environment variables.

---

## ML background-removal service

The ML module is in [`ml/`](ml/). It contains the cleaned Kaggle notebook, dependencies, and module-specific instructions.

- Notebook: [`ml/notebooks/background_removal.ipynb`](ml/notebooks/background_removal.ipynb)
- ML setup guide: [`ml/README.md`](ml/README.md)
- Dependencies: [`ml/requirements.txt`](ml/requirements.txt)

The notebook runs a FastAPI inference service using U²-Net through ONNX Runtime. A Cloudflare Quick Tunnel can expose the notebook service to the backend.

### Running the inference service

1. Open the notebook in Kaggle.
2. Select a GPU accelerator if available.
3. Add the inference bearer token as a Kaggle Notebook Secret.
4. Run the notebook cells in order.
5. Start the inference API and the Cloudflare Quick Tunnel.
6. Update the backend's local inference URL and token configuration with the current values.
7. Keep the Kaggle session and tunnel running while testing background removal.

The Quick Tunnel URL is temporary and may change when the tunnel is restarted. The inference service is intended for the V1 prototype/demo workflow, not permanent production hosting.

---

## API overview

The backend exposes the following application routes:

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/v1/products` | Create a product |
| `GET` | `/api/v1/products?limit=100` | List products |
| `GET` | `/api/v1/products/{product_id}` | Retrieve a product |
| `PUT` | `/api/v1/products/{product_id}` | Update a product |
| `DELETE` | `/api/v1/products/{product_id}` | Delete a product |
| `POST` | `/api/v1/images/upload` | Upload a product image |
| `POST` | `/api/v1/images/{image_id}/remove-background` | Request background removal |
| `POST` | `/api/v1/catalog/correct` | Generate/correct catalogue content |

For request and response schemas, run the backend and open `http://localhost:8000/docs`.

---

## Database and image storage

HunarSetu uses Supabase PostgreSQL to store product metadata. The backend accesses the database through SQLAlchemy and Psycopg 3.

In the current V1 prototype:

- Product metadata is stored in Supabase.
- Product image files are stored and served from the backend's local upload directory.
- Product records support create, read, update, and delete operations.
- Full authentication and artisan-specific product ownership/access control are not yet implemented.

Do not treat the current prototype as providing production-grade multi-user data isolation.

---

## Current limitations

HunarSetu V1 is a working prototype of the artisan-side product digitization workflow. The following are not yet complete production capabilities:

- User authentication and artisan-specific access control.
- Row Level Security policies tied to authenticated artisan identities.
- Persistent cloud object storage for product images.
- A public buyer marketplace, buyer enquiries, payments, or logistics.
- Permanent hosted ML inference; the current background-removal demo depends on a running Kaggle session and temporary tunnel.
- Production deployment, security hardening, monitoring, and load testing.

## Future scope

Potential next steps include:

- Artisan authentication and ownership-based access policies.
- Cloud image storage and optimized image delivery.
- Production hosting for the ML inference service.
- AI-assisted photo enhancement while preserving the actual product.
- Buyer-facing product discovery and marketplace features.
- Enquiries and order-management workflows.
- Deployment hardening, monitoring, and performance testing.

## Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make and test your changes.
4. Submit a pull request with a clear description.

Please do not commit credentials, private datasets, generated model weights, local uploads, virtual environments, or other sensitive files.

---

## Project

**HunarSetu — Your Craft. Your Identity. Your Market.**

Repository: [github.com/adarshkumar-rgb/Hunarsethu](https://github.com/adarshkumar-rgb/Hunarsethu)
