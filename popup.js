document.addEventListener('DOMContentLoaded', () => {
  const themeToggle = document.getElementById('theme-toggle');
  const toggleProtection = document.getElementById('toggle-protection');
  const statusText = document.getElementById('status-text');
  const statusBadge = document.getElementById('protection-status');
  const statBlocked = document.getElementById('stat-blocked');
  const statScanned = document.getElementById('stat-scanned');
  const keywordInput = document.getElementById('keyword-input');
  const addKeywordBtn = document.getElementById('add-keyword-btn');
  const keywordList = document.getElementById('keyword-list');

  // Theme Management
  function setTheme(isLight) {
    if (isLight) {
      document.body.classList.remove('dark-theme');
      document.body.classList.add('light-theme');
      themeToggle.checked = true;
    } else {
      document.body.classList.remove('light-theme');
      document.body.classList.add('dark-theme');
      themeToggle.checked = false;
    }
  }

  // Load initial state
  chrome.storage.local.get(['protectionEnabled', 'blockedCount', 'scannedCount', 'theme', 'customKeywords'], (result) => {
    // Theme
    const isLightTheme = result.theme === 'light';
    setTheme(isLightTheme);

    // Protection
    const isEnabled = result.protectionEnabled !== false;
    toggleProtection.checked = isEnabled;
    updateStatusUI(isEnabled);

    // Stats
    statBlocked.innerText = result.blockedCount || 0;
    statScanned.innerText = result.scannedCount || 0;

    // Keywords
    renderKeywords(result.customKeywords || []);
  });

  // Storage Change Listener for live updates
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
      if (changes.blockedCount) {
        statBlocked.innerText = changes.blockedCount.newValue || 0;
      }
      if (changes.scannedCount) {
        statScanned.innerText = changes.scannedCount.newValue || 0;
      }
      if (changes.customKeywords) {
        renderKeywords(changes.customKeywords.newValue || []);
      }
      if (changes.theme) {
        setTheme(changes.theme.newValue === 'light');
      }
      if (changes.protectionEnabled) {
        const isEnabled = changes.protectionEnabled.newValue !== false;
        toggleProtection.checked = isEnabled;
        updateStatusUI(isEnabled);
      }
    }
  });

  // Theme Listener
  themeToggle.addEventListener('change', (e) => {
    const isLight = e.target.checked;
    setTheme(isLight);
    chrome.storage.local.set({ theme: isLight ? 'light' : 'dark' });
  });

  // Protection Listener
  toggleProtection.addEventListener('change', (e) => {
    const isEnabled = e.target.checked;
    chrome.storage.local.set({ protectionEnabled: isEnabled });
    updateStatusUI(isEnabled);
  });

  function updateStatusUI(isEnabled) {
    if (isEnabled) {
      statusBadge.style.opacity = "1";
      statusText.innerText = "Protection Active";
      const dot = statusBadge.querySelector('.status-dot');
      if (dot) dot.style.backgroundColor = "var(--success)";
    } else {
      statusBadge.style.opacity = "0.6";
      statusText.innerText = "Protection Paused";
      const dot = statusBadge.querySelector('.status-dot');
      if (dot) dot.style.backgroundColor = "var(--text-secondary)";
    }
  }

  // Keyword Logic
  addKeywordBtn.addEventListener('click', () => {
    const word = keywordInput.value.trim();
    if (word) {
      chrome.storage.local.get(['customKeywords'], (result) => {
        const keywords = result.customKeywords || [];
        if (!keywords.includes(word)) {
          keywords.push(word);
          chrome.storage.local.set({ customKeywords: keywords });
          renderKeywords(keywords);
        }
        keywordInput.value = '';
      });
    }
  });

  function renderKeywords(keywords) {
    keywordList.innerHTML = '';
    keywords.forEach(word => {
      const li = document.createElement('li');
      li.className = 'keyword-tag';
      li.innerHTML = `
                <span>${word}</span>
                <span class="remove-keyword" data-word="${word}">&times;</span>
            `;
      keywordList.appendChild(li);
    });

    document.querySelectorAll('.remove-keyword').forEach(btn => {
      btn.onclick = (e) => {
        const targetWord = e.target.getAttribute('data-word');
        chrome.storage.local.get(['customKeywords'], (result) => {
          const keywords = result.customKeywords || [];
          const updated = keywords.filter(w => w !== targetWord);
          chrome.storage.local.set({ customKeywords: updated });
          renderKeywords(updated);
        });
      };
    });
  }

  // Data Reset Logic
  const resetBtn = document.getElementById('reset-data');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      chrome.storage.local.set({
        blockedCount: 0,
        scannedCount: 0,
        customKeywords: []
      }, () => {
        // Update UI
        if (statBlocked) statBlocked.innerText = '0';
        if (statScanned) statScanned.innerText = '0';
        renderKeywords([]);

        // Brief success feedback
        resetBtn.style.color = 'var(--success)';
        setTimeout(() => { resetBtn.style.color = ''; }, 1000);
      });
    });
  }
});