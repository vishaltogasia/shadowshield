// Initialize the Scanner Engine
const scanner = new window.ShadowScanner();

// State
let protectionEnabled = true;

// Helper to check if extension context is valid
function isExtensionValid() {
  return typeof chrome !== 'undefined' && chrome.runtime && !!chrome.runtime.id;
}

if (isExtensionValid()) {
  // Load settings
  chrome.storage.local.get(['protectionEnabled'], (result) => {
    protectionEnabled = result.protectionEnabled !== false;
  });

  // Update state if toggled in popup
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.protectionEnabled !== undefined) {
      protectionEnabled = changes.protectionEnabled.newValue;
    }
  });
}

let currentEvent = null;
let currentTarget = null;
let originalText = "";

// Helper to extract text from various AI chat structures
function extractTextFromElement(el) {
  if (el.tagName.toLowerCase() === 'textarea' || el.tagName.toLowerCase() === 'input') {
    return el.value;
  }

  // Array of known AI input selectors
  const inputSelectors = [
    '#prompt-textarea',           // ChatGPT
    'textarea[data-id="root"]',   // Claude
    '.ProseMirror',               // Gemini / Claude / Perplexity
    '[contenteditable="true"]',   // Generic Fallback
    'div[role="textbox"]'         // Modern Accessibility Pattern
  ];

  for (let selector of inputSelectors) {
    const input = document.querySelector(selector);
    if (input) {
      // Prioritize value for textareas, otherwise innerText/textContent
      return input.value || input.innerText || input.textContent || "";
    }
  }

  if (el.isContentEditable) {
    return el.innerText || el.textContent;
  }
  return "";
}

// Global Listener for Input Submission (Enter key)
document.addEventListener('keydown', handleSubmitAttempt, true);

// Global Listener for Send Button Click
document.addEventListener('click', (e) => {
  // Broad list of Send Button characteristics across platforms
  const isSendButton = e.target.closest('button[data-testid="send-button"]') ||
    e.target.closest('button[aria-label="Send prompt"]') ||
    e.target.closest('button[aria-label="Send message"]') ||
    e.target.closest('button[title="Send message"]') ||
    e.target.closest('.send-button-class-placeholder'); // Safety for future-proofing

  if (isSendButton) {
    handleSubmitAttempt(e, true);
  }
}, true);

function handleSubmitAttempt(e, isClick = false) {
  if (!protectionEnabled) return;

  // Most AI chats submit on 'Enter' without 'Shift'
  if (isClick || (e.key === 'Enter' && !e.shiftKey)) {
    const target = e.target;
    const textToScan = extractTextFromElement(target);

    if (!textToScan || textToScan.trim() === "") return;

    // Scan the text
    const scanResult = scanner.scanText(textToScan) || { findings: [], riskScore: 0 };
    const findings = scanResult.findings || [];
    const riskScore = scanResult.riskScore || 0;

    if (findings.length > 0) {
      // STOP the event immediately
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      currentEvent = e;
      currentTarget = document.getElementById('prompt-textarea') || target;
      originalText = textToScan;

      showWarningOverlay(findings, textToScan, "", riskScore);

      // Update block stats
      incrementBlockCount();
    } else {
      incrementScanCount();
    }
  }
}

function incrementBlockCount() {
  if (!isExtensionValid()) return;
  try {
    chrome.storage.local.get(['blockedCount'], (res) => {
      chrome.storage.local.set({ blockedCount: (res.blockedCount || 0) + 1 });
    });
  } catch (e) {
    console.warn("ShadowShield: Extension context invalidated, please refresh the page.");
  }
}

function incrementScanCount() {
  if (!isExtensionValid()) return;
  try {
    chrome.storage.local.get(['scannedCount'], (res) => {
      chrome.storage.local.set({ scannedCount: (res.scannedCount || 0) + 1 });
    });
  } catch (e) {
    console.warn("ShadowShield: Extension context invalidated, please refresh the page.");
  }
}

