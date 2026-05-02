// Data Scanner Logic (The Brains)
class ShadowScanner {
  constructor() {
    this.customKeywords = [];
    this.loadKeywords();

    // Listen for updates from the popup
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.customKeywords) {
        this.customKeywords = changes.customKeywords.newValue;
      }
    });
  }

  loadKeywords() {
    chrome.storage.local.get(['customKeywords'], (result) => {
      this.customKeywords = result.customKeywords || [];
    });
  }

  // Returns array of findings, or empty array if clean
  scanText(text) {
    if (!text) return { findings: [], riskScore: 0 };

    let findings = [];

    // Helper: Luhn Algorithm for Credit Card Validation
    const luhnCheck = (num) => {
      let arr = (num + '').split('').reverse().map(x => parseInt(x));
      let lastDigit = arr.splice(0, 1)[0];
      let sum = arr.reduce((acc, val, i) => (i % 2 !== 0 ? acc + val : acc + ((val * 2 > 9) ? val * 2 - 9 : val * 2)), 0);
      sum += lastDigit;
      return sum % 10 === 0;
    };

    // 1. Regex for Email
    const emailRegex = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/ig;
    let emailMatches = text.match(emailRegex);
    if (emailMatches) {
      findings.push({ type: 'Email Address', severity: 'Medium', matches: emailMatches });
    }

    // 2. Regex for API Keys, Tokens & Passwords
    const awsRegex = /\b[A-Z0-9]{20}\b/g;
    const openaiRegex = /\bsk-[a-zA-Z0-9]{48}\b/gi;
    const githubRegex = /\bgh[pousr]_[a-zA-Z0-9]{36}\b/g;
    const genericAwsRegex = /\bAKIA[0-9A-Z]{16}\b/g;

    let awsMatches = text.match(awsRegex) || [];
    let openaiMatches = text.match(openaiRegex) || [];
    let genericAwsMatches = text.match(genericAwsRegex) || [];
    let combinedApiMatches = [...awsMatches, ...openaiMatches, ...genericAwsMatches];

    if (combinedApiMatches.length > 0) {
      findings.push({ type: 'API Key (AWS/OpenAI)', severity: 'Critical', matches: combinedApiMatches });
    }

    let githubMatches = text.match(githubRegex);
    if (githubMatches) {
      findings.push({ type: 'GitHub Token', severity: 'Critical', matches: githubMatches });
    }

    const dbUriRegex = /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis(?:\+s)?):\/\/[^\s'"]+\b/ig;
    let dbMatches = text.match(dbUriRegex);
    if (dbMatches) {
      findings.push({ type: 'Database Connection SDK / URI', severity: 'Critical', matches: dbMatches });
    }

    const passwordRegex = /\b(?:password|pass|pwd|pin|secret|cvv)\s*[:=]\s*(\S+)\b/ig;
    let pwdMatches = text.match(passwordRegex);
    if (pwdMatches) {
      findings.push({ type: 'Password / Credential', severity: 'High', matches: pwdMatches });
    }

    // 3. Regex for Phone Numbers (Stricter boundaries handled globally)
    const phoneRegex = /\b(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4,5}\b/g;
    let phoneMatches = text.match(phoneRegex);
    if (phoneMatches) {
      findings.push({ type: 'Phone Number', severity: 'Low', matches: phoneMatches });
    }

    // 4. Financial & Banking Details
    const creditCardRegex = /\b(?:\d[ -]*?){13,16}\b/g;
    let possibleCCs = text.match(creditCardRegex) || [];
    let validCCs = possibleCCs.filter(num => luhnCheck(num.replace(/[ -]/g, '')));

    if (validCCs.length > 0) {
      findings.push({ type: 'Credit Card Number', severity: 'Critical', matches: validCCs });
    }

    let bankMatches = text.match(/\b(?:account number|routing number|ifsc|swift code)\s*[:=]?\s*[A-Z0-9]+\b/ig);
    if (bankMatches) {
      findings.push({ type: 'Banking Details', severity: 'High', matches: bankMatches });
    }

    // 5. Government IDs (India Focus)
    const aadhaarRegex = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;
    let aadhaarMatches = text.match(aadhaarRegex) || [];
    // Only flag as Aadhaar if it wasn't already caught as a valid Credit Card
    let filteredAadhaar = aadhaarMatches.filter(a => !validCCs.includes(a));

    if (filteredAadhaar.length > 0) {
      findings.push({ type: 'Aadhaar Card Number', severity: 'High', matches: filteredAadhaar });
    }

    const panRegex = /\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/ig;
    let panMatches = text.match(panRegex);
    if (panMatches) {
      findings.push({ type: 'PAN Card Number', severity: 'High', matches: panMatches });
    }



    // 6. Healthcare & Medical Reports (Basic Keyword NLP)
    const healthcareKeywords = /(?:patient record|diagnosis report|medical history|prescription|blood test result|mri scan|x-ray|health condition|treatment plan)/ig;
    let healthMatches = text.match(healthcareKeywords);
    if (healthMatches) {
      findings.push({ type: 'Healthcare / Medical Report', severity: 'High', matches: healthMatches });
    }

    // 8. Custom Keywords
    for (let word of this.customKeywords) {
      const regex = new RegExp(`\\b${word}\\b`, 'ig');
      let customMatches = text.match(regex);
      if (customMatches) {
        findings.push({ type: `Banned Keyword: "${word}"`, severity: 'High', matches: customMatches });
      }
    }

    // Calculate Risk Score
    let riskScore = 0;
    const severityValues = {
      'Low': 10,       // Phone
      'Medium': 20,    // Email
      'High': 40,      // Keywords, etc.
      'Critical': 70   // API Keys
    };

    findings.forEach(f => {
      riskScore += severityValues[f.severity] || 0;
    });

    // Cap at 100 for percentage display
    riskScore = Math.min(riskScore, 100);

    return {
      findings: findings,
      riskScore: riskScore
    };
  }
}

// Attach to window so content.js can access it
window.ShadowScanner = ShadowScanner;