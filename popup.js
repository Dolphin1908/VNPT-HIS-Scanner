import { settingsStore } from './storage/settings-store.js';

document.addEventListener('DOMContentLoaded', async function () {
    const btnToggle = document.getElementById('btn-toggle');
    const statusEl = /** @type {HTMLElement | null} */ (document.querySelector('.status'));
    const versionText = document.getElementById('version-text');
    const aiSettings = /** @type {HTMLElement | null} */ (document.getElementById('ai-settings'));
    const aiToggle = /** @type {HTMLInputElement | null} */ (document.getElementById('ai-toggle'));
    const aiApiKey = /** @type {HTMLInputElement | null} */ (document.getElementById('ai-api-key'));

    // Load current settings
    const settings = await settingsStore.load();
    if (aiToggle) aiToggle.checked = settings.aiEnabled;
    if (aiApiKey) aiApiKey.value = settings.geminiApiKey || '';

    // Handle Toggle Scanner UI
    if (btnToggle) {
        btnToggle.addEventListener('click', () => {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                const activeTab = tabs[0];
                if (activeTab && typeof activeTab.id === 'number') {
                    chrome.tabs.sendMessage(activeTab.id, { action: "TOGGLE_SCANNER_UI" }, function () {
                        if (chrome.runtime.lastError) {
                            if (statusEl) {
                                statusEl.textContent = "⚠️ Vui lòng tải lại trang web!";
                                statusEl.style.color = "orange";
                            }
                            return;
                        }
                        window.close();
                    });
                }
            });
        });
    }

    // Secret AI Toggle (5 clicks within 5s)
    let clickCount = 0;
    /** @type {any} */
    let clickTimer = null;
    if (versionText) {
        versionText.addEventListener('click', () => {
            clickCount++;
            if (clickTimer) clearTimeout(clickTimer);

            clickTimer = setTimeout(() => {
                clickCount = 0;
                clickTimer = null;
            }, 5000);

            if (clickCount >= 5) {
                if (aiSettings) {
                    const isHidden = aiSettings.style.display === 'none';
                    aiSettings.style.display = isHidden ? 'block' : 'none';

                    // Visual feedback
                    versionText.style.background = isHidden ? '#4CAF50' : 'rgba(255, 255, 255, 0.2)';
                    if (isHidden) {
                        console.log('✨ AI Mode Unlocked');
                    }

                    clickCount = 0;
                    if (clickTimer) clearTimeout(clickTimer);
                }
            }
        });
    }

    // Save AI Settings
    if (aiToggle) {
        aiToggle.addEventListener('change', async () => {
            await settingsStore.save({ aiEnabled: aiToggle.checked });
            // Notify content script about setting change
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                if (tabs[0]?.id) {
                    chrome.tabs.sendMessage(tabs[0].id, {
                        action: "UPDATE_SETTINGS",
                        settings: { aiEnabled: aiToggle.checked }
                    });
                }
            });
        });
    }

    if (aiApiKey) {
        aiApiKey.addEventListener('input', async () => {
            await settingsStore.save({ geminiApiKey: aiApiKey.value });
        });
    }
});
