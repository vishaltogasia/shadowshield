# 🛡️ ShadowShield: AI Data Protection Engine

ShadowShield is a professional-grade security layer for modern AI workflows. It locally scans and intercepts sensitive data—such as API keys, PII, and financial credentials—before they are transmitted to Large Language Models (LLMs).

### 🔍 Core Capabilities
*   **Intelligent Heuristic Scanner**: Detects OpenAI/AWS keys, Database URIs, and PII using strict word-boundary logic.
*   **Mathematical Validation**: Includes Luhn Algorithm checks to verify credit card numbers and prevent false positives.
*   **Universal File Protection**: Intercepts file uploads and drag-and-drop actions across major AI platforms.
*   **Contextual Redaction**: Mask detected threats instantly while maintaining the natural flow of your prompt.
*   **Automated Cleanup**: Actively removes sensitive attachments from the browser UI to ensure zero data persistence.

### 🎨 Design & Experience
*   **Live Risk Analytics**: Real-time circular risk gauge with immediate heuristic threat categorization.
*   **Premium Visuals**: High-end glassmorphism dashboard supporting both Dark and Light themes.
*   **Privacy-First Architecture**: 100% local processing; your data never leaves the browser environment.

### 🚀 Getting Started
1. Click the **Load Unpacked** button in the browser's extensions management panel.
2. Select the ShadowShield project directory.
3. Refresh your AI chat tabs to activate real-time protection.

### 🧪 Technical Stack
*   **Engine**: Vanilla ES6+ JavaScript, Heuristic Regex, Luhn Validation.
*   **UI**: HTML5, CSS3 Glassmorphism, Dynamic SVG Charting.
*   **API**: Manifest V3 compliant.
