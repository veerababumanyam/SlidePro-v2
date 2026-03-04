<div align="center">
  <h1>SlideAgent Pro</h1>
  <p><strong>A Next-Generation AI Presentation Builder powered by Multi-Agent Architecture</strong></p>
</div>


SlideAgent Pro transforms your ideas and raw data into polished, professional presentations. Utilizing a Google Genkit-powered multi-agent pipeline, it researches topics, fact-checks information, analyzes custom datasets, and generates beautiful slides with a "Liquid Glass" aesthetic.

---

## ✨ Features

*   **Multi-Agent Orchestration**: Specialized agents for Research, Outlining, Drafting, Critiquing, Fact-Checking, and Data Analysis ensure high-quality and accurate content.
*   **"Liquid Glass" UI**: A premium, modern interface built with React 19, Tailwind CSS, and Framer Motion.
*   **Real-time AI Chat**: Collaborate with the AI Agent Coworker to generate drafts, refine messaging, and provide feedback.
*   **Custom Data Ingestion**: Upload `.csv` datasets directly into the chat. The Data Agent will extract insights and statistics and seamlessly integrate them into the presentation narrative.
*   **Inline Editing (WYSIWYG)**: Don't like a specific bullet point? Click and type directly on the slide to edit it without needing to prompt the AI.
*   **Persistent Deck Library**: Save your presentations to a local database (SQLite) and load them later via the clean Go backend API.
*   **Export Options**: Export your finished decks to PDF securely.

## 🏗 Architecture

**SlideAgent Pro** strictly adheres to a three-plane architecture:

1.  **Data Plane**: `sqlite3` via `sqlx` (Go). Handles persistence of users, decks, and logs.
2.  **Intelligence Plane**: Orchestrated by Google Genkit. Multiple independent agent flows written in Go execute focused intelligent tasks.
3.  **Action Plane**: A React 19 SPA.

### Tech Stack
*   **Frontend**: React 19, Vite, Tailwind CSS v4, Framer Motion, CopilotKit, Lucide React.
*   **Backend**: Go 1.26+, `go-chi/chi` (Routing), `jmoiron/sqlx` (DB), Google Genkit for Go (AI).
*   **LLMs**: Google Gemini 3 Pro/Flash.

---

## 🚀 Getting Started

To run SlideAgent Pro locally, you need to spin up both the Go Backend and the React Frontend.

### Prerequisites
*   [Node.js](https://nodejs.org/) (v20+)
*   [Go](https://golang.org/) (1.24+)
*   Gemini API Key

### 1. Setup the Backend

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Copy the example environment file and add your Gemini API Key:
   ```bash
   cp .env.example .env
   # Edit .env and set GEMINI_API_KEY=your_api_key_here
   ```
3. Download Go modules and start the server:
   ```bash
   go mod tidy
   go run cmd/api/main.go
   ```
   *The backend runs on `http://localhost:8080/`*

### 2. Setup the Frontend

1. Open a new terminal and stay in the root project directory.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set your environment variables (the frontend will proxy API requests):
   ```bash
   # Add your Gemini API key here too if you're using fallback frontend features
   echo "VITE_GEMINI_API_KEY=your_api_key_here" > .env.local
   ```
4. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The frontend runs on `http://localhost:3000/`*

---

## 🔒 Security & Safety
*   **Read-Only Data Handling**: AI agents are restricted to read-only capabilities regarding structural databases.
*   **Human-in-the-Loop**: All AI-driven content generation and modifications are subject to final human curation.
*   **Audit Logging**: Generation requests and multi-agent operations are logged via the backend for tracing.
