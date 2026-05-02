# ShadowShield: Engineering Progress Report & Hackathon Pitch Guide

**Project Name:** ShadowShield - AI Data Protection
**Current Status:** V1 Core MVP (Minimum Viable Product) Fully Implemented
**Deployment:** Local-First Chrome Extension (Manifest V3)

---

## 1. Project Scaffolding & Architecture
* **Completed:** Implemented `manifest.json` using the latest Manifest V3 standards.
* **Completed:** Configured strict `host_permissions` targeting specific AI platforms (ChatGPT, Gemini, Claude, Copilot, Perplexity, Blackbox, Kruti AI).
* **Completed:** Established a zero-trust, local-only architecture (no data leaves the browser, no external databases required).
* **Completed:** Built a multi-script architecture (`background.js`, `content.js`, `scanner.js`) to separate the background service worker, DOM manipulation, and core logic.

## 2. Core Detection Engine (`scanner.js`) & Risk Score System
Built a robust engine capable of identifying, extracting, and scoring high-risk data leaks entirely client-side.

* **API Keys & Tokens (Score 70 - Critical):** AWS Access Keys, OpenAI Keys, GitHub Personal Access Tokens, Database Connection URIs.
* **Government Identifiers (Score 40 - High):** Indian Aadhaar Cards, PAN Cards, Passports.
* **Financial Data (Score 40-70 - High/Critical):** Credit Cards, Bank Account Details (Routing, IFSC).
* **Credentials & Passwords (Score 40 - High):** Explicit Passwords/PINs.
* **Healthcare (Score 40 - High):** NLP keyword detection for Medical Reports and patient files.
* **Personal Data (Score 10-20 - Low/Medium):** Phone Numbers, Email Addresses.
* **Custom Enterprise Policies (Score 40 - High):** Dynamic array allowing the user to block specific company words (e.g., "Confidential").
* **Completed:** Implemented a mathematical **Risk Score algorithm** that aggregates finding severities into an overall 100-point Prompt Risk Rating.

## 3. Real-Time DOM Interception (`content.js`)
Built the logic to physically intercept the user's keystrokes and clicks *before* React/NextJS can send the payload to the AI server.

* **Completed:** Event listeners on `keydown` (Enter key) and `click` (Send Button) with aggressive event capturing to beat native website handlers.
* **Completed:** Advanced element extraction to strip text from specific React components (`#prompt-textarea`, `.ProseMirror`).

## 4. The Intervention UI & "Highlighter" Preview
Designed a highly polished, interactive warning system modeled after real security dashboards.

* **Completed:** Dynamic CSS Injection (`content.css`) of a dark-mode modal.
* **Completed:** **Visual Risk Score Box:** Dynamically displays the 0-100 Risk Score, color-coding the box and text (Yellow = Low, Orange = Medium, Red = High).
* **Completed:** **Sensitive Data Highlighting:** Extracted from the regex engine, the exact leaked strings (e.g., the raw phone number typed) are quoted back in a preview box and styled like a bright yellow marker highlight.
* **Completed:** **Auto-Redaction Engine:** An innovative feature that allows the user to click "Redact & Send", dynamically replacing the sensitive string natively with safe `[REDACTED]` flags.

## 5. File Upload Protection (DLP)
A massive enterprise-grade data-loss-prevention feature.

* **Completed:** Browser-based `FileReader` integration to rip text from `.csv`, `.json`, `.txt`, and `.log` files locally.
* **Completed:** Specialized CSV Header Scanning to flag structured data columns like `password`, `credit_card`, or `aadhaar`.
* **Completed:** Advanced React-tricking logic to forcefully remove the selected file from the UI if sensitive data is found, completely halting the upload.

## 6. Extension Dashboard (`popup.html`)
* **Completed:** A sleek, user dashboard to control the extension via the Chrome toolbar.
* **Completed:** Master toggle switch and live statistic tracking for "Items Blocked".
* **Completed:** UI to define Custom Banned Keywords.

---

### Hackathon Pitch Highlights:
When pitching ShadowShield today, emphasize these three pillars:
1. **Zero-Trust Local Execution:** "Unlike other security tools, we do not require the company to send their prompts to a third-party server to be scanned. ShadowShield runs locally inside the browser. It doesn't use AWS or external APIs, guaranteeing 100% privacy."
2. **Dynamic Risk Scoring & Highlighting:** "We aren't just blocking prompts. We are grading the employee's behavior mathematically and visually highlighting exactly which words violated the policy."
3. **Structured Dataset Prevention:** "Employees don't just type secrets; they accidentally upload entire confidential spreadsheets. Our tool intercepts CSVs to halt massive data migrations before they leave the desktop."
