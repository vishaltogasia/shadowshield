// Background service worker for ShadowShield
// Mostly idle, used for life-cycle events and resetting stats

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Initialize default settings on first install
    chrome.storage.local.set({
      protectionEnabled: true,
      blockedCount: 0,
      scannedCount: 0,
      customKeywords: ['Confidential', 'Internal Only', 'Proprietary']
    });
    console.log("ShadowShield initialized.");
  }
});