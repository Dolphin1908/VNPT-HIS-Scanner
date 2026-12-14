/**
 * VNPT HIS Smart Scanner v4.0.1
 * Module: Nutrition (DD-03 Auto-Fill)
 * 
 * Passive approach:
 * - User tự mở form DD-03
 * - Poll tìm form field trong iframe → hiện icon "Điền phiếu"
 * - Click icon → tự điền tất cả
 * - Icon ẩn khi form đóng hoặc sau khi điền
 * 
 * CHỈ chạy ở TOP FRAME.
 * Poll rất nhẹ: chỉ check vài getElementById trong iframe (<1ms).
 */

const VNPTNutrition = (function () {
    // CHỈ chạy ở top frame — không chạy trong iframe
    if (window !== window.top) {
        return { init: function () { }, doFillForm: function () { } };
    }

    /** @type {any} */
    const _chrome = /** @type {any} */ (typeof (/** @type {any} */ (window))['chrome'] !== 'undefined' ? (/** @type {any} */ (window))['chrome'] : null);

    /** @type {HTMLDivElement | null} */
    let fillButton = null;
    /** @type {HTMLIFrameElement | null} */
    let currentFormIframe = null;

    /** @type {{weight: string, height: string, bmi?: string, bloodPressure?: string, pulse?: string, temperature?: string} | null} */
    let cachedVitals = null;
    /** @type {string | null} */
    let lastPatientId = null;

    function getAllowedOrigin() {
        return window.VNPTConfig?.security?.allowedOrigin || window.location.origin;
    }

    /**
     * @param {HTMLIFrameElement} iframe
     * @returns {string}
     */
    function getIframeOrigin(iframe) {
        try {
            const frameOrigin = iframe.contentWindow?.location?.origin;
            if (frameOrigin && frameOrigin !== 'null') return frameOrigin;
        } catch (e) { }
        try {
            if (iframe.src) return new URL(iframe.src, window.location.href).origin;
        } catch (e) { }
        return getAllowedOrigin();
    }

    function init() {
        // Use MutationObserver instead of polling
        const observer = new MutationObserver(() => {
            if (!window.VNPTStore) return;
            checkForDD03Form();
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        checkForDD03Form();

        // Use reactive subscription instead of 2s polling
        if (window.VNPTStore) {
            window.VNPTStore.subscribe('selectedPatientId', (pid) => {
                if (pid) onPatientSelected(pid);
            });

            // Initial check
            const currentPid = window.VNPTStore.get('selectedPatientId');
            if (currentPid) onPatientSelected(currentPid);
        } else {
            // Fallback to polling if store not yet ready
            setInterval(async () => {
                if (!window.VNPTStore) return;
                const pid = window.VNPTStore.get('selectedPatientId');
                if (pid) onPatientSelected(pid);
            }, 2000);
        }

        console.log('[Nutrition] Observer initialized (top frame)');
    }

    /**
     * @param {string} pid 
     */
    async function onPatientSelected(pid) {
        if (!pid || pid === lastPatientId) return;

        console.log('[Nutrition] Phát hiện chọn bệnh nhân:', pid);
        lastPatientId = pid;
        cachedVitals = null;

        try {
            const vitals = await fetchVitalsForPatient(pid);
            if (vitals) {
                cachedVitals = vitals;
                console.log('[Nutrition] Vitals trích xuất thành công:', pid, vitals);
                // Also update store's vitals map for other modules
                if (window.VNPTStore) {
                    window.VNPTStore.actions.updateVitals(pid, {
                        weight: vitals.weight,
                        height: vitals.height,
                        bmi: vitals.bmi || "",
                        bloodPressure: vitals.bloodPressure || "",
                        pulse: vitals.pulse || "",
                        temperature: vitals.temperature || ""
                    });
                }
            }
        } catch (e) {
            console.warn('[Nutrition] Lỗi trích xuất vitals:', e);
        }
    }

    /**
     * Kiểm tra có iframe nào chứa form DD-03 không
     */
    function checkForDD03Form() {
        const iframes = document.querySelectorAll('iframe');
        let found = false;

        for (const iframe of Array.from(iframes)) {
            if (!(iframe instanceof HTMLIFrameElement)) continue;
            try {
                const doc = iframe.contentDocument;
                if (!doc) continue;

                // Form DD-03 có 2 field đặc trưng
                // QUAN TRỌNG: kiểm tra iframe đang HIỂN THỊ (khi panel đóng, iframe vẫn trong DOM nhưng ẩn)
                if (iframe.offsetWidth > 0 && doc.getElementById('textfield_1535') && doc.getElementById('textfield_1536')) {
                    found = true;
                    currentFormIframe = iframe;

                    // Chỉ tạo button nếu chưa có
                    if (!fillButton || !document.body.contains(fillButton)) {
                        showFillButton(iframe);
                    }
                    break;
                }
            } catch (e) {
                // Cross-origin iframe, skip
            }
        }

        // Form không còn → ẩn button
        if (!found) {
            hideFillButton();
            currentFormIframe = null;
        }
    }

    /**
     * Hiện floating button "Điền phiếu DD-03"
     * z-index cực cao + position fixed → luôn hiện trên cùng
     * @param {HTMLIFrameElement} iframe
     */
    function showFillButton(iframe) {
        hideFillButton();

        fillButton = document.createElement('div');
        fillButton.id = 'vnpt-nutrition-fill-btn';

        // Tạo style element riêng
        const style = document.createElement('style');
        style.textContent = `
            @keyframes vnpt-nutrition-pulse {
                0%, 100% { box-shadow: 0 4px 12px rgba(33, 150, 243, 0.4); }
                50% { box-shadow: 0 4px 20px rgba(33, 150, 243, 0.8); }
            }
            #vnpt-nutrition-fill-btn-inner {
                position: fixed !important;
                top: 80px !important;
                right: 10px !important;
                z-index: 2147483647 !important;
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                background: linear-gradient(135deg, #2196F3, #1565C0) !important;
                color: white !important;
                padding: 12px 20px !important;
                border-radius: 30px !important;
                cursor: pointer !important;
                font-size: 14px !important;
                font-weight: 600 !important;
                font-family: 'Segoe UI', Tahoma, sans-serif !important;
                user-select: none !important;
                animation: vnpt-nutrition-pulse 2s ease-in-out infinite !important;
                border: 2px solid rgba(255,255,255,0.3) !important;
            }
            #vnpt-nutrition-fill-btn-inner:hover {
                transform: scale(1.05) !important;
                background: linear-gradient(135deg, #1E88E5, #1256A0) !important;
            }
        `;

        fillButton.appendChild(style);

        const btn = document.createElement('div');
        btn.id = 'vnpt-nutrition-fill-btn-inner';
        btn.innerHTML = '<span style="font-size:20px">📝</span><span>Điền phiếu DD-03</span>';
        btn.addEventListener('click', () => doFillForm(iframe));
        fillButton.appendChild(btn);

        document.body.appendChild(fillButton);
    }

    /**
     * Ẩn button
     */
    function hideFillButton() {
        const el = document.getElementById('vnpt-nutrition-fill-btn');
        if (el) el.remove();
        fillButton = null;
    }

    /**
     * Điền form DD-03
     * Tự động quét vitals nếu chưa có dữ liệu
     * @param {HTMLIFrameElement} [iframe]
     */
    async function doFillForm(iframe) {
        const target = iframe || currentFormIframe;
        if (!target) {
            window.VNPTRealtime?.showToast('⚠️ Không tìm thấy form DD-03!', 'warning');
            return;
        }

        try {
            if (!window.VNPTStore) {
                window.VNPTRealtime?.showToast('⚠️ Store chưa sẵn sàng!', 'warning');
                return;
            }

            const patientId = window.VNPTStore.get('selectedPatientId');
            if (!patientId) {
                window.VNPTRealtime?.showToast('⚠️ Chưa chọn bệnh nhân!', 'warning');
                return;
            }

            // Ưu tiên: cachedVitals (tự quét khi chọn BN) → store → API → đọc form
            let vitals = cachedVitals;

            if (!vitals || !vitals.weight || !vitals.height || vitals.height === "0") {
                vitals = window.VNPTStore.get('vitalsDataMap')[patientId] || null;
            }

            if (!vitals || !vitals.weight || !vitals.height || vitals.height === "0") {
                window.VNPTRealtime?.showToast('⏳ Đang quét chỉ số chiều cao/cân nặng...', 'info');
                vitals = await fetchVitalsForPatient(patientId);
                if (vitals && vitals.weight) cachedVitals = vitals;
            }

            // Fallback: đọc trực tiếp từ form (HIS tự điền sẵn)
            if (!vitals || !vitals.weight || !vitals.height || vitals.height === "0") {
                const formDoc = target.contentDocument;
                if (formDoc) {
                    const fw = /** @type {HTMLInputElement | null} */ (formDoc.getElementById('textfield_1535'));
                    const fh = /** @type {HTMLInputElement | null} */ (formDoc.getElementById('textfield_1536'));
                    vitals = { weight: fw?.value || '', height: fh?.value || '', bmi: '' };
                }
            }

            window.VNPTRealtime?.showToast('⏳ Đang điền phiếu...', 'info');

            // Inject helper vào iframe
            await injectHelper(target);

            // Tính chiều cao (m) — chuyển cm sang m nếu cần
            const h = vitals?.height || '';
            const hMeter = parseFloat(h) > 10 ? (parseFloat(h) / 100).toFixed(2) : h;

            // Gửi lệnh điền — gửi cả weight/bloodPressure để ghi đè nếu cần
            await sendCmd(target, 'NUTRITION_FILL_FORM', {
                weight: vitals?.weight || '',
                height: hMeter,
                bloodPressure: vitals?.bloodPressure || ''
            }, 'NUTRITION_FILL_RESULT');

            window.VNPTRealtime?.showToast('✅ Đã điền xong phiếu DD-03!', 'success');

            // Ẩn button sau khi điền xong
            hideFillButton();
        } catch (e) {
            console.error('[Nutrition] Lỗi:', e);
            const msg = (e instanceof Error) ? e.message : 'Lỗi';
            window.VNPTRealtime?.showToast('❌ ' + msg, 'warning');
        }
    }

    /**
     * Fetch vitals cho bệnh nhân qua injected.js (jsonrpc API)
     * @param {string} rowId
     * @returns {Promise<{weight: string, height: string, bmi?: string, bloodPressure?: string, pulse?: string, temperature?: string} | null>}
     */
    async function fetchVitalsForPatient(rowId) {
        return new Promise((resolve) => {
            const requestId = `REQ_FETCH_VITALS_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const targetOrigin = getAllowedOrigin();
            const timeout = setTimeout(() => {
                window.removeEventListener('message', handler);
                resolve(null);
            }, 5000);

            /** @param {MessageEvent} ev */
            function handler(ev) {
                if (ev.source !== window) return;
                if (ev.origin !== targetOrigin && ev.origin !== window.location.origin) return;
                if (!ev.data || ev.data.type !== 'FETCH_VITALS_RESULT') return;
                if (ev.data.rowId === rowId && ev.data.requestId === requestId) {
                    window.removeEventListener('message', handler);
                    clearTimeout(timeout);
                    resolve(ev.data.vitals || null);
                }
            }
            window.addEventListener('message', handler);
            window.postMessage({ type: 'REQ_FETCH_VITALS', rowId: rowId, requestId }, targetOrigin);
        });
    }

    // =============================================
    // INJECT & COMMUNICATE
    // =============================================

    /** @param {HTMLIFrameElement} iframe */
    async function injectHelper(iframe) {
        const doc = iframe.contentDocument;
        if (!doc) throw new Error('Không truy cập iframe');

        const old = doc.getElementById('vnpt-nutrition-helper');
        if (old) old.remove();

        return new Promise((resolve, reject) => {
            const script = doc.createElement('script');
            script.id = 'vnpt-nutrition-helper';
            if (_chrome && _chrome.runtime) {
                script.src = _chrome.runtime.getURL('nutrition-iframe-helper.js');
            } else {
                reject(new Error('Chrome runtime unavailable'));
                return;
            }
            script.onload = () => resolve(undefined);
            script.onerror = () => reject(new Error('Inject failed'));
            (doc.head || doc.documentElement).appendChild(script);
        });
    }

    /**
     * @param {HTMLIFrameElement} iframe
     * @param {string} cmd
     * @param {Object} data
     * @param {string} responseType
     * @param {number} [timeout=8000]
     * @returns {Promise<any>}
     */
    async function sendCmd(iframe, cmd, data, responseType, timeout = 8000) {
        return new Promise((resolve, reject) => {
            const targetOrigin = getIframeOrigin(iframe);
            const targetWindow = iframe.contentWindow;
            const tid = setTimeout(() => {
                window.removeEventListener('message', handler);
                reject(new Error('Timeout: ' + cmd));
            }, timeout);

            /** @param {MessageEvent} ev */
            function handler(ev) {
                if (targetWindow && ev.source !== targetWindow) return;
                if (ev.origin !== targetOrigin && ev.origin !== window.location.origin) return;
                if (ev.data && ev.data.type === responseType) {
                    window.removeEventListener('message', handler);
                    clearTimeout(tid);
                    ev.data.success ? resolve(ev.data) : reject(new Error(ev.data.error || 'Lỗi'));
                }
            }
            window.addEventListener('message', handler);

            if (targetWindow) {
                targetWindow.postMessage({ type: cmd, ...data }, targetOrigin);
            } else {
                clearTimeout(tid);
                window.removeEventListener('message', handler);
                reject(new Error('Iframe unavailable'));
            }
        });
    }

    return { init, doFillForm };
})();

// @ts-ignore
window.VNPTNutrition = VNPTNutrition;
