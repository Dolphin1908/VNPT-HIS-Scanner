/**
 * VNPT HIS Smart Scanner v5.1.0
 * Main Content Script - Orchestrator (Refactored)
 * 
 * Orchestrates interaction between sub-modules.
 */

/* global chrome, VNPTLogger, VNPTUI, VNPTStore, VNPTRealtime, VNPTShortcuts, VNPTNotification, VNPTMessaging, VNPTMenuManager, VNPTRowObserver, VNPTScanFlow, VNPTIntegration, VNPTConfig, VNPTStorage, VNPTDashboard, VNPTHistory */

(function () {
    // Only run in top frame — modules should not re-init in iframes
    if (window !== window.top) return;

    const VERSION = "5.1.0";

    if (window.VNPTLogger) {
        VNPTLogger.info('Main', `🚀 VNPT HIS Smart Scanner v${VERSION} đã khởi động`);
    }

    // ========================================
    // INJECT PAGE SCRIPT
    // ========================================
    // ========================================
    // INJECT PAGE SCRIPTS (Modular)
    // ========================================
    function injectPageScripts() {
        const scripts = [
            'injected/token-capture.js',
            'injected/ajax-interceptor.js',
            'injected/grid-hook.js',
            'injected/api-bridge.js'
        ];

        let index = 0;
        function injectNext() {
            if (index >= scripts.length) return;
            const fileName = scripts[index++];
            const id = `vnpt-script-${fileName.replace(/\//g, '-')}`;
            if (document.getElementById(id)) {
                injectNext();
                return;
            }

            const script = document.createElement('script');
            script.id = id;
            const _chrome = (/** @type {any} */(window)).chrome;
            if (_chrome && _chrome.runtime) {
                script.src = _chrome.runtime.getURL(fileName);
            }
            script.onload = (e) => {
                const target = /** @type {HTMLElement} */ (e.target);
                target.remove();
                injectNext();
            };
            (document.head || document.documentElement).appendChild(script);
        }
        injectNext();
    }

    // ========================================
    // INITIALIZE MODULES
    // ========================================
    function initializeModules() {
        console.log('[Main] Khởi tạo các module...');

        // 1. Messaging Bridge Initialization
        VNPTMessaging.init(() => {
            console.log('[Main] Messaging Bridge Ready');
            // Re-initialize UI or other modules if they depend on injected script data
        });

        // 2. Sub-module Initializations
        if (window.VNPTNotification) window.VNPTNotification.init();
        if (window.VNPTUI) window.VNPTUI.init();
        if (window.VNPTStore) window.VNPTStore.init();
        if (window.VNPTHistory) window.VNPTHistory.init();
        if (window.VNPTNutrition) window.VNPTNutrition.init();

        // 3. Shortcuts
        if (window.VNPTShortcuts) {
            VNPTShortcuts.register('scanRooms', () => startScanning('room'));
            VNPTShortcuts.register('scanVitals', () => startScanning('vitals'));
            VNPTShortcuts.register('toggleDark', () => {
                if (window.VNPTUI) window.VNPTUI.toggleDarkMode();
            });
            VNPTShortcuts.init();
        }

        // 4. Native Menu
        VNPTMenuManager.injectNativeMenu({
            onScanRoom: () => startScanning('room'),
            onScanVitals: () => startScanning('vitals'),
            onStopScan: () => VNPTScanFlow.stop(),
            onShowDashboard: () => window.VNPTDashboard.show(),
            onShowSettings: () => {
                const globalWin = /** @type {any} */ (window);
                if (globalWin.VNPTSettings) globalWin.VNPTSettings.show();
            },
            onHoverScanRoom: (/** @type {HTMLElement} */ anchor) => window.VNPTDashboard.showMini(anchor),
            onLeaveScanRoom: () => window.VNPTDashboard.hideMini(),
            onClearCache: () => {
                if (window.VNPTStorage) window.VNPTStorage.clearResults();
                VNPTRealtime?.showToast('🗑️ Đã xóa cache', 'success');
            }
        });

        // 5. Patient Selection (Row Observer)
        VNPTRowObserver.init((/** @type {string} */ patientId) => {
            if (window.VNPTStore) window.VNPTStore.actions.selectPatient(patientId);
        });

        console.log('[Main] Hệ thống đã sẵn sàng!');
    }

    // ========================================
    // SCANNING ORCHESTRATION
    // ========================================
    async function startScanning(/** @type {string} */ mode) {
        if (VNPTScanFlow.isScanning()) return;

        VNPTScanFlow.start((/** @type {'room' | 'vitals'} */ (mode)), {
            onStart: (/** @type {string} */ m) => {
                VNPTMenuManager.toggleStopButton(true);
                VNPTRealtime?.showToast(`🚀 Bắt đầu quét ${m}...`, 'info');
            },
            onProgress: (/** @type {number} */ count, /** @type {number} */ total) => {
                const percent = Math.round((count / total) * 100);
                VNPTMenuManager.updateProgress(percent);
                if (window.VNPTUI) window.VNPTUI.updateProgress(count, total);
            },
            onRoomFound: (/** @type {HTMLElement} */ tr, /** @type {string} */ text) => injectRoomText(tr, text, true),
            onVitalsFound: (/** @type {HTMLElement} */ tr, /** @type {any} */ vitals) => {
                let text = `${vitals.weight}kg | ${vitals.height}cm`;
                if (vitals.bloodPressure) text += ` | ${vitals.bloodPressure}`;
                injectVitalsText(tr, text);
            },
            onComplete: (/** @type {string} */ m, /** @type {any} */ stats) => {
                VNPTMenuManager.toggleStopButton(false);
                VNPTMenuManager.updateProgress(100, true);
                VNPTRealtime?.showToast(`✅ Quét ${m} hoàn tất!`, 'success');
                if (m === 'room' && window.VNPTStore) window.VNPTStore.actions.endScan({}, stats);
            }
        });
    }

    // ========================================
    // UI HELPERS (Keep these or move to ui.js later)
    // ========================================
    function injectRoomText(/** @type {HTMLElement} */ tr, /** @type {string} */ text, /** @type {boolean} */ isReal) {
        const bedTd = tr.querySelector("td[aria-describedby$='_ICON1']");
        if (!bedTd) return;

        let container = bedTd.querySelector(".room-info-display");
        if (!container) {
            container = document.createElement("div");
            container.className = "room-info-display";
            const centerTag = bedTd.querySelector("center");
            if (centerTag) centerTag.appendChild(container);
            else bedTd.appendChild(container);
        }
        container.textContent = text;
        if (isReal) bedTd.classList.add("has-real-name");
    }

    function injectVitalsText(/** @type {HTMLElement} */ tr, /** @type {string} */ text) {
        const iconTd = tr.querySelector("td[aria-describedby$='_ICON1']");
        if (!iconTd) return;

        let container = iconTd.querySelector(".vitals-info-display");
        if (!container) {
            container = document.createElement("div");
            container.className = "vitals-info-display";
            const centerTag = iconTd.querySelector("center");
            if (centerTag) centerTag.appendChild(container);
            else iconTd.appendChild(container);
        }
        container.textContent = text;
    }

    // Entry Point
    injectPageScripts();
    try {
        initializeModules();
    } catch (err) {
        console.error('[VNPT-HIS] Critical error during module initialization:', err);
    }

    // Listen for popup messages
    const _chr = (/** @type {any} */(window)).chrome;
    if (_chr && _chr.runtime) {
        _chr.runtime.onMessage.addListener((/** @type {any} */ message, /** @type {any} */ _sender, /** @type {any} */ sendResponse) => {
            if (message.action === 'TOGGLE_SCANNER_UI') {
                if (window.VNPTUI) (/** @type {any} */(window.VNPTUI)).toggle();
                sendResponse({ success: true });
            } else if (message.action === 'UPDATE_SETTINGS') {
                const globalWin = /** @type {any} */ (window);
                if (globalWin.VNPTSettings && globalWin.VNPTSettings.syncFromChrome) {
                    globalWin.VNPTSettings.syncFromChrome();
                } else if (globalWin.VNPTSettings && typeof globalWin.VNPTSettings.init === 'function') {
                    // Fallback to init if syncFromChrome not exported
                    globalWin.VNPTSettings.init();
                }
                sendResponse({ success: true });
            }
        });
    }

    // Global Exposure
    /** @type {any} */(window).startScanning = startScanning;
    /** @type {any} */(window).stopScanning = () => VNPTScanFlow.stop();

})();
