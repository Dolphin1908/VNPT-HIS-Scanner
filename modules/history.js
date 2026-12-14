/**
 * VNPT HIS Smart Scanner v4.0.1
 * Module: Medical History (Extraction & Auto-fill)
 * 
 * Quét toàn bộ thông tin khám và tự động điền "Tạo Bệnh án".
 */

const VNPTHistory = (function () {
    /** @type {string | null} */
    let lastPatientId = null;
    /** @type {HTMLDivElement | null} */
    let fillButton = null;
    /** @type {HTMLIFrameElement | null} */
    let currentFormIframe = null;

    // Trạng thái ghi đè VIP/Base cho phiên làm việc hiện tại
    /** @type {boolean | null} */
    let vipOverrideState = null; // null: use settings, true: force VIP, false: force Base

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
        // Use MutationObserver instead of 3s polling
        /** @type {any} */
        let checkTimer = null;
        const debouncedCheck = () => {
            if (checkTimer) clearTimeout(checkTimer);
            checkTimer = setTimeout(checkForBMForm, 200);
        };

        const observer = new MutationObserver(debouncedCheck);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        checkForBMForm();

        // Shortcut to log fields for mapping (Support Mac Meta key)
        window.addEventListener('keydown', (e) => {
            const isL = e.key === 'L' || e.key === 'l';
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && isL) {
                console.log('[History] Phát hiện tổ hợp phím Log Mapping...');
                logActiveFormFields();
            }
        });

        if (window.VNPTStore) {
            window.VNPTStore.subscribe('selectedPatientId', (pid) => {
                if (pid) onPatientSelected(pid);
            });

            // Initial check
            const currentPid = window.VNPTStore.get('selectedPatientId');
            if (currentPid) onPatientSelected(currentPid);
        }
        console.log('[History] Module initialized (Top Frame)');
    }

    /**
     * @param {string} pid 
     */
    async function onPatientSelected(pid) {
        if (!pid || pid === lastPatientId) return;

        console.log('[History] Phát hiện chọn bệnh nhân:', pid);
        lastPatientId = pid;

        try {
            const history = await fetchHistoryForPatient(pid);
            if (history) {
                console.log('[History] Dữ liệu khám trích xuất thành công:', pid, history);
                const store = (/** @type {any} */ (window)).VNPTStore;
                if (store && store.actions && typeof store.actions.updateMedicalHistory === 'function') {
                    store.actions.updateMedicalHistory(pid, history);
                }
            }
        } catch (e) {
            console.warn('[History] Lỗi trích xuất medical history:', e);
        }
    }

    /**
     * Kiểm tra có iframe nào chứa form Bệnh án không
     */
    function checkForBMForm() {
        const iframes = document.querySelectorAll('iframe');
        let found = false;

        for (const iframe of Array.from(iframes)) {
            if (!(iframe instanceof HTMLIFrameElement)) continue;
            try {
                const doc = iframe.contentDocument;
                if (!doc) continue;

                // Kiểm tra xem có form bệnh án không (cần ít nhất 1 field đặc trưng)
                const hasAnyField = doc.getElementById('txtLYDOVAOVIEN') ||
                    doc.getElementById('txtQTBENHLY') ||
                    doc.getElementById('txtBENHLYDBLS');

                if (iframe.offsetWidth > 0 && hasAnyField) {
                    found = true;
                    currentFormIframe = iframe;

                    // Xác định label dựa trên tab header đang active
                    let label = 'Điền Bệnh án chung';

                    // Sử dụng selector cực kỳ mục tiêu để tránh lag máy
                    const activeTab = doc.querySelector([
                        '.ui-tabs-active a',
                        '.ui-state-active a',
                        '.active a',
                        '.selected a',
                        '[aria-selected="true"]',
                        'a.active',
                        'li.active span'
                    ].join(','));

                    if (activeTab) {
                        const tabText = (activeTab.textContent || '').trim();
                        if (tabText.includes('Tổng kết hồ sơ') || tabText.includes('B.Tổng kết')) {
                            label = 'Điền Tổng kết hồ sơ bệnh án';
                        } else if (tabText.includes('Bệnh án hỏi khám') || tabText.includes('A.Bệnh án')) {
                            label = 'Điền Bệnh án hỏi khám bệnh';
                        }
                    }

                    // Nếu vẫn chưa tìm thấy, thử tìm nhanh trong các thẻ nav/tabs
                    if (label === 'Điền Bệnh án chung') {
                        const tabContainers = doc.querySelectorAll('.nav-tabs, .ui-tabs-nav, .tabs-header');
                        for (const container of Array.from(tabContainers)) {
                            const active = container.querySelector('.active, .selected, .ui-tabs-active');
                            if (active) {
                                const text = (active.textContent || '').trim();
                                if (text.includes('Tổng kết')) label = 'Điền Tổng kết hồ sơ bệnh án';
                                else if (text.includes('Khám')) label = 'Điền Bệnh án hỏi khám bệnh';
                                if (label !== 'Điền Bệnh án chung') break;
                            }
                        }
                    }

                    if (!fillButton || !document.body.contains(fillButton)) {
                        showFillButton(iframe, label);
                    } else {
                        // Cập nhật text và trạng thái VIP khi chuyển tab
                        const btnInner = /** @type {HTMLElement|null} */ (fillButton.querySelector('#vnpt-history-fill-btn-inner'));
                        const btnText = /** @type {HTMLElement|null} */ (fillButton.querySelector('.btn-text'));
                        if (btnText && btnText.innerText !== label) {
                            btnText.innerText = label;

                            // Cập nhật VIP UI dựa trên Tab mới
                            const globalWin = /** @type {any} */ (window);
                            const settings = globalWin.VNPTSettings ? globalWin.VNPTSettings.getSettings() : null;
                            const isTabB = label.includes('Tổng kết') || label.includes('B.');

                            if (btnInner && globalWin.AIUIInjector) {
                                const isVipActive = !!(settings && settings.aiEnabled && isTabB && (vipOverrideState !== false));
                                if (isVipActive) {
                                    globalWin.AIUIInjector.injectVIPState(btnInner, label);
                                } else {
                                    globalWin.AIUIInjector.removeVIPState(btnInner, `<span style="font-size:20px">📋</span><span class="btn-text">${label}</span>`);
                                }

                                // Cập nhật hiển thị/ẩn toggle
                                updateToggleVisibility(settings && settings.aiEnabled && isTabB, isVipActive);
                            }
                        }
                    }
                    break;
                }
            } catch (e) { }
        }

        if (!found) {
            hideFillButton();
            updateToggleVisibility(false);
            currentFormIframe = null;
        }
    }

    /**
     * @param {boolean} show 
     * @param {boolean} [active]
     */
    function updateToggleVisibility(show, active = true) {
        const globalWin = /** @type {any} */ (window);
        const existing = document.getElementById('vnpt-vip-toggle-wrapper');

        if (!show) {
            if (existing) existing.remove();
            return;
        }

        if (!existing && globalWin.AIUIInjector) {
            const toggle = globalWin.AIUIInjector.createToggle({
                initialState: active,
                /** @param {boolean} newState */
                onChange: (newState) => {
                    vipOverrideState = newState;
                    // Kích hoạt lại logic nhận diện để cập nhật nút
                    checkForBMForm();
                }
            });
            document.body.appendChild(toggle);
        } else if (existing) {
            const container = existing.querySelector('.vnpt-toggle-container');
            if (container) container.classList.toggle('vip-active', active);
        }
    }

    /**
     * @param {HTMLIFrameElement} iframe
     * @param {string} label
     */
    function showFillButton(iframe, label = 'Điền Bệnh án chung') {
        hideFillButton();
        fillButton = document.createElement('div');
        fillButton.id = 'vnpt-history-fill-btn';

        const style = document.createElement('style');
        style.textContent = `
            @keyframes vnpt-history-pulse {
                0%, 100% { box-shadow: 0 4px 12px rgba(255, 152, 0, 0.4); }
                50% { box-shadow: 0 4px 20px rgba(255, 152, 0, 0.8); }
            }
            #vnpt-history-fill-btn-inner {
                position: fixed !important;
                top: 140px !important;
                right: 10px !important;
                z-index: 2147483647 !important;
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                background: linear-gradient(135deg, #FF9800, #F57C00) !important;
                color: white !important;
                padding: 12px 20px !important;
                border-radius: 30px !important;
                cursor: pointer !important;
                font-size: 14px !important;
                font-weight: 600 !important;
                font-family: 'Segoe UI', Tahoma, sans-serif !important;
                user-select: none !important;
                animation: vnpt-history-pulse 2s ease-in-out infinite !important;
                border: 2px solid rgba(255,255,255,0.3) !important;
            }
            #vnpt-history-fill-btn-inner:hover {
                transform: scale(1.05) !important;
                background: linear-gradient(135deg, #F57C00, #E65100) !important;
            }
        `;
        fillButton.appendChild(style);

        const btn = document.createElement('div');
        btn.id = 'vnpt-history-fill-btn-inner';
        btn.innerHTML = `<span style="font-size:20px">📋</span><span class="btn-text">${label}</span>`;

        // Tiêm UI VIP nếu bật (CHỈ áp dụng cho Tab B)
        const globalWin = /** @type {any} */ (window);
        const settings = globalWin.VNPTSettings ? globalWin.VNPTSettings.getSettings() : null;
        let isVipActive = false;
        const isTabB = label.includes('Tổng kết') || label.includes('B.');

        if (settings && settings.aiEnabled && globalWin.AIUIInjector && isTabB) {
            const isVipActive = (vipOverrideState === null) ? true : vipOverrideState;
            if (isVipActive) {
                globalWin.AIUIInjector.injectVIPState(btn, label);
            }
            updateToggleVisibility(true, isVipActive);
        }

        // Right click to log fields (secondary way)
        btn.oncontextmenu = (e) => {
            e.preventDefault();
            logActiveFormFields();
        };

        btn.onclick = async () => {
            const btnText = /** @type {HTMLElement|null} */ (btn.querySelector('.btn-text') || btn.querySelector('span:last-child'));
            const originalText = btnText ? btnText.innerText : 'Điền Bệnh án chung';

            try {
                btn.style.opacity = '0.7';
                btn.style.pointerEvents = 'none';
                if (btnText) btnText.innerText = '⏳ Đang phân tích...';

                await doFillForm(iframe);

                if (btnText) btnText.innerText = '✅ Xong!';
                if (!isVipActive) btn.style.setProperty('background', 'linear-gradient(135deg, #4CAF50, #2E7D32)', 'important');

                setTimeout(() => {
                    if (fillButton) {
                        btn.style.opacity = '1';
                        btn.style.pointerEvents = 'auto';
                        if (!isVipActive) {
                            btn.style.setProperty('background', 'linear-gradient(135deg, #FF9800, #F57C00)', 'important');
                        } else {
                            if (btnText) btnText.innerHTML = `✨ ${label} (VIP)`;
                        }

                        if (!isVipActive) checkForBMForm(); // Khôi phục nhãn theo tab
                    }
                }, 2000);
            } catch (e) {
                console.error('[History] Lỗi fill form:', e);
                if (btnText) btnText.innerText = '❌ Lỗi!';
                setTimeout(() => {
                    if (fillButton) {
                        btn.style.opacity = '1';
                        btn.style.pointerEvents = 'auto';
                        if (btnText) btnText.innerText = originalText;
                    }
                }, 2000);
            }
        };

        fillButton.appendChild(btn);

        document.body.appendChild(fillButton);
    }

    function hideFillButton() {
        const el = document.getElementById('vnpt-history-fill-btn');
        if (el) el.remove();
        fillButton = null;
    }

    /**
     * Điền form Bệnh án
     * @param {HTMLIFrameElement} [iframe]
     */
    async function doFillForm(iframe) {
        const target = iframe || currentFormIframe;
        if (!target) return;

        if (!target.contentWindow || !target.contentDocument) {
            window.VNPTRealtime?.showToast('⚠️ Form chưa sẵn sàng', 'warning');
            return;
        }

        try {
            const pid = window.VNPTStore?.get('selectedPatientId');
            if (!pid) {
                window.VNPTRealtime?.showToast('⚠️ Chưa chọn bệnh nhân!', 'warning');
                return;
            }

            let history = window.VNPTStore?.get('medicalHistoryMap')[pid];
            if (!history) {
                window.VNPTRealtime?.showToast('⏳ Đang lấy dữ liệu...', 'info');
                history = await fetchHistoryForPatient(pid);
            }

            if (!history) {
                window.VNPTRealtime?.showToast('❌ Không tìm thấy dữ liệu khám!', 'warning');
                return;
            }

            // Đồng bộ hoá Cân nặng, Chiều cao từ module Sinh hiệu (Vitals) sang Bệnh án
            try {
                const vitalsStorage = window.VNPTStore?.get('vitalsDataMap');
                const vitals = vitalsStorage ? vitalsStorage[pid] : null;
                if (vitals) {
                    history.KHAMBENH_CANNANG = history.KHAMBENH_CANNANG || vitals.weight || '';
                    history.KHAMBENH_CHIEUCAO = history.KHAMBENH_CHIEUCAO || (vitals.height && vitals.height > 0 ? vitals.height : '');
                    history.KHAMBENH_BMI = history.KHAMBENH_BMI || (vitals.bmi && vitals.bmi > 0 ? vitals.bmi : '');

                    // NEW: Mạch, Nhiệt độ, Huyết áp
                    history.KHAMBENH_MACH = history.KHAMBENH_MACH || vitals.pulse || '';
                    history.KHAMBENH_NHIETDO = history.KHAMBENH_NHIETDO || vitals.temperature || '';

                    if (vitals.bloodPressure && !history.KHAMBENH_HUYETAP) {
                        if (vitals.bloodPressure.includes('/')) {
                            const parts = vitals.bloodPressure.split('/');
                            history.KHAMBENH_HUYETAP = parts[0];
                            history.KHAMBENH_HUYETAP_DUOI = parts[1];
                        } else {
                            history.KHAMBENH_HUYETAP = vitals.bloodPressure;
                        }
                    }

                    console.log('[History] Đã đồng bộ Sinh hiệu đầy đủ vào Bệnh án:', vitals);
                }
            } catch (e) {
                console.warn('[History] Lỗi đồng bộ Sinh hiệu:', e);
            }

            window.VNPTRealtime?.showToast('⏳ Đang điền bệnh án...', 'info');

            // Inject helper
            await injectHelper(target);

            /**
             * Hàm Helper để resolve ID linh động theo màn hình Nội Khoa hoặc Ngoại Khoa
             * @param {string[]} ids
             */
            function findId(ids) {
                return ids.join('|');
            }

            // Mapping cho Bệnh án chung (Basic)
            const mappingBasic = {
                'LYDOVAOVIEN': 'txtLYDOVAOVIEN',
                'QUATRINHBENHLY': 'txtQUATRINHBENHLY',
                'TIENSUBENH_BANTHAN': 'txtTIENSUBENH_BANTHAN',
                'TIENSUBENH_GIADINH': 'txtTIENSUBENH_GIADINH',
                'KHAMBENH_TOANTHAN': 'txtKHAMBENH_TOANTHAN',
                'KHAMBENH_BOPHAN': 'txtKHAMBENH_BOPHAN',
                'KHAMBENH_BENHSU': 'txtKHAMBENH_BENHSU',
                'KHAMBENH_MACH': findId(['txtMACH', 'txtKHAMBENH_MACH']),
                'KHAMBENH_NHIETDO': findId(['txtNHIETDO', 'txtKHAMBENH_NHIETDO']),
                'KHAMBENH_HUYETAP': findId(['txtHUYETAP', 'txtHUYETAP_HIGH', 'txtKHAMBENH_HUYETAP_HIGH', 'txtHUYETAP1', 'txtHuyetApMax', 'txtHA_CAO']),
                'KHAMBENH_HUYETAP_HIGH': findId(['txtHUYETAP', 'txtHUYETAP_HIGH', 'txtKHAMBENH_HUYETAP_HIGH', 'txtHUYETAP1', 'txtHuyetApMax', 'txtHA_CAO']), // Fallback key
                'KHAMBENH_HUYETAP_DUOI': findId(['txtHUYETAP_LOW', 'txtKHAMBENH_HUYETAP_LOW', 'txtKHAMBENH_HUYETAP_L0W', 'txtHUYETAP2', 'txtHuyetApMin', 'txtHA_THAP']),
                'KHAMBENH_HUYETAP_LOW': findId(['txtHUYETAP_LOW', 'txtKHAMBENH_HUYETAP_LOW', 'txtKHAMBENH_HUYETAP_L0W', 'txtHUYETAP2', 'txtHuyetApMin', 'txtHA_THAP']), // Fallback key
                'KHAMBENH_NHIPTHO': findId(['txtNHIPTHO', 'txtKHAMBENH_NHIPTHO']),
                'KHAMBENH_CHIEUCAO': findId(['txtCHIEUCAO', 'txtKHAMBENH_CHIEUCAO', 'txtCHIECCO']),
                'KHAMBENH_CANNANG': findId(['txtCANNANG', 'txtKHAMBENH_CANNANG']),
                'KHAMBENH_TUANHOAN': 'txtTUANHOAN',
                'KHAMBENH_HOHAP': 'txtHOHAP',
                'KHAMBENH_TIEUHOA': 'txtTIEUHOA',
                'KHAMBENH_THAN_TIETLIEU': 'txtTHAN_TIETLIEU',
                'KHAMBENH_THANKINH': 'txtTHANKINH',
                'KHAMBENH_CO_XUONGKHOP': 'txtCO_XUONGKHOP',
                'KHAMBENH_TAI_MUI_HONG': 'txtTAI_MUI_HONG',
                'KHAMBENH_RANG_HAM_MAT': 'txtRANG_HAM_MAT',
                'KHAMBENH_MAT': 'txtMAT',
                'KHAMBENH_NOITIET_DD_BLK': 'txtNTDDKHAC',
                'KHAMBENH_TOMTATKQCANLAMSANG': 'txtTOMTATKQCANLAMSANG',
                'GENERATED_SUMMARY': 'txtTOMTAT_BENHAN'
            };

            // Mapping cho Bệnh án chi tiết (Detailed) - Tab A: Bệnh án hỏi khám bệnh
            const mappingDetailed = {
                'LYDOVAOVIEN': 'txtLYDOVAOVIEN',
                'QUATRINHBENHLY': 'txtQTBENHLY',
                'TIENSUBENH_BANTHAN': 'txtBANTHAN',
                'TIENSUBENH_GIADINH': 'txtGIADINH',
                'KHAMBENH_TOANTHAN': 'txtTOANTHAN',
                'KHAMBENH_MACH': 'txtMACH',
                'KHAMBENH_NHIETDO': 'txtNHIETDO',
                'KHAMBENH_HUYETAP': findId(['txtHUYETAP', 'txtHUYETAP_HIGH', 'txtKHAMBENH_HUYETAP_HIGH', 'txtHUYETAP1', 'txtHuyetApMax', 'txtHA_CAO']),
                'KHAMBENH_HUYETAP_HIGH': findId(['txtHUYETAP', 'txtHUYETAP_HIGH', 'txtKHAMBENH_HUYETAP_HIGH', 'txtHUYETAP1', 'txtHuyetApMax', 'txtHA_CAO']), // Fallback key
                'KHAMBENH_HUYETAP_DUOI': findId(['txtHUYETAP_LOW', 'txtKHAMBENH_HUYETAP_LOW', 'txtKHAMBENH_HUYETAP_L0W', 'txtHUYETAP2', 'txtHuyetApMin', 'txtHA_THAP']),
                'KHAMBENH_HUYETAP_LOW': findId(['txtHUYETAP_LOW', 'txtKHAMBENH_HUYETAP_LOW', 'txtKHAMBENH_HUYETAP_L0W', 'txtHUYETAP2', 'txtHuyetApMin', 'txtHA_THAP']), // Fallback key
                'KHAMBENH_NHIPTHO': 'txtNHIPTHO',
                'KHAMBENH_CHIEUCAO': findId(['txtCHIEUCAO', 'txtCHIECCO']), // HIS hay viết sai chính tả thành "CHIECCO"
                'KHAMBENH_CANNANG': 'txtCANNANG',
                'KHAMBENH_BMI': 'txtBMI',
                'KHAMBENH_TUANHOAN': 'txtTUANHOAN',
                'KHAMBENH_HOHAP': 'txtHOHAP',
                'KHAMBENH_TIEUHOA': 'txtTIEUHOA',
                'KHAMBENH_THAN_TIETLIEU': 'txtTHANTIETNIEUSINHDUC',
                'KHAMBENH_THANKINH': 'txtTHANKINH',
                'KHAMBENH_CO_XUONGKHOP': findId(['txtCOXUONGKHOP', 'txtCOSUONGKHOP']),
                'KHAMBENH_TAI_MUI_HONG': 'txtTAIMUIHONG',
                'KHAMBENH_RANG_HAM_MAT': 'txtRANGHAMMAT',
                'KHAMBENH_MAT': 'txtMAT',
                'KHAMBENH_NOITIET_DD_BLK': findId(['txtNOITIETKHAC', 'txtNTDDKHAC']),
                'KHAMBENH_DAVAMODUOI': findId(['txtBENHNGOAIKHOA', 'txtDAVAMODUOI']),
                'KHAMBENH_TOMTATKQCANLAMSANG': findId(['txtXETNGHIEMCANLAMSANG', 'txtXETNGHIEMCLS']),
                'GENERATED_SUMMARY': findId(['txtTOMTATBENHAN', 'txtTTBENHAN'])
            };

            // Mapping cho Tổng kết hồ sơ bệnh án (Section B)
            const mappingSummary = {
                'KHAMBENH_BENHSU': findId(['txtQTBENHLYDIENBIENLS', 'txtBENHLYDBLS']), // 1. Quá trình bệnh lý và diễn biến lâm sàng
                'KHAMBENH_TOMTATKQCANLAMSANG': findId(['txtKETQUAXNCLS', 'txtKQXNCLS']), // 2. Tóm tắt kết quả XN
                'KHAMBENH_DIEUTRI': findId(['txtPHUONGPHAPDIEUTRI', 'txtPPDIEUTRI']), // 3. Phương pháp điều trị
                'KHAMBENH_TINHTRANG_RAVIEN': findId(['txtTTNGUOIBENHRAVIEN', 'txtTTNBRAVIEN']), // 4. Tình trạng ra viện
                'KHAMBENH_LOIDAN_BS': findId(['txtHUONGDIEUTRICHEDO', 'txtHDTVACDT']) // 5. Hướng điều trị tiếp theo
            };

            // ==========================================
            // NHẬN DIỆN TAB ĐANG MỞ
            // Quan trọng: Cả Tab A lẫn Tab B đều nằm trong cùng 1 iframe,
            // nên KHÔNG THỂ dùng getElementById để phân biệt.
            // Phải dùng tab header đang active để xác định.
            // ==========================================
            const doc = target.contentDocument;

            /** @type {any} */
            let mapping = mappingBasic;
            let specializedFields = [
                'txtTUANHOAN', 'txtHOHAP', 'txtTIEUHOA', 'txtTHAN_TIETLIEU',
                'txtTHANKINH', 'txtCO_XUONGKHOP', 'txtTAI_MUI_HONG',
                'txtRANG_HAM_MAT', 'txtMAT', 'txtNTDDKHAC'
            ];

            let isSummaryTab = false;
            let isDetailed = false;

            // Tìm tab header đang active trong iframe
            // Các tab thường có class "active", "selected", hoặc style đặc biệt
            const allLinks = doc.querySelectorAll('a, li, span, div');
            let activeTabText = '';
            for (const el of Array.from(allLinks)) {
                const htmlEl = /** @type {HTMLElement} */ (el);
                const text = (htmlEl.textContent || '').trim();
                // Kiểm tra xem element có phải là tab header đang active
                const isActive = htmlEl.classList.contains('active') ||
                    htmlEl.classList.contains('selected') ||
                    htmlEl.classList.contains('ui-tabs-active') ||
                    htmlEl.getAttribute('aria-selected') === 'true' ||
                    (htmlEl.style && htmlEl.style.backgroundColor && htmlEl.style.backgroundColor !== '');

                if (isActive && (text.includes('Bệnh án hỏi khám') || text.includes('Tổng kết hồ sơ') || text.includes('Thông tin bệnh nhân') || text.includes('Hỏi bệnh') || text.includes('Khám bệnh'))) {
                    activeTabText = text;
                    break;
                }
            }

            // Fallback: tìm bằng tab container của jQuery UI Tabs
            if (!activeTabText) {
                const activeTab = doc.querySelector('.ui-tabs-active a, .ui-state-active a, .active a, [aria-selected="true"]');
                if (activeTab) {
                    activeTabText = (activeTab.textContent || '').trim();
                }
            }

            console.log('[History] Active tab text detected:', JSON.stringify(activeTabText));

            if (activeTabText.includes('A.Bệnh án') || activeTabText.includes('hỏi khám bệnh')) {
                console.log('[History] Nhận diện (Text-First): Tab A - Bệnh án hỏi khám bệnh (Chi tiết)');
                isDetailed = true;
                mapping = mappingDetailed;
                specializedFields = [
                    'txtTUANHOAN', 'txtHOHAP', 'txtTIEUHOA', 'txtTHANTIETNIEUSINHDUC',
                    'txtTHANKINH', findId(['txtCOXUONGKHOP', 'txtCOSUONGKHOP']), 'txtTAIMUIHONG',
                    'txtRANGHAMMAT', 'txtMAT', findId(['txtNOITIETKHAC', 'txtNTDDKHAC']),
                    findId(['txtBENHNGOAIKHOA', 'txtDAVAMODUOI'])
                ];
            } else if (activeTabText.includes('B.Tổng kết') || activeTabText.includes('Tổng kết hồ sơ')) {
                console.log('[History] Nhận diện (Text-First): Tab B - Tổng kết hồ sơ bệnh án');
                isSummaryTab = true;
                mapping = mappingSummary;
                specializedFields = [];
            } else if (doc.getElementById('txtQTBENHLYDIENBIENLS') || doc.getElementById('txtBENHLYDBLS')) {
                console.log('[History] Nhận diện (ID Back-up): Tab B - Tổng kết hồ sơ bệnh án');
                isSummaryTab = true;
                mapping = mappingSummary;
                specializedFields = [];
            } else if (doc.getElementById('txtQTBENHLY') || doc.getElementById('txtMACH')) {
                console.log('[History] Nhận diện (ID Back-up): Tab A - Bệnh án hỏi khám bệnh (Chi tiết)');
                isDetailed = true;
                mapping = mappingDetailed;
                specializedFields = [
                    'txtTUANHOAN', 'txtHOHAP', 'txtTIEUHOA', 'txtTHANTIETNIEUSINHDUC',
                    'txtTHANKINH', findId(['txtCOXUONGKHOP', 'txtCOSUONGKHOP']), 'txtTAIMUIHONG',
                    'txtRANGHAMMAT', 'txtMAT', findId(['txtNOITIETKHAC', 'txtNTDDKHAC']),
                    findId(['txtBENHNGOAIKHOA', 'txtDAVAMODUOI'])
                ];
            } else {
                console.log('[History] Nhận diện: Bệnh án Chung (Ngoại Khoa, Nội Khoa...)');
                // Nhóm này có mặt các trường của mappingBasic như txtKHAMBENH_MACH thay vì txtMACH
                isDetailed = false;
                mapping = mappingBasic;
                specializedFields = [
                    'txtTUANHOAN', 'txtHOHAP', 'txtTIEUHOA', 'txtTHAN_TIETLIEU',
                    'txtTHANKINH', 'txtCO_XUONGKHOP', 'txtTAI_MUI_HONG',
                    'txtRANG_HAM_MAT', 'txtMAT', 'txtNTDDKHAC'
                ];
            }

            // Tóm tắt Bệnh án theo mẫu yêu cầu
            const summary = generateSummary(history, pid);

            const globalWin = /** @type {any} */ (window);
            const settingsInfo = globalWin.VNPTSettings ? globalWin.VNPTSettings.getSettings() : null;

            // Kích hoạt AI nếu Cài đặt đang bật, API khả dụng VÀ đang ở Tab B (và không bị ghi đè sang Base)
            const isVipActive = !!(settingsInfo && settingsInfo.aiEnabled && globalWin.GeminiAPI && isSummaryTab && (vipOverrideState !== false));

            let formattedDienBien = '';
            let tinhTrangRaVien = '';
            let hasTreatments = false;

            // Lấy dữ liệu tờ điều trị cho Bất cứ Tab nào Nếu VIP được Bật (hoặc là Tab B mặc định)
            if (isSummaryTab || isVipActive) {
                console.log('[History] Đang lấy thêm dữ liệu tờ điều trị...');
                const treatments = await fetchTreatmentForPatient(pid);
                if (treatments && treatments.length > 0) {
                    hasTreatments = true;
                    // Hàm helper tính độ tương tự giữa 2 chuỗi (Jaccard Similarity đơn giản)
                    /**
                     * @param {string} str1
                     * @param {string} str2
                     */
                    const calculateSimilarity = (str1, str2) => {
                        if (!str1 || !str2) return 0;
                        const words1 = str1.toLowerCase().replace(/[,.:;+-\/]/g, ' ').split(/\s+/).filter((/** @type {string} */ w) => w.length > 0);
                        const words2 = str2.toLowerCase().replace(/[,.:;+-\/]/g, ' ').split(/\s+/).filter((/** @type {string} */ w) => w.length > 0);

                        const set1 = new Set(words1);
                        const set2 = new Set(words2);

                        let intersection = 0;
                        for (let word of set1) {
                            if (set2.has(word)) intersection++;
                        }

                        const union = new Set([...set1, ...set2]).size;
                        if (union === 0) return 0;

                        const isOpposite = (str1.toLowerCase().includes('tăng') && str2.toLowerCase().includes('giảm')) ||
                            (str1.toLowerCase().includes('giảm') && str2.toLowerCase().includes('tăng'));
                        if (isOpposite) return 0;

                        return intersection / union;
                    };

                    const validTreatments = [...treatments]
                        .filter((/** @type {any} */ t) => t.DIENBIEN || t.DienBien || t.NoiDung)
                        .reverse();

                    /** @type {Array<{dates: string[], content: string}>} */
                    const groupedDienBien = [];

                    for (const t of validTreatments) {
                        let ngay = (t.NGAYMAUBENHPHAM || '').split(' ')[0];
                        let nd = (t.DIENBIEN || t.DienBien || t.NoiDung || '').trim();
                        nd = nd.replace(/\n+/g, ', ').replace(/,\s*,/g, ',').trim();

                        if (!ngay || !nd) continue;
                        const lowerNd = nd.toLowerCase();
                        const isShortOrHoliday =
                            /^(t7|cn|thứ 7|thứ 7,|chủ nhật|chủ nhật,|lễ|nghỉ|nghỉ lễ|nghỉ bù|tết)$/.test(lowerNd) ||
                            lowerNd === 'bệnh tỉnh' ||
                            lowerNd === 'bệnh tỉnh, tiếp xúc tốt' ||
                            (nd.length < 15 && /thay băng|tiếp xúc|bệnh tỉnh|t7|cn|lễ|tết|bù/i.test(nd));

                        if (isShortOrHoliday) continue;

                        if (groupedDienBien.length === 0) {
                            groupedDienBien.push({ dates: [ngay], content: nd });
                            continue;
                        }

                        const lastNode = groupedDienBien[groupedDienBien.length - 1];
                        const similarity = calculateSimilarity(lastNode.content, nd);

                        if (similarity >= 0.6) {
                            if (!lastNode.dates.includes(ngay)) {
                                lastNode.dates.push(ngay);
                            }
                            if (nd.length > lastNode.content.length) {
                                lastNode.content = nd;
                            }
                        } else {
                            groupedDienBien.push({ dates: [ngay], content: nd });
                        }
                    }

                    const dienBienItems = groupedDienBien.map(item => {
                        const dateStr = item.dates.join(', ');
                        return `+ [${dateStr}] ${item.content}`;
                    }).join('\n');

                    const qtbl = history.QUATRINHBENHLY || history.KHAMBENH_BENHSU || '';
                    const qtblText = qtbl ? `${qtbl}\nDiễn biến:\n` : 'Diễn biến:\n';
                    formattedDienBien = dienBienItems ? `${qtblText}${dienBienItems}`.trim() : (qtbl || '');

                    const latestTreatment = treatments[0];
                    tinhTrangRaVien = latestTreatment?.DIENBIEN || latestTreatment?.DienBien || latestTreatment?.NoiDung || '';
                } else if (!isSummaryTab) {
                    console.warn('[History] Không lấy được dữ liệu tờ điều trị cho AI.');
                }
            }

            // Gọi AI CHỈ CHO Tab Tổng Kết (Quá trình bệnh lý & Diễn biến lâm sàng) nếu VIP được kích hoạt
            if (isVipActive && isSummaryTab) {
                try {
                    globalWin.VNPTRealtime?.showToast('🪄 AI Đang phân tích Bệnh án...', 'info');
                    const aiSummary = await globalWin.GeminiAPI.summarizeHistory(
                        formattedDienBien || history.QUATRINHBENHLY || history.KHAMBENH_BENHSU || summary,
                        settingsInfo.geminiApiKey,
                        settingsInfo.geminiModel || "gemini-1.5-flash",
                        pid
                    );
                    if (aiSummary) {
                        formattedDienBien = aiSummary; // Thay thế chuỗi khô khan bằng kết quả AI
                    } else {
                        throw new Error("AI trả về kết quả rỗng.");
                    }
                } catch (aiErr) {
                    console.error('[History] Lỗi AI Summarize:', aiErr);
                    const msg = (/** @type {any} */(aiErr)).message || "";
                    globalWin.VNPTRealtime?.showToast('❌ Lỗi AI: ' + msg + '. HUỶ QUÁ TRÌNH TỰ ĐỘNG ĐIỀN.', 'error');
                    throw new Error("AI_ERROR"); // CỐ Ý CHẶN ĐỂ KHÔNG CHUYỂN SANG ĐIỀN THUẦN
                }
            }

            // Cập nhật history object để chuẩn bị gửi sang Injected
            if (isSummaryTab) {
                if (hasTreatments) {
                    history = {
                        ...history,
                        KHAMBENH_BENHSU: formattedDienBien || (history.QUATRINHBENHLY || history.KHAMBENH_BENHSU),
                        KHAMBENH_TOMTATKQCANLAMSANG: '',
                        KHAMBENH_DIEUTRI: '',
                        KHAMBENH_TINHTRANG_RAVIEN: tinhTrangRaVien,
                        KHAMBENH_LOIDAN_BS: 'Xuất viện, uống thuốc theo toa.'
                    };
                } else {
                    history = {
                        ...history,
                        KHAMBENH_TOMTATKQCANLAMSANG: '',
                        KHAMBENH_DIEUTRI: '',
                        KHAMBENH_TINHTRANG_RAVIEN: "",
                        KHAMBENH_LOIDAN_BS: 'Xuất viện, uống thuốc theo toa.'
                    };
                }
            } else {
                // CHO TAB A (Bệnh án ngoại khoa)
                const parts = [];
                if (history.LYDOVAOVIEN) parts.push(`Vào viện vì: ${history.LYDOVAOVIEN}`);
                if (history.QUATRINHBENHLY) parts.push(`Bệnh sử: ${history.QUATRINHBENHLY}`);
                if (history.KHAMBENH_TOANTHAN) parts.push(`Khám toàn thân: ${history.KHAMBENH_TOANTHAN}`);

                let tomtatBA = parts.join(". \n");
                if (!tomtatBA) tomtatBA = "Bệnh nhân tỉnh, tiếp xúc tốt.";

                history = {
                    ...history,
                    KHAMBENH_BENHSU: formattedDienBien || history.KHAMBENH_BENHSU,
                    GENERATED_SUMMARY: tomtatBA
                };
            }

            // Chuẩn bị mapping cuối cùng
            const finalMapping = { ...mapping };
            if (isDetailed) {
                finalMapping['GENERATED_SUMMARY'] = findId(['txtTOMTATBENHAN', 'txtTTBENHAN']); // Tab A ánh xạ cái này
            } else if (!isSummaryTab) {
                finalMapping['GENERATED_SUMMARY'] = findId(['txtTOMTATBENHAN', 'txtTOMTAT_BENHAN']);
            }
            // Tab B đã dùng KHAMBENH_TINHTRANG_RAVIEN thay vì Tóm tắt Bệnh án ngắn

            console.log('[History] Gửi lệnh fill với các field IDs:', Object.values(finalMapping));
            await sendCmd(target, 'HISTORY_FILL_FORM', {
                history: { ...history, GENERATED_SUMMARY: summary },
                mapping: finalMapping,
                specializedFields: specializedFields,
                defaultMsg: "Chưa ghi nhận bất thường",
                useAiTyping: !!(settingsInfo && settingsInfo.aiEnabled)
            }, 'HISTORY_FILL_RESULT');

            window.VNPTRealtime?.showToast('✅ Đã điền xong Bệnh án!', 'success');
            console.log('[History] Đã gửi lệnh fill cho các trường:', Object.keys(mapping));

        } catch (e) {
            console.error('[History] Lỗi:', e);
            const msg = (/** @type {any} */(e)).message || 'Lỗi';
            window.VNPTRealtime?.showToast('❌ ' + msg, 'warning');
        }
    }

    /**
     * Fetch history cho bệnh nhân qua injected.js (jsonrpc API)
     * @param {string} rowId
     * @returns {Promise<any | null>}
     */
    async function fetchHistoryForPatient(rowId) {
        return new Promise((resolve) => {
            const requestId = `REQ_FETCH_HISTORY_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const targetOrigin = getAllowedOrigin();
            const timeout = setTimeout(() => {
                window.removeEventListener('message', handler);
                resolve(null);
            }, 5000);

            /** @param {MessageEvent} ev */
            function handler(ev) {
                if (ev.source !== window) return;
                if (ev.origin !== targetOrigin && ev.origin !== window.location.origin) return;
                if (!ev.data || ev.data.type !== 'FETCH_HISTORY_RESULT') return;
                if (ev.data.rowId === rowId && ev.data.requestId === requestId) {
                    window.removeEventListener('message', handler);
                    clearTimeout(timeout);
                    resolve(ev.data.history || null);
                }
            }
            window.addEventListener('message', handler);
            window.postMessage({ type: 'REQ_FETCH_HISTORY', rowId: rowId, requestId }, targetOrigin);
        });
    }

    /**
     * Fetch treatment history (Diễn biến/Y lệnh)
     * @param {string} rowId
     * @returns {Promise<any[] | null>}
     */
    async function fetchTreatmentForPatient(rowId) {
        return new Promise((resolve) => {
            const requestId = `REQ_FETCH_TREATMENT_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const targetOrigin = getAllowedOrigin();
            const timeout = setTimeout(() => {
                window.removeEventListener('message', handler);
                resolve(null);
            }, 8000);

            /** @param {MessageEvent} ev */
            function handler(ev) {
                if (ev.source !== window) return;
                if (ev.origin !== targetOrigin && ev.origin !== window.location.origin) return;
                if (!ev.data || ev.data.type !== 'FETCH_TREATMENT_RESULT') return;
                if (ev.data.rowId === rowId && ev.data.requestId === requestId) {
                    window.removeEventListener('message', handler);
                    clearTimeout(timeout);
                    resolve(ev.data.treatmentList || []);
                }
            }
            window.addEventListener('message', handler);
            window.postMessage({ type: 'REQ_FETCH_TREATMENT', rowId: rowId, requestId }, targetOrigin);
        });
    }

    // =============================================
    // INJECT & COMMUNICATE
    // =============================================

    /** @param {HTMLIFrameElement} iframe */
    async function injectHelper(iframe) {
        const doc = iframe.contentDocument;
        if (!doc) throw new Error('Không truy cập iframe');

        return new Promise((resolve, reject) => {
            const _chrome = (/** @type {any} */(window)).chrome;
            if (!_chrome || !_chrome.runtime) return reject(new Error('Chrome unavailable'));

            // 1. Danh sách các file ICD cần nạp (Phải nạp trước mapping)
            const icdDicts = [
                'icd-a00-b99.js', 
                'icd-c00-d48.js', 
                'icd-d50-d89.js', 
                'icd-e00-e90.js', 
                'icd-f00-f99.js', 
                'icd-g00-g99.js', 
                'icd-h00-h59.js', 
                'icd-h60-h95.js', 
                'icd-i00-i99.js', 
                'icd-j00-j99.js', 
                'icd-k00-k93.js', 
                'icd-l00-l99.js', 
                'icd-m00-m99.js', 
                'icd-n00-n99.js', 
                'icd-o00-o99.js', 
                'icd-p00-p96.js', 
                'icd-q00-q99.js', 
                'icd-r00-r99.js', 
                'icd-s00-t98.js', 
                'icd-u00-u99.js', 
                'icd-v01-y98.js', 
                'icd-z00-z99.js']; 
            
            // Hàm helper để tạo script
            const loadScript = (fileName) => new Promise((res, rej) => {
                const s = doc.createElement('script');
                s.src = _chrome.runtime.getURL(fileName);
                s.onload = res;
                s.onerror = rej;
                (doc.head || doc.documentElement).appendChild(s);
            });

            // 2. Nạp TẤT CẢ từ điển con cùng lúc cho nhanh
            Promise.all(icdDicts.map(loadScript))
                .then(() => {
                    // 3. Nạp file gộp icd-mapping.js
                    return loadScript('icd-mapping.js');
                })
                .then(() => {
                    // 4. Cuối cùng mới nạp file xử lý logic helper
                    return loadScript('history-iframe-helper.js');
                })
                .then(() => resolve(undefined))
                .catch((err) => reject(new Error('Lỗi khi nạp file từ điển: ' + err.message)));
        });
    }

    /** @param {HTMLIFrameElement} iframe @param {string} cmd @param {Object} data @param {string} responseType @param {number} [timeout] */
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

    /**
     * Tạo tóm tắt bệnh án theo mẫu
     * @param {any} history 
     * @param {string} pid
     */
    function generateSummary(history, pid) {
        // 1. Lấy giới tính, tuổi từ store hoặc grid
        let gender = "bệnh nhân";
        let age = "";

        // Thử lấy từ Grid (thường là nguồn tin cậy nhất hiện tại)
        const rows = document.querySelectorAll('#grdBenhNhan tr.ui-widget-content');
        for (const row of Array.from(rows)) {
            // @ts-ignore
            if (row.id === pid) {
                const ageCell = row.querySelector("td[aria-describedby$='_NGAYSINH']");
                const genderCell = row.querySelector("td[aria-describedby$='_GIOITINH']");
                if (genderCell) gender = genderCell.textContent?.trim().toLowerCase() === 'nam' ? 'nam' : 'nữ';
                if (ageCell) {
                    const dob = ageCell.textContent?.trim() || "";
                    if (dob.includes('/')) {
                        const birthYear = parseInt(dob.split('/').pop() || "0");
                        if (birthYear > 0) age = (new Date().getFullYear() - birthYear) + " tuổi";
                    } else if (dob.length === 4) {
                        age = (new Date().getFullYear() - parseInt(dob)) + " tuổi";
                    }
                }
                break;
            }
        }

        const person = `Bệnh nhân ${gender}${age ? ', ' + age : ''}`;
        const reason = history.LYDOVAOVIEN || "chưa ghi nhận";
        const total = history.KHAMBENH_TOANTHAN || "chưa ghi nhận";
        const parts = history.KHAMBENH_BOPHAN || "chưa ghi nhận";

        return `${person}, vào viện vì ${reason}, qua thăm khám lâm sàng ghi nhận:\n- Toàn thân: ${total}\n- Khám bộ phận: ${parts}`;
    }

    /**
     * Log fields of the current BM iframe for mapping help
     */
    function logActiveFormFields() {
        // Try all iframes if current is lost
        const target = currentFormIframe || (document.querySelector('iframe'));
        if (!target || !target.contentWindow) {
            console.log('[History] Không tìm thấy form Bệnh án đang mở.');
            window.VNPTRealtime?.showToast('⚠️ Không tìm thấy form Bệnh án!', 'warning');
            return;
        }

        (async () => {
            try {
                await injectHelper(target);
                console.log('[History] Đang yêu cầu log fields...');
                if (target.contentWindow) {
                    target.contentWindow.postMessage({ type: 'LOG_FIELDS' }, getIframeOrigin(target));
                    window.VNPTRealtime?.showToast('🔍 Đã ghi danh sách ID vào Console (F12)', 'success');
                }
            } catch (e) {
                console.error('[History] Lỗi log fields:', e);
            }
        })();
    }

    return { init, fetchHistoryForPatient, doFillForm };
})();

// Export globally
// @ts-ignore
window.VNPTHistory = VNPTHistory;