// --- File Upload Protection Logic ---
const handleFileSelection = (files, inputElement) => {
  if (!protectionEnabled || !files || files.length === 0) return;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    // Expanded extension support for code and config files
    const validExtensions = ['.csv', '.txt', '.json', '.md', '.log', '.xml', '.yaml', '.yml', '.sql', '.js', '.py', '.java', '.cpp', '.c'];
    const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    // Check by type or extension
    if (file.type.startsWith('text/') || file.type === 'application/json' || validExtensions.includes(extension)) {
      scanFile(file, inputElement);
    }
  }
};

document.addEventListener('change', (e) => {
  if (e.target && e.target.type === 'file') {
    handleFileSelection(e.target.files, e.target);
  }
}, true);

document.addEventListener('drop', (e) => {
  if (e.dataTransfer && e.dataTransfer.files.length > 0) {
    // Note: We don't preventDefault here to avoid breaking the UI, 
    // but we scan the files immediately to trigger deletion if sensitive.
    handleFileSelection(e.dataTransfer.files, e.target);
  }
}, true);

function scanFile(file, inputElement) {
  const reader = new FileReader();

  reader.onload = function (e) {
    const content = e.target.result;
    let findings = [];

    // Structured Data Check (CSV headers)
    if (file.name.toLowerCase().endsWith('.csv')) {
      const firstLine = content.split('\n')[0].toLowerCase();
      const sensitiveColumns = ['password', 'ssn', 'credit_card', 'api_key', 'aadhaar', 'pan', 'patient'];

      sensitiveColumns.forEach(c => {
        if (firstLine.includes(c)) {
          findings.push({ type: `High Risk Column: "${c}"`, severity: 'Critical' });
        }
      });
    }

    // Unstructured Check
    const textScanResult = scanner.scanText(content);
    findings = findings.concat(textScanResult.findings);

    // Recalculate Combined Risk Score for Files
    let totalRiskScore = textScanResult.riskScore || 0;
    findings.forEach(f => {
      if (f.type.startsWith("High Risk Column")) {
        totalRiskScore += 100; // Critical
      }
    });
    totalRiskScore = Math.min(totalRiskScore, 100);

    // Deduplicate findings
    const uniqueFindings = [];
    const seenTypes = new Set();
    for (let f of findings) {
      if (!seenTypes.has(f.type)) {
        seenTypes.add(f.type);
        uniqueFindings.push(f);
      }
    }

    if (uniqueFindings.length > 0) {
      // CLEAR the file input to block upload natively
      inputElement.value = '';

      // Crucial: Fire events to tell React/NextJS that the file input is now empty
      const event = new Event('change', { bubbles: true });
      inputElement.dispatchEvent(event);
      inputElement.dispatchEvent(new Event('input', { bubbles: true }));

      // Fallback: Site-Specific File Removal
      setTimeout(() => {
        const removeSelectors = [
          'button[aria-label="Remove attachment"]',
          'button[aria-label="Remove file"]',
          'button[aria-label="Remove"]',
          'button[title="Remove"]',
          '.mantine-ActionIcon-root[aria-label="Remove"]',
          '[data-testid="remove-file-button"]',
          'svg[aria-label="Remove file"]', // For some icon buttons
          'button[aria-label*="delete"]',
          'button[title*="Remove file"]'
        ];

        removeSelectors.forEach(selector => {
          const els = document.querySelectorAll(selector);
          els.forEach(el => el.click());
        });

        // Loop: Catch buttons including "cancel" or "remove" in generic text or aria
        const allButtons = document.querySelectorAll('button');
        allButtons.forEach(btn => {
          const label = (btn.ariaLabel || btn.title || btn.innerText || "").toLowerCase();
          if (label.includes('remove') || (label.includes('cancel') && label.includes('file'))) {
            btn.click();
          }
        });
      }, 100);

      showWarningOverlay(uniqueFindings, "FILE_UPLOAD_BLOCKED", file.name, totalRiskScore);
      incrementBlockCount();
    } else {
      incrementScanCount();
    }
  };

  reader.readAsText(file);
}
// -----------------------------------

