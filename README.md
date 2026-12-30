# ClauseCraft AI

A Track A contract authoring demo. Turn business inputs into a reviewable mutual NDA while keeping changes to disclosure rights under human control.

Select **Load Sample → Analyze with Gemini**. Inspect the cited language, accept the consent clarification or omit the request, then generate a preview and download the Word document. Use fictional data only. Business inputs are sent to Google Gemini.

## Architecture

```mermaid
flowchart TD
  A[React form] --> B[Express POST /api/contract]
  B --> C[validateInputs]
  C --> D[lookupTemplateRules]
  D --> E[Gemini structured analysis]
  E --> F[validateAIOutput]
  F --> G[Signed review and user decision]
  G --> H[Same API validates inputs and signature]
  H --> I[generateContract]
  I --> J[Preview and DOCX]
```

- **Client** — React, Vite and Tailwind CSS in `src/`.
- **Agent** — `server/agent.js` controls the tool sequence and calls the official Google Gen AI SDK once per analysis. The model returns field assessments as JSON.
- **Tools** — `server/tools.js` validates fields, retrieves the opening and clauses 1–6 from `data/template.json`, checks the response with Zod and fills the template with JavaScript and `docx`.
- **API** — `api/contract.js` runs on Node.js and Express. A signed snapshot binds reviewed inputs to findings across requests without a database. Generation revalidates inputs and verifies the signature.

## Trust and review

“Today” uses India time. Durations require positive integers and units. Payment terms are excluded. Rules come only from the supplied evaluation NDA. No separate Track A playbook was provided.

Gemini assesses **severity**. The server checks **evidence** using field coverage, exact input values, relevant rule IDs and verbatim excerpts. Matching quotes cannot prove the interpretation is correct. Ordinary fields require supported, low-risk standard findings to proceed. Edit and reanalyze other fields.

Every special request needs a decision. Only a supported affiliate consent remedy can offer predefined wording. Otherwise omit the request or edit and retry. Free-form model prose never fills the special-clause slot.

## Run locally

Use Node.js 24 and npm. From PowerShell run

```powershell
npm ci
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` in the local file and keep `GEMINI_MODEL=gemini-3.1-flash-lite`. Run `npm run dev` and open http://127.0.0.1:5173.

## Verification and deployment

| Command | Purpose |
| --- | --- |
| `npm test` | Offline validation, failure handling and review gates |
| `npm run test:live` | Three live Gemini scenarios against local Express, including DOCX content checks. Uses API quota. |
| `npm run build` | Vite production build in `dist/` |

On Vercel use the repository root, Vite preset and both environment variables above in Production. Keep them server-side without a VITE_ prefix. Redeploy after changing variables. The Node function at `/api/contract` creates Word files in memory.

## Scope and development

This simplified evaluation template is for demonstration only. Have a qualified reviewer check drafts before use. The app has no user accounts, persistent storage or per-user quota controls. Public requests consume Gemini quota. Model responses can vary.

OpenAI Codex assisted with implementation, debugging, test execution and release preparation. See [DEBUG_LOG.md](DEBUG_LOG.md) for observed failures and fixes.