function showWarningOverlay(findings, rawText, fileName = "", riskScore = 0) {
  // Remove existing if any
  const existing = document.getElementById('shadow-shield-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'shadow-shield-overlay';
  overlay.className = 'shadow-shield-overlay';

  const isFileUpload = rawText === "FILE_UPLOAD_BLOCKED";

  // Risk-based colors and gradients
  let riskColor = "#E84A5F"; // Critical
  let riskGradient = "linear-gradient(to right, #F5A623, #E84A5F)";

  if (riskScore <= 30) {
    riskColor = "#10B981"; // Low (Success/Sage-ish)
    riskGradient = "linear-gradient(to right, #99B898, #10B981)";
  } else if (riskScore <= 65) {
    riskColor = "#F5A623"; // Medium (Orange/Peach-ish)
    riskGradient = "linear-gradient(to right, #FECEAB, #F5A623)";
  }

  // Findings HTML with Icons
  let findingsHtml = findings.map(f => `
    <div class="shadow-finding-pill">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <span class="shadow-finding-text">${f.type} (${f.severity})</span>
    </div>
  `).join('');

  let message = isFileUpload ?
    `This file appears to contain sensitive data. Please review the content before uploading to avoid data leaks.` :
    `ShadowShield intercepted this prompt because sensitive information was detected that violates data security policies.`;

  // --- Generate Highlighted Text Preview ---
  let previewHtml = "";
  if (!isFileUpload && rawText) {
    const escapeHTML = str => str.replace(/[&<>'"]/g,
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );

    let safePreviewText = escapeHTML(rawText);
    let allMatches = new Set();
    findings.forEach(finding => {
      if (finding.matches && finding.matches.length > 0) {
        finding.matches.forEach(m => allMatches.add(m));
      }
    });

    let sortedMatches = Array.from(allMatches).sort((a, b) => b.length - a.length);
    sortedMatches.forEach(matchStr => {
      const escapedMatch = escapeHTML(matchStr);
      const safeRegexMatch = escapedMatch.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`(${safeRegexMatch})`, 'ig');
      safePreviewText = safePreviewText.replace(regex, `<mark class="shadow-highlight">$1</mark>`);
    });

    previewHtml = `<div class="shadow-preview-box">${safePreviewText}</div>`;
  }

  overlay.innerHTML = `
    <div class="shadow-shield-modal" style="--risk-percent: ${riskScore}%; --risk-color: ${riskColor}; --risk-gradient: ${riskGradient}">
      <div class="shadow-modal-header">
        <div class="shadow-icon-wrapper">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2L3 6V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V6L12 2Z" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h2>Data Leak Blocked</h2>
      </div>
      
      <div class="shadow-modal-content">
        <p class="shadow-main-msg">${message}</p>
        
        <div class="shadow-risk-chart-container">
          <div class="shadow-gauge-wrapper">
            <svg viewBox="0 0 100 100" class="shadow-gauge">
              <circle class="shadow-gauge-bg" cx="50" cy="50" r="42"></circle>
              <circle class="shadow-gauge-fill" cx="50" cy="50" r="42" 
                style="stroke-dasharray: 263.89; stroke-dashoffset: ${263.89 * (1 - riskScore / 100)}">
              </circle>
            </svg>
            <div class="shadow-gauge-inner">
              <span class="shadow-gauge-score">${riskScore}</span>
              <span class="shadow-gauge-percent">%</span>
            </div>
          </div>
          <div class="shadow-chart-info">
            <div class="shadow-risk-status-tag">Live Risk Analysis</div>
            <span class="shadow-risk-tier" style="color: ${riskColor}">
              ${riskScore > 65 ? 'Critical Leak Detected' : riskScore > 30 ? 'Medium Sensitivity Threat' : 'Low Security Concern'}
            </span>
            <p class="shadow-risk-summary">Heuristic analysis of input data for potential policy violations.</p>
          </div>
        </div>

        <div class="shadow-findings-grid">
          ${findingsHtml}
        </div>

        ${previewHtml}
      </div>

      <div class="shadow-modal-footer">
        <button class="shadow-btn shadow-btn-secondary" id="shadow-btn-cancel">
          Dismiss
        </button>
        ${!isFileUpload ? `
          <button class="shadow-btn shadow-btn-primary" id="shadow-btn-redact">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
            Redact & Send
          </button>
        ` : `
          <button class="shadow-btn shadow-btn-primary" id="shadow-btn-close">
            Got it
          </button>
        `}
        <div class="shadow-footer-hint">ShadowShield Protection Active</div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  // Trigger animation
  setTimeout(() => {
    overlay.classList.add('visible');
  }, 10);

  // Event Listeners
  document.getElementById('shadow-btn-cancel').onclick = () => removeOverlay(overlay);
  if (document.getElementById('shadow-btn-close')) {
    document.getElementById('shadow-btn-close').onclick = () => removeOverlay(overlay);
  }

  if (!isFileUpload) {
    document.getElementById('shadow-btn-redact').addEventListener('click', () => {
      // Professional Redaction Engine (Synced with Scanner)
      let safeText = originalText;

      const patterns = [
        { regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/gi, label: "[REDACTED_EMAIL]" },
        { regex: /\bsk-[a-zA-Z0-9]{48}\b/gi, label: "[REDACTED_API_KEY]" },
        { regex: /\bAKIA[0-9A-Z]{16}\b/g, label: "[REDACTED_AWS_KEY]" },
        { regex: /\bgh[pousr]_[a-zA-Z0-9]{36}\b/g, label: "[REDACTED_GITHUB_TOKEN]" },
        { regex: /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis(?:\+s)?):\/\/[^\s'"]+\b/ig, label: "[REDACTED_DB_URI]" },
        { regex: /\b(?:password|pass|pwd|pin|secret|cvv)\s*[:=]\s*(\S+)\b/ig, label: "$1[REDACTED_CREDENTIAL]" },
        { regex: /\b(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4,5}\b/g, label: "[REDACTED_PHONE]" },
        { regex: /\b(?:\d[ -]*?){13,16}\b/g, label: "[REDACTED_FINANCIAL_DATA]" }, // Catch CC/Aadhaar patterns
        { regex: /\b(?:account number|routing number|ifsc|swift code)\s*[:=]?\s*[A-Z0-9]+\b/ig, label: "[REDACTED_BANKING_INFO]" },
        { regex: /\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/ig, label: "[REDACTED_TAX_ID]" },
        { regex: /(?:patient record|diagnosis report|medical history|prescription|blood test result|mri scan|x-ray|health condition|treatment plan)/gi, label: "[REDACTED_MEDICAL_INFO]" }
      ];

      patterns.forEach(p => {
        safeText = safeText.replace(p.regex, p.label);
      });

      // Custom Keywords Redaction
      scanner.customKeywords.forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        safeText = safeText.replace(regex, "[REDACTED_KEYWORD]");
      });

      // Inject back into the target
      if (currentTarget) {
        // Find ChatGPT's specific input if possible to ensure we update the right element
        const chatgptInput = document.getElementById('prompt-textarea') ||
          document.querySelector('textarea[data-id="root"]') ||
          currentTarget;

        if (chatgptInput.tagName.toLowerCase() === 'textarea' || chatgptInput.tagName.toLowerCase() === 'input') {
          // Essential trick for React controlled inputs
          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
          nativeInputValueSetter.call(chatgptInput, safeText);

          chatgptInput.value = safeText;
        } else if (chatgptInput.isContentEditable) {
          chatgptInput.innerText = safeText;
        }

        // Dispatch input event so frontend frameworks (React/Vue) pick up the change
        chatgptInput.dispatchEvent(new Event('input', { bubbles: true }));
        chatgptInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      removeOverlay(overlay);

      // Tell the user to press enter again
      alert("Data has been redacted! Please press 'Enter' or click send again to submit the safe prompt.");
    });
  }
}

function removeOverlay(overlay) {
  overlay.classList.remove('visible');
  setTimeout(() => {
    overlay.remove();
  }, 300);
}