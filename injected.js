// This script runs in the context of the page (injected into page DOM)
(function () {
    'use strict';

    /** @type {any} */
    const _jsonrpc = (/** @type {any} */ (window))['jsonrpc'];
    /** @type {any} */
    const _$ = /** @type {any} */ (window)['$'] || /** @type {any} */ (window)['jQuery'];

    // ==========================================
    // CONFIGURATION
    // ==========================================
    const VNPT_CONFIG = {
        DEBUG: true, // Set to true to enable debug logging
        ALLOWED_ORIGIN: 'https://bvdongthap.vncare.vn',
        VERSION: "4.0.0",
    };

    // ==========================================
    // SECURE JWT STORAGE (Closure-based)
    // ==========================================
    const JWTStore = (function () {
        /** @type {string|null} */
        let _token = null;
        return {
            /** @param {string} token */
            set: (token) => { _token = token; },
            get: () => _token,
            clear: () => { _token = null; }
        };
    })();

    // ==========================================
    // LOGGING UTILITY
    // ==========================================
    const log = {
        /** @param {any[]} args */
        debug: (...args) => VNPT_CONFIG.DEBUG && console.log('[VNPT-Injected]', ...args),
        /** @param {any[]} args */
        warn: (...args) => console.warn('[VNPT-Injected]', ...args),
        /** @param {any[]} args */
        error: (...args) => console.error('[VNPT-Injected]', ...args)
    };

    log.debug('Injected script initialized v' + VNPT_CONFIG.VERSION);

    // ==========================================
    // API SNOOPING (Phase 1 Optimization)
    // With Error Handling & Retry Logic
    // ==========================================
    if (typeof _$ === 'undefined') {
        // jQuery not loaded in this frame (common in iframes)
        log.debug('jQuery not found in this frame, skipping snooping.');
        return;
    }

    // ==========================================
    // AUTO-FETCH EXAM DATA ON ROW SELECTION
    // ==========================================
    const examDataCache = new Map();

    function setupJqGridHook() {
        // Wait for jqGrid to be ready
        const checkGrid = setInterval(() => {
            const grid = _$("#grdBenhNhan");
            if (grid.length && grid.jqGrid) {
                clearInterval(checkGrid);
                log.debug('jqGrid found, setting up selection hook');

                // Hook into row selection
                grid.on('jqGridSelectRow', function (/** @type {any} */ _e, /** @type {string} */ rowId, /** @type {string} */ status) {
                    if (status && rowId) {
                        log.debug('Row selected:', rowId);
                        autoFetchExamData(rowId);
                    }
                });

                grid.on('click', 'tr[id]', function () {
                    /** @type {any} */
                    // @ts-ignore
                    const $this = _$(this);
                    const rowId = $this.attr('id');
                    if (rowId && rowId !== 'grdBenhNhan_h') {
                        log.debug('Row clicked:', rowId);
                        autoFetchExamData(rowId);
                    }
                });
            }
        }, 500);

        // Give up after 30 seconds
        setTimeout(() => clearInterval(checkGrid), 30000);
    }

    /** @param {string} rowId */
    function autoFetchExamData(rowId) {
        if (examDataCache.has(rowId)) {
            log.debug('Using cached data for:', rowId);
            broadcastExamData(rowId, examDataCache.get(rowId));
            return;
        }

        try {
            const rowData = _$("#grdBenhNhan").jqGrid('getRowData', rowId);
            log.debug('RowData for', rowId, ':', rowData);

            // Build exam data from row
            const examData = {
                patientId: rowId,
                hoTen: rowData.HOTEN || rowData.HoTen || rowData.hoten || '',
                ngaySinh: rowData.NGAYSINH || rowData.NgaySinh || rowData.ngaysinh || '',
                gioiTinh: rowData.GIOITINH || rowData.GioiTinh || rowData.gioitinh || '',
                diaChi: rowData.DIACHI || rowData.DiaChi || rowData.diachi || '',
                maBA: rowData.MABENHAN || rowData.MaBenhAn || rowData.mabenhan || '',
                maDT: rowData.MADIEUTRI || rowData.MaDieuTri || rowData.madieutri || '',
                // Try to find HOSOBENHANID
                hoSoBenhAnId: rowData.HOSOBENHANID || rowData.HoSoBenhAnID || rowData.HSBAID ||
                    rowData.HSBA_ID || rowData.ID_HSBA || rowData.BENHANID || ''
            };

            log.debug('Exam data built:', examData);
            examDataCache.set(rowId, examData);
            broadcastExamData(rowId, examData);

        } catch (e) {
            log.error('Error fetching row data:', e);
        }
    }

    /**
     * @param {string} rowId
     * @param {any} data
     */
    function broadcastExamData(rowId, data) {
        // Send to content script - use origin for security
        window.postMessage({
            type: 'VNPT_EXAM_DATA_READY',
            patientId: rowId,
            data: data
        }, window.location.origin);
    }

    // Initialize jqGrid hook
    setupJqGridHook();

    // Retry configuration
    const RETRY_CONFIG = {
        maxRetries: 3,
        baseDelayMs: 500,
        maxDelayMs: 5000
    };

    // Retry state tracking
    const retryState = new Map();

    /**
     * Calculate exponential backoff delay
     * @param {number} attempt
     */
    function getBackoffDelay(attempt) {
        const delay = RETRY_CONFIG.baseDelayMs * Math.pow(2, attempt);
        return Math.min(delay, RETRY_CONFIG.maxDelayMs);
    }

    /**
     * Retry a failed Ajax request
     * @param {any} options
     * @param {number} attempt
     */
    function retryAjax(options, attempt = 0) {
        const key = options.url || 'unknown';

        if (attempt >= RETRY_CONFIG.maxRetries) {
            log.error('Max retries reached for:', key);
            retryState.delete(key);
            return;
        }

        const delay = getBackoffDelay(attempt);
        log.warn(`Retrying ${key} in ${delay}ms (attempt ${attempt + 1}/${RETRY_CONFIG.maxRetries})`);

        setTimeout(() => {
            // Clone options securely using deep copy to avoid payload mutation issues
            const retryOptions = _$.extend(true, {}, options);
            retryOptions._vnptRetryAttempt = attempt + 1;
            originalAjax.call(_$, retryOptions);
        }, delay);
    }

    const originalAjax = _$.ajax;
    /** @param {any} options */
    _$.ajax = function (options) {
        const success = options.success;
        const error = options.error;
        const currentAttempt = options._vnptRetryAttempt || 0;

        // Capture JWT token from outgoing requests
        if (options.data) {
            try {
                const dataStr = typeof options.data === 'string' ? options.data : JSON.stringify(options.data);
                if (dataStr.includes('"uuid"')) {
                    const parsed = JSON.parse(dataStr);
                    if (parsed.uuid && parsed.uuid.startsWith('ey')) {
                        JWTStore.set(parsed.uuid);
                        log.debug('Captured JWT token');
                    }
                }
            } catch (e) { /* ignore parse errors */ }
        }

        // Intercept success callback
        /**
         * @param {any} data
         * @param {any} _textStatus
         * @param {any} _jqXHR
         */
        options.success = function (/** @type {any} */ _data, _textStatus, _jqXHR) {
            try {
                if (success) success.apply(this, arguments);
            } catch (_err) {
                log.error('Error in success handler:', _err);
                // Do NOT re-call success — it already threw
            }
        };

        // Intercept error callback with retry logic
        /**
         * @param {any} jqXHR
         * @param {any} textStatus
         * @param {any} errorThrown
         */
        options.error = function (jqXHR, textStatus, errorThrown) {
            log.error('Request failed:', {
                url: options.url,
                status: jqXHR.status,
                statusText: textStatus,
                error: errorThrown
            });

            // Retry on network errors or 5xx server errors
            const shouldRetry = (
                textStatus === 'timeout' ||
                textStatus === 'error' ||
                (jqXHR.status >= 500 && jqXHR.status < 600)
            );

            if (shouldRetry && currentAttempt < RETRY_CONFIG.maxRetries) {
                retryAjax(options, currentAttempt);
            } else {
                // Call original error handler if no more retries
                if (error) error.apply(this, arguments);
            }
        };

        // Wrap the entire ajax call in try-catch (error boundary)
        try {
            return originalAjax.apply(this, arguments);
        } catch (e) {
            log.error('Critical error in Ajax call:', e);
            if (error) {
                const err = /** @type {Error} */ (e);
                error.call(this, { status: 0, statusText: 'error' }, 'error', err.message);
            }
            return null;
        }
    };


    // ===========================================
    // SECURITY: Origin Validation for postMessage
    // ===========================================
    // ALLOWED_ORIGIN is now in VNPT_CONFIG

    window.addEventListener("message", function (event) {
        // SECURITY: Validate origin to prevent XSS attacks
        if (event.origin !== VNPT_CONFIG.ALLOWED_ORIGIN && event.origin !== window.location.origin) {
            log.warn('Blocked message from untrusted origin:', event.origin);
            return;
        }

        if (!event.data || !event.data.type) return;

        if (event.data.type == "REQ_SELECT_ROW") {
            try {
                _$("#grdBenhNhan").jqGrid('setSelection', event.data.rowId, true);
            } catch (e) { }
        }


        if (event.data.type == "REQ_GET_GRID_DATA") {
            scanGrid();
        }

        // NEW: Fast Room Fetch via API
        if (event.data.type == "REQ_FETCH_ROOM") {
            fetchRoomForPatient(event.data.rowId, event.data.requestId);
        }

        // NEW: Fast Vitals Fetch via API
        if (event.data.type == "REQ_FETCH_VITALS") {
            fetchVitalsForPatient(event.data.rowId, event.data.requestId);
        }

        // NEW: Full History Fetch via API
        if (event.data.type == "REQ_FETCH_HISTORY") {
            fetchHistoryForPatient(event.data.rowId, event.data.requestId);
        }

        // NEW: Fetch Treatment Sheets (Diễn biến & Y lệnh)
        if (event.data.type == "REQ_FETCH_TREATMENT") {
            fetchTreatmentForPatient(event.data.rowId, event.data.requestId);
        }

        // NEW: Generic SP Call (for future flexibility)
        if (event.data.type == "REQ_CALL_SP") {
            callSPGeneric(event.data.spName, event.data.params, event.data.requestId);
        }
    });

    /** 
     * Fetch room data for a patient using direct API call
     * @param {string} rowId 
     * @param {string} [requestId]
     */
    function fetchRoomForPatient(rowId, requestId) {
        try {
            // Get KHAMBENHID from row data
            const rowData = _$("#grdBenhNhan").jqGrid('getRowData', rowId);
            const khambenhId = rowData.KHAMBENHID || rowData.MADIEUTRI || rowData.ID;

            log.debug('fetchRoomForPatient:', rowId, 'khambenhId:', khambenhId, 'rowData keys:', Object.keys(rowData));

            if (!khambenhId) {
                log.warn('No KHAMBENHID found for row:', rowId);
                sendRoomResult(rowId, "", requestId);
                return;
            }

            // Call NT.005 API directly
            const result = _jsonrpc.AjaxJson.ajaxCALL_SP_O("NT.005", khambenhId, 0);

            // Result is an array, get first element's GIUONG
            let giuong = "";
            if (Array.isArray(result) && result.length > 0 && result[0].GIUONG) {
                giuong = result[0].GIUONG;
            } else if (result && result.GIUONG) {
                giuong = result.GIUONG;
            }

            sendRoomResult(rowId, giuong, requestId);
        } catch (e) {
            log.error('fetchRoomForPatient error:', e);
            sendRoomResult(rowId, "", requestId);
        }
    }

    /**
     * @param {string} rowId
     * @param {string} giuong
     * @param {string} [requestId]
     */
    function sendRoomResult(rowId, giuong, requestId) {
        window.postMessage({
            type: "FETCH_ROOM_RESULT",
            rowId: rowId,
            giuong: giuong,
            requestId: requestId
        }, window.location.origin);
    }



    /** 
     * Fetch vitals data for a patient using direct API call
     * @param {string} rowId 
     * @param {string} [requestId]
     */
    function fetchVitalsForPatient(rowId, requestId) {
        try {
            const rowData = _$("#grdBenhNhan").jqGrid('getRowData', rowId);
            const hosobenhanid = rowData.HOSOBENHANID || rowData.HoSoBenhAnID || "";
            const kbIdHienTai = rowData.KHAMBENHID || rowData.KhamBenhID || "";

            if (!hosobenhanid) {
                log.warn('No HOSOBENHANID found for row:', rowId);
                sendVitalsResult(rowId, {}, requestId);
                return;
            }

            /** @type {{weight?: string, height?: string, bmi?: string, bloodPressure?: string, pulse?: string, temperature?: string}} */
            let finalVitals = {};

            // TEST -1: Nhặt chỉ số lộ thiên từ Nhãn UI do tính năng "Quét Vitals" để lại (Ví dụ: "50kg | 160cm")
            try {
                const tr = document.getElementById(rowId);
                if (tr) {
                    const infoDisplay = tr.querySelector('.room-info-display');
                    if (infoDisplay) {
                        const txt = infoDisplay.textContent || '';
                        const m = txt.match(/([\d.]+)kg\s*\|\s*([\d.]+)cm/i);
                        if (m) {
                            finalVitals.weight = m[1];
                            finalVitals.height = m[2];
                            log.debug(`[Injected] Phục hồi Sinh hiệu từ Nhãn ui: W=${m[1]}, H=${m[2]}`);
                        }
                    }
                }
            } catch (e) { }

            // TEST 0: Nhặt luôn chỉ số nếu nó nằm lộ thiên ngay trên lưới giao diện (Tránh lỗi API trễ nghiệm)
            const gridW = rowData.CANNANG || rowData.CanNang || rowData.KHAMBENH_CANNANG || "";
            const gridH = rowData.CHIEUCAO || rowData.ChieuCao || rowData.KHAMBENH_CHIEUCAO || "";
            const gridP = rowData.MACH || rowData.Mach || rowData.KHAMBENH_MACH || "";
            const gridT = rowData.NHIETDO || rowData.NhietDo || rowData.KHAMBENH_NHIETDO || "";
            const gridBP = rowData.HUYETAP || rowData.HuyetAp || rowData.KHAMBENH_HUYETAP || "";

            if (gridW && gridW != "0" && gridW !== "") finalVitals.weight = gridW;
            if (gridH && gridH != "0" && gridH !== "") finalVitals.height = gridH;
            if (gridP && gridP != "0" && gridP !== "") finalVitals.pulse = gridP;
            if (gridT && gridT != "0" && gridT !== "") finalVitals.temperature = gridT;
            if (gridBP && gridBP != "0" && gridBP !== "") finalVitals.bloodPressure = gridBP;

            let weightFound = !!finalVitals.weight;
            let heightFound = !!finalVitals.height;

            // Lấy danh sách khám bệnh ID từ bảng Lịch Sử (nếu đang ở màn hình có lưới grdLS)
            let kbIdHistory = [];
            try {
                const lsRows = _$("#grdLS").jqGrid('getRowData');
                if (lsRows && lsRows.length > 0) {
                    kbIdHistory = lsRows.map(function (/** @type {any} */ r) {
                        return r.KHAMBENHID || r.KhamBenhID;
                    }).filter(Boolean);
                }
            } catch (e) {
                // Không sao, có thể không có lưới lịch sử
            }

            // Gộp ID hiện tại lên đầu tiên để ưu tiên
            let uniqueKHAMBENHIDs = Array.from(new Set([kbIdHienTai, ...kbIdHistory])).filter(Boolean);

            if (uniqueKHAMBENHIDs.length === 0) {
                sendVitalsResult(rowId, {}, requestId);
                return;
            }

            log.debug('[Injected] Danh sách các KHAMBENHID sẽ dò sinh hiệu:', uniqueKHAMBENHIDs);

            // Hàm hỗ trợ cất giữ Vitals
            /**
             * @param {any} rec
             * @param {string} srcName
             */
            function accumulateVitals(rec, srcName) {
                if (!rec) return;

                let bpHigh = "";
                let bpLow = "";
                let p = "";
                let t = "";
                let w = "";
                let h = "";

                // Fuzzy Search qua toàn bộ Key của rec
                for (let k in rec) {
                    if (!rec.hasOwnProperty(k)) continue;
                    let val = rec[k];
                    if (val === null || val === undefined || String(val).trim() === "" || val == "0" || val === 0) continue;

                    const uk = k.toUpperCase().trim();

                    if (!bpHigh && (uk === "KHAMBENH_HUYETAP" || uk === "KHAMBENH_HUYETAP_HIGH" || uk === "HUYETAP_HIGH" || uk === "HUYETAP" || uk === "HUYETAP1" || uk === "HUYET_AP_CAO" || uk === "HA_CAO" || uk === "HUYETAP_MAX" || uk === "HUYETAPMAX")) bpHigh = val;
                    if (!bpLow && (uk === "KHAMBENH_HUYETAP_DUOI" || uk === "KHAMBENH_HUYETAP_LOW" || uk === "HUYETAP_LOW" || uk === "HUYETAP2" || uk === "HUYET_AP_THAP" || uk === "HA_THAP" || uk === "HUYETAP_MIN" || uk === "HUYETAPMIN")) bpLow = val;
                    if (!p && (uk === "KHAMBENH_MACH" || uk === "MACH" || uk === "NHIP_TIM" || uk === "NHIP_MACH")) p = val;
                    if (!t && (uk === "KHAMBENH_NHIETDO" || uk === "NHIETDO" || uk === "NHIET_DO" || uk === "TEMP")) t = val;
                    if (!w && (uk === "KHAMBENH_CANNANG" || uk === "CANNANG" || uk === "CAN_NANG" || uk === "WEIGHT")) w = val;
                    if (!h && (uk === "KHAMBENH_CHIEUCAO" || uk === "CHIEUCAO" || uk === "CHIEU_CAO" || uk === "HEIGHT")) h = val;
                }

                let bp = String(bpHigh).trim();
                if (bpLow && bp && !bp.includes('/')) {
                    bp = `${bp}/${String(bpLow).trim()}`;
                }

                if (w && !weightFound) { finalVitals.weight = String(w); weightFound = true; }
                if (h && !heightFound) { finalVitals.height = String(h); heightFound = true; }
                if (p && !finalVitals.pulse) finalVitals.pulse = String(p);
                if (t && !finalVitals.temperature) finalVitals.temperature = String(t);
                if (bp && !finalVitals.bloodPressure) finalVitals.bloodPressure = bp;
                if (rec.BMI && !finalVitals.bmi) finalVitals.bmi = String(rec.BMI);

                if (w || h || bp || p || t) {
                    log.debug(`[Injected] TÌM THẤY Sinh hiệu qua ${srcName}: W=${w || '-'}, H=${h || '-'}, BP=${bp || '-'}, Pulse=${p || '-'}, Temp=${t || '-'}`);
                }
            }

            // TEST 1: NT.006 (Quét qua toàn bộ KHAMBENHID)
            for (let i = 0; i < uniqueKHAMBENHIDs.length; i++) {
                if (weightFound && heightFound && finalVitals.bloodPressure) break; // Đủ 3 thông số (W, H, BP) thì nghỉ

                const searchKbId = uniqueKHAMBENHIDs[i];
                log.debug(`[Injected] Dò Vitals với API NT.006 cho KHAMBENHID = ${searchKbId}...`);
                try {
                    const params = JSON.stringify({ KHAMBENHID: searchKbId });
                    const result = _jsonrpc.AjaxJson.ajaxCALL_SP_O("NT.006", params, 0);
                    if (result) {
                        const data = (typeof result === 'string' && result.trim() !== "") ? JSON.parse(result) : result;
                        const records = Array.isArray(data) ? data : [data];
                        for (let rec of records) accumulateVitals(rec, `NT.006 (KB=${searchKbId})`);
                    }
                } catch (spErr) { log.debug("Lỗi NT.006:", spErr); }
            }

            // TEST 2: NT.006.HSBA.HIS (Quét qua HOSOBENHANID) - Nơi giấu dữ liệu Cấp cứu
            if (!weightFound || !heightFound || !finalVitals.bloodPressure) {
                log.warn('[Injected] Vẫn thiếu số liệu. Thử vét bằng NT.006.HSBA.HIS (Mảng)...');
                try {
                    const paramsFall = JSON.stringify({ HOSOBENHANID: hosobenhanid });
                    const returnFall = _jsonrpc.AjaxJson.ajaxCALL_SP_O("NT.006.HSBA.HIS", paramsFall, 0);
                    if (returnFall) {
                        const data = (typeof returnFall === 'string' && returnFall.trim() !== "") ? JSON.parse(returnFall) : returnFall;
                        const records = Array.isArray(data) ? data : [data];
                        for (let rec of records) accumulateVitals(rec, `NT.006.HSBA.HIS (HSBA=${hosobenhanid})`);
                    }
                } catch (e) { log.debug("Lỗi NT.006.HSBA.HIS:", e); }
            }

            // TEST 3: NT.005 (Mã Khám bệnh Ngoại trú)
            if (!weightFound || !heightFound || !finalVitals.bloodPressure) {
                log.warn('[Injected] Vẫn thiếu số liệu. Thử mẻ lưới cuối NT.005 (Ngoại trú)...');
                for (let i = 0; i < uniqueKHAMBENHIDs.length; i++) {
                    if (weightFound && heightFound && finalVitals.bloodPressure) break;
                    const searchKbId = uniqueKHAMBENHIDs[i];
                    try {
                        const result = _jsonrpc.AjaxJson.ajaxCALL_SP_O("NT.005", searchKbId, 0);
                        if (result) {
                            const data = (typeof result === 'string' && result.trim() !== "") ? JSON.parse(result) : result;
                            const records = Array.isArray(data) ? data : [data];
                            for (let rec of records) accumulateVitals(rec, `NT.005 (KB=${searchKbId})`);
                        }
                    } catch (e) { }
                }
            }

            if (!weightFound && !heightFound) {
                log.warn(`[Injected] ❌ KHÔNG TÌM THẤY BẤT KỲ SINH HIỆU NÀO cho ${rowId} sau 3 tầng địa ngục.`);
            } else {
                log.debug(`[Injected] 🎉 TỔNG HỢP SINH HIỆU CUỐI CÙNG:`, finalVitals);
            }

            sendVitalsResult(rowId, finalVitals, requestId);
        } catch (e) {
            log.error('fetchVitalsForPatient error:', e);
            sendVitalsResult(rowId, {}, requestId);
        }
    }


    /**
 * @param {string} rowId
 * @param {any} vitals
 * @param {string} [requestId]
 */
    function sendVitalsResult(rowId, vitals, requestId) {
        window.postMessage({
            type: "FETCH_VITALS_RESULT",
            rowId: rowId,
            vitals: vitals,
            requestId: requestId
        }, window.location.origin);
    }

    /** 
     * Fetch full history data for a patient using direct API call
     * @param {string} rowId 
     * @param {string} [requestId]
     */
    function fetchHistoryForPatient(rowId, requestId) {
        try {
            const rowData = _$("#grdBenhNhan").jqGrid('getRowData', rowId);
            const hosobenhanid = rowData.HOSOBENHANID || rowData.HoSoBenhAnID || "";

            if (!hosobenhanid) {
                log.warn('No HOSOBENHANID found for row:', rowId);
                sendHistoryResult(rowId, {}, requestId);
                return;
            }

            const params = JSON.stringify({ HOSOBENHANID: hosobenhanid });
            const result = _jsonrpc.AjaxJson.ajaxCALL_SP_O("NT.006.HSBA.HIS", params, 0);

            /** @type {Record<string, any>} */
            let historyData = {};
            if (result) {
                try {
                    const data = (typeof result === 'string' && result.trim() !== "") ? JSON.parse(result) : result;
                    const records = Array.isArray(data) ? data : [data];

                    // Khởi tạo historyData rỗng
                    historyData = {};
                    let rawPathology = "";
                    let rawParaclinical = "";

                    // Quét ngược từ cuối mảng (Khoa Cấp cứu / Khám bệnh ban đầu) lên đầu mảng
                    for (let i = records.length - 1; i >= 0; i--) {
                        const rec = records[i];
                        if (!rec) continue;

                        // Lấy Lý do vào viện và Quá trình bệnh lý (Chỉ lấy nếu chưa có đợt nào trước đó ghi)
                        if (rec.LYDOVAOVIEN && !historyData.LYDOVAOVIEN) historyData.LYDOVAOVIEN = rec.LYDOVAOVIEN;
                        if (rec.QUATRINHBENHLY && !historyData.QUATRINHBENHLY) historyData.QUATRINHBENHLY = rec.QUATRINHBENHLY;

                        // Lấy Tiền sử bệnh
                        if (rec.TIENSUBENH_BANTHAN && !historyData.TIENSUBENH_BANTHAN) historyData.TIENSUBENH_BANTHAN = rec.TIENSUBENH_BANTHAN;
                        if (rec.TIENSUBENH_GIADINH && !historyData.TIENSUBENH_GIADINH) historyData.TIENSUBENH_GIADINH = rec.TIENSUBENH_GIADINH;

                        // Lấy Khám bệnh
                        if (rec.KHAMBENH_TOANTHAN && !historyData.KHAMBENH_TOANTHAN) historyData.KHAMBENH_TOANTHAN = rec.KHAMBENH_TOANTHAN;
                        if (rec.KHAMBENH_BOPHAN && !historyData.KHAMBENH_BOPHAN) historyData.KHAMBENH_BOPHAN = rec.KHAMBENH_BOPHAN;
                        if (rec.TOMTATKQCANLAMSANG && !historyData.TOMTATKQCANLAMSANG) historyData.TOMTATKQCANLAMSANG = rec.TOMTATKQCANLAMSANG;
                        if (rec.KHAMBENH_BENHSU && !historyData.KHAMBENH_BENHSU) historyData.KHAMBENH_BENHSU = rec.KHAMBENH_BENHSU;

                        // Nhặt thêm Sinh Hiệu đo ở Phòng Khám Cũ (Cấp cứu, Ngoại Trú)
                        const w = rec.KHAMBENH_CANNANG || rec.CANNANG;
                        const h = rec.KHAMBENH_CHIEUCAO || rec.CHIEUCAO;
                        if (w && w != "0" && !historyData.KHAMBENH_CANNANG) historyData.KHAMBENH_CANNANG = w;
                        if (h && h != "0" && !historyData.KHAMBENH_CHIEUCAO) historyData.KHAMBENH_CHIEUCAO = h;

                        if (rec.KHAMBENH_MACH && rec.KHAMBENH_MACH != "0" && !historyData.KHAMBENH_MACH) historyData.KHAMBENH_MACH = rec.KHAMBENH_MACH;
                        if (rec.KHAMBENH_NHIETDO && rec.KHAMBENH_NHIETDO != "0" && !historyData.KHAMBENH_NHIETDO) historyData.KHAMBENH_NHIETDO = rec.KHAMBENH_NHIETDO;

                        // Càn quét tiếp Huyết áp đề phòng backend đổi key
                        let hsBP = rec.KHAMBENH_HUYETAP || rec.HUYETAP || rec.HUYETAP_MAX || rec.KHAMBENH_HUYETAP_HIGH || rec.HUYET_AP_CAO || rec.HA_CAO || "";
                        let hsBPLow = rec.KHAMBENH_HUYETAP_DUOI || rec.HUYETAP_LOW || rec.HUYETAP_MIN || rec.KHAMBENH_HUYETAP_LOW || rec.HUYET_AP_THAP || rec.HA_THAP || "";
                        if (hsBP && hsBP != "0" && !historyData.KHAMBENH_HUYETAP) historyData.KHAMBENH_HUYETAP = hsBP;
                        if (hsBPLow && hsBPLow != "0" && !historyData.KHAMBENH_HUYETAP_DUOI) historyData.KHAMBENH_HUYETAP_DUOI = hsBPLow;

                        if (rec.KHAMBENH_NHIPTHO && rec.KHAMBENH_NHIPTHO != "0" && !historyData.KHAMBENH_NHIPTHO) historyData.KHAMBENH_NHIPTHO = rec.KHAMBENH_NHIPTHO;

                        // Gom chuỗi dữ liệu thô (Đính kèm thời gian) để nạp cho Trợ lý ảo AI
                        if (rec.QUATRINHBENHLY && rec.NGAYVAOVIEN) rawPathology += `[Ngày ${rec.NGAYVAOVIEN}]: ${rec.QUATRINHBENHLY}\n`;
                        if (rec.TOMTATKQCANLAMSANG && rec.NGAYVAOVIEN) rawParaclinical += `[Ngày ${rec.NGAYVAOVIEN}]: ${rec.TOMTATKQCANLAMSANG}\n`;
                    }

                    historyData.RAW_PATHOLOGY = rawPathology.trim();
                    historyData.RAW_PARACLINICAL = rawParaclinical.trim();

                    // Lấp đầy các khóa còn thiếu bằng dữ liệu của khoa hiện tại (phòng trường hợp các mốc trước không có)
                    const fallbackRec = records[0] || {};
                    for (const key in fallbackRec) {
                        if (fallbackRec.hasOwnProperty(key) && !historyData[key]) {
                            historyData[key] = fallbackRec[key];
                        }
                    }

                    log.debug(`[Injected] Thu thập Lịch sử Bệnh án luỹ tiến thành công:`, historyData);
                } catch (parseE) {
                    log.error('history parse error:', parseE);
                }
            }

            // ═══════════════════════════════════════════════════════════════
            // FALLBACK 1: Đọc Sinh hiệu trực tiếp từ Grid (rowData)
            // Quét linh động toàn bộ Key của Lưới vì VNPT đổi tên biến liên tục
            // ═══════════════════════════════════════════════════════════════
            const vitalKeywords = {
                'HUYETAP': 'KHAMBENH_HUYETAP', // Xử lý tách HIGH/LOW sau
                'MACH': 'KHAMBENH_MACH',
                'NHIETDO': 'KHAMBENH_NHIETDO',
                'NHIPTHO': 'KHAMBENH_NHIPTHO',
                'CANNANG': 'KHAMBENH_CANNANG',
                'CHIEUCAO': 'KHAMBENH_CHIEUCAO'
            };

            log.debug('[Injected] RowData từ Lưới DSBN:', JSON.stringify(rowData, null, 2));

            for (const key of Object.keys(rowData)) {
                if (!rowData[key] || rowData[key] === "0" || String(rowData[key]).trim() === "") continue;

                const val = rowData[key];
                const keyUpper = key.toUpperCase();

                // 1. Quét Huyết Áp (Rất nhiều biến thể: KHAMBENH_HUYETAP_HIGH, HUYETAP_HIGH, HUYETAP1...)
                if (keyUpper.includes('HUYETAP') || keyUpper.includes('HUYẾT ÁP')) {
                    if (keyUpper.includes('LOW') || keyUpper.includes('DUOI') || keyUpper.includes('2') || keyUpper.includes('THAP')) {
                        const currentHistVal = historyData['KHAMBENH_HUYETAP_DUOI'];
                        if (!currentHistVal || currentHistVal === "0" || String(currentHistVal).trim() === "") {
                            historyData['KHAMBENH_HUYETAP_DUOI'] = val;
                        }
                    } else {
                        // Mặc định coi là HIGH nếu không phải LOW
                        const currentHistVal = historyData['KHAMBENH_HUYETAP'];
                        if (!currentHistVal || currentHistVal === "0" || String(currentHistVal).trim() === "") {
                            historyData['KHAMBENH_HUYETAP'] = val;
                        }
                    }
                    continue; // Skip the rest for this key
                }

                // 2. Quét các Sinh hiệu khác
                for (const [kw, histKey] of Object.entries(vitalKeywords)) {
                    if (kw !== 'HUYETAP' && keyUpper.includes(kw)) {
                        const currentHistVal = historyData[histKey];
                        if (!currentHistVal || currentHistVal === "0" || String(currentHistVal).trim() === "") {
                            historyData[histKey] = val;
                        }
                        break;
                    }
                }
            }

            log.debug('[Injected] historyData sau grid fallback:', JSON.stringify(historyData, null, 2));

            // ═══════════════════════════════════════════════════════════════
            // FALLBACK 2: Nếu vẫn thiếu Huyết áp → Quét ngược lịch sử
            // các lần Nhập viện trước đó qua API NT.042.LST.BAN
            // ═══════════════════════════════════════════════════════════════
            const missingVitals = !historyData.KHAMBENH_HUYETAP || historyData.KHAMBENH_HUYETAP === "0";
            if (missingVitals) {
                try {
                    const benhnhanId = rowData.BENHNHANID || rowData.BenhNhanID || "";
                    if (benhnhanId) {
                        log.debug(`[Injected] Sinh hiệu trống cho HSBA hiện tại. Đang quét lần nhập viện cũ của BN: ${benhnhanId}...`);
                        const prevVitals = fetchVitalsFromPreviousAdmissions(benhnhanId, hosobenhanid);
                        if (prevVitals) {
                            const vitalKeys = [
                                'KHAMBENH_HUYETAP', 'KHAMBENH_HUYETAP_DUOI',
                                'KHAMBENH_MACH', 'KHAMBENH_NHIETDO', 'KHAMBENH_NHIPTHO',
                                'KHAMBENH_CANNANG', 'KHAMBENH_CHIEUCAO'
                            ];
                            for (const key of vitalKeys) {
                                if (prevVitals[key] && prevVitals[key] !== "0" && !historyData[key]) {
                                    historyData[key] = prevVitals[key];
                                }
                            }
                            log.debug(`[Injected] ✅ Đã bổ sung Sinh hiệu từ lần nhập viện cũ: HA=${prevVitals.KHAMBENH_HUYETAP}/${prevVitals.KHAMBENH_HUYETAP_DUOI}`);
                        } else {
                            log.debug(`[Injected] ⚠️ Không tìm thấy Sinh hiệu ở bất kỳ lần nhập viện nào trước đó.`);
                        }
                    }
                } catch (fallbackErr) {
                    log.warn('[Injected] Lỗi khi quét Sinh hiệu từ lần nhập viện cũ:', fallbackErr);
                }
            }

            sendHistoryResult(rowId, historyData, requestId);
        } catch (e) {
            log.error('fetchHistoryForPatient error:', e);
            sendHistoryResult(rowId, {}, requestId);
        }
    }

    /**
     * @param {string} rowId
     * @param {any} history
     * @param {string} [requestId]
     */
    function sendHistoryResult(rowId, history, requestId) {
        window.postMessage({
            type: "FETCH_HISTORY_RESULT",
            rowId: rowId,
            history: history,
            requestId: requestId
        }, window.location.origin);
    }

    /**
     * Quét ngược các lần nhập viện trước đó để tìm Sinh hiệu (Huyết áp, Mạch, Nhiệt độ...)
     * Sử dụng NT.042.LST.BAN để lấy danh sách lần nhập viện cũ,
     * rồi gọi NT.006.HSBA.HIS cho từng lần để moi Sinh hiệu.
     * @param {string} benhnhanId - Mã bệnh nhân (BENHNHANID)
     * @param {string} currentHsbaId - Mã HSBA hiện tại (để loại trừ, không quét lại)
     * @returns {Record<string,string>|null} - Sinh hiệu tìm được hoặc null
     */
    function fetchVitalsFromPreviousAdmissions(benhnhanId, currentHsbaId) {
        try {
            // Bước 1: Gọi NT.042.LST.BAN để lấy danh sách các lần nhập viện
            const xhr = new XMLHttpRequest();
            const restUrl = '/vnpthis/RestService';
            const queryParams = new URLSearchParams({
                postData: JSON.stringify({
                    func: "ajaxExecuteQueryPaging",
                    uuid: _jsonrpc.AjaxJson.uuid,
                    params: ["NT.042.LST.BAN"],
                    options: [
                        { name: "[0]", value: String(benhnhanId) }
                    ]
                }),
                _search: "false",
                rows: "500",
                page: "1",
                sidx: "",
                sord: "asc"
            });

            xhr.open('GET', `${restUrl}?${queryParams.toString()}`, false); // Synchronous
            xhr.send();

            if (xhr.status !== 200) {
                log.warn('[Injected] NT.042 request failed:', xhr.status);
                return null;
            }

            const historyList = JSON.parse(xhr.responseText);
            const admissions = (historyList && historyList.rows) ? historyList.rows : [];

            if (admissions.length <= 1) {
                log.debug('[Injected] Bệnh nhân chỉ có 1 lần nhập viện, không có lịch sử cũ để quét.');
                return null;
            }

            log.debug(`[Injected] Tìm thấy ${admissions.length} lần nhập viện. Quét ngược Sinh hiệu...`);

            // Bước 2: Duyệt ngược từ lần nhập viện CŨ NHẤT → MỚI NHẤT (bỏ qua HSBA hiện tại)
            for (let i = admissions.length - 1; i >= 0; i--) {
                const adm = admissions[i];
                const hsbaId = adm.HOSOBENHANID || "";

                // Bỏ qua HSBA hiện tại (đã quét ở trên rồi)
                if (!hsbaId || hsbaId === currentHsbaId) continue;

                try {
                    const params = JSON.stringify({ HOSOBENHANID: hsbaId });
                    const result = _jsonrpc.AjaxJson.ajaxCALL_SP_O("NT.006.HSBA.HIS", params, 0);

                    if (!result) continue;

                    const data = (typeof result === 'string' && result.trim() !== "") ? JSON.parse(result) : result;
                    const records = Array.isArray(data) ? data : [data];

                    // Quét từng đợt khám trong lần nhập viện này
                    /** @type {Record<string,string>} */
                    const vitals = {};
                    for (let j = records.length - 1; j >= 0; j--) {
                        const rec = records[j];
                        if (!rec) continue;

                        const ha = rec.KHAMBENH_HUYETAP || rec.HUYETAP || rec.HUYETAP_MAX || rec.KHAMBENH_HUYETAP_HIGH || rec.HUYET_AP_CAO || rec.HA_CAO || "";
                        const haD = rec.KHAMBENH_HUYETAP_DUOI || rec.HUYETAP_DUOI || rec.HUYETAP_MIN || rec.KHAMBENH_HUYETAP_LOW || rec.HUYET_AP_THAP || rec.HA_THAP || "";
                        if (ha && ha !== "0" && !vitals.KHAMBENH_HUYETAP) {
                            vitals.KHAMBENH_HUYETAP = ha;
                            vitals.KHAMBENH_HUYETAP_DUOI = haD || "";
                        }

                        const mach = rec.KHAMBENH_MACH || rec.MACH;
                        if (mach && mach !== "0" && !vitals.KHAMBENH_MACH) vitals.KHAMBENH_MACH = mach;

                        const nhietdo = rec.KHAMBENH_NHIETDO || rec.NHIETDO;
                        if (nhietdo && nhietdo !== "0" && !vitals.KHAMBENH_NHIETDO) vitals.KHAMBENH_NHIETDO = nhietdo;

                        const nhiptho = rec.KHAMBENH_NHIPTHO || rec.NHIPTHO;
                        if (nhiptho && nhiptho !== "0" && !vitals.KHAMBENH_NHIPTHO) vitals.KHAMBENH_NHIPTHO = nhiptho;

                        const cannang = rec.KHAMBENH_CANNANG || rec.CANNANG;
                        if (cannang && cannang !== "0" && !vitals.KHAMBENH_CANNANG) vitals.KHAMBENH_CANNANG = cannang;

                        const chieucao = rec.KHAMBENH_CHIEUCAO || rec.CHIEUCAO;
                        if (chieucao && chieucao !== "0" && !vitals.KHAMBENH_CHIEUCAO) vitals.KHAMBENH_CHIEUCAO = chieucao;
                    }

                    // Nếu tìm được Huyết áp → trả về ngay
                    if (vitals.KHAMBENH_HUYETAP) {
                        log.debug(`[Injected] 🎯 Tìm thấy Sinh hiệu từ HSBA cũ #${hsbaId} (Ngày: ${adm.NGAYVAOVIEN}): HA=${vitals.KHAMBENH_HUYETAP}/${vitals.KHAMBENH_HUYETAP_DUOI}`);
                        return vitals;
                    }
                } catch (innerErr) {
                    log.warn(`[Injected] Lỗi khi quét HSBA cũ #${hsbaId}:`, innerErr);
                }
            }

            return null;
        } catch (err) {
            log.error('[Injected] fetchVitalsFromPreviousAdmissions error:', err);
            return null;
        }
    }

    /**
     * Fetch treatment sheets via REST API (NT.024.DSPHIEU).
     * Pure network call — no DOM interaction needed.
     * @param {string} rowId - Patient row ID in grdBenhNhan
     * @param {string} [requestId]
     */
    function fetchTreatmentForPatient(rowId, requestId) {
        try {
            const rowData = _$("#grdBenhNhan").jqGrid('getRowData', rowId);
            const benhnhanId = rowData.BENHNHANID || '';

            // Tự động thu thập toàn bộ các Mã ID liên quan đến đợt khám của bệnh nhân
            // Vì khi chuyển khoa, KHAMBENHID thay đổi, nhưng HOSOBENHANID / TIEPNHANID giữ nguyên
            let rawCandidates = [
                rowData.HOSOBENHANID,
                rowData.TIEPNHANID,
                rowData.KHAMBENHID,
                rowData.MADIEUTRI,
                rowData.HOSOID,
                rowData.ID
            ];

            // Tăng cường: Bới móc thêm tất cả KHAMBENHID từ lưới lịch sử (grdLS) như Sinh Hiệu
            try {
                const lsRows = _$("#grdLS").jqGrid('getRowData');
                if (lsRows && lsRows.length > 0) {
                    const hsKbs = lsRows.map(function (/** @type {any} */ r) {
                        return r.KHAMBENHID || r.KhamBenhID;
                    }).filter(Boolean);
                    rawCandidates = rawCandidates.concat(hsKbs);
                    console.log('[Injected] Đã thêm các mã Khám bệnh từ Lịch sử vào danh sách quét:', hsKbs);
                }
            } catch (e) {
                // Ignore nếu lưới lịch sử không hiển thị
            }

            // Xóa rỗng, xóa trùng lặp
            const uniqueCandidates = Array.from(new Set(rawCandidates)).filter(val => val && val.trim() !== '');

            console.log('[Injected] Các mã ID gốc có thể dùng để quét Lịch sử Tờ điều trị:', uniqueCandidates);

            if (uniqueCandidates.length === 0) {
                console.warn('[Injected] Không tìm thấy bất kỳ ID nào để load phiếu điều trị.');
                sendTreatmentResult(rowId, [], requestId);
                return;
            }

            let currentIndex = 0;

            function tryFetchNext() {
                if (currentIndex >= uniqueCandidates.length) {
                    console.warn('[Injected] Đã thử hết các ID nhưng NT.024.DSPHIEU vẫn trả về rỗng.');
                    sendTreatmentResult(rowId, [], requestId);
                    return;
                }

                const currentTestId = uniqueCandidates[currentIndex];
                currentIndex++;

                console.log(`[Injected] Đang thử quét Lịch sử Điều trị bằng mã: ${currentTestId} ...`);

                _$.ajax({
                    url: '/vnpthis/RestService',
                    method: 'GET',
                    data: {
                        postData: JSON.stringify({
                            func: "ajaxExecuteQueryPaging",
                            uuid: _jsonrpc.AjaxJson.uuid,
                            params: ["NT.024.DSPHIEU"],
                            options: [
                                { name: "[0]", value: "" }, // Bắt buộc truyền rỗng
                                { name: "[1]", value: String(benhnhanId) },
                                { name: "[2]", value: "4" }, // CHÚ Ý: 4 là Loại/Trạng thái của Grid Lịch sử, KHÔNG PHẢI KHOA ID.
                                { name: "[3]", value: String(currentTestId) } // ID Khám/Hồ sơ
                            ]
                        }),
                        _search: false,
                        rows: 500,
                        page: 1,
                        sidx: "NGAYMAUBENHPHAM ",
                        sord: "desc"
                    },
                    success: function (/** @type {any} */ response) {
                        try {
                            const data = typeof response === 'string' ? JSON.parse(response) : response;
                            const rows = data.rows || [];

                            if (rows.length > 0) {
                                console.log(`[Injected] ✅ THÀNH CÔNG! Đã lấy đủ ${rows.length} Tờ điều trị nhờ mã: ${currentTestId}`);

                                // Map to treatment format
                                const treatments = rows.map(function (/** @type {any} */ r) {
                                    return {
                                        DIENBIEN: r.DIENBIENBENH || '',
                                        CHEDOCHAMSOC: r.CHEDOCHAMSOC || '',
                                        CHEDOANDD: r.CHEDOANDD || '',
                                        NGAYMAUBENHPHAM: r.NGAYMAUBENHPHAM || '',
                                        MAUBENHPHAMID: r.MAUBENHPHAMID || '',
                                        NGUOITAO: r.NGUOITAO || '',
                                        SOURCE: 'REST_API'
                                    };
                                });

                                const firstDB = treatments[0].DIENBIEN || '(trống)';
                                console.log('[Injected] Diễn biến mới nhất:', firstDB.substring(0, 100));

                                sendTreatmentResult(rowId, treatments, requestId);
                            } else {
                                // Nếu chưa thấy phiếu, thử mã ID tiếp theo
                                tryFetchNext();
                            }
                        } catch (parseErr) {
                            tryFetchNext();
                        }
                    },
                    error: function () {
                        // Thử lỗi mạng -> Next ID
                        tryFetchNext();
                    }
                });
            }

            // Bắt đầu vòng thử ID
            tryFetchNext();

        } catch (e) {
            console.error('fetchTreatmentForPatient error:', e);
            sendTreatmentResult(rowId, [], requestId);
        }
    }

    /**
     * @param {string} rowId
     * @param {any[]} treatmentList
     * @param {string} [requestId]
     */
    function sendTreatmentResult(rowId, treatmentList, requestId) {
        window.postMessage({
            type: "FETCH_TREATMENT_RESULT",
            rowId: rowId,
            treatmentList: treatmentList,
            requestId: requestId
        }, window.location.origin);
    }

    /**
     * Generic SP Call listener
     * @param {string} spName
     * @param {any} paramsObj
     * @param {string} [requestId]
     */
    function callSPGeneric(spName, paramsObj, requestId) {
        try {
            const params = (typeof paramsObj === 'string') ? paramsObj : JSON.stringify(paramsObj);
            const result = _jsonrpc.AjaxJson.ajaxCALL_SP_O(spName, params, 0);

            let finalResult = result;
            if (typeof result === 'string' && (result.startsWith('{') || result.startsWith('['))) {
                try { finalResult = JSON.parse(result); } catch (e) { }
            }

            window.postMessage({
                type: "CALL_SP_RESULT",
                spName: spName,
                result: finalResult,
                requestId: requestId
            }, window.location.origin);
        } catch (e) {
            log.error('callSPGeneric error:', spName, e);
            const err = /** @type {Error} */ (e);
            window.postMessage({
                type: "CALL_SP_RESULT",
                spName: spName,
                error: err.message,
                requestId: requestId
            }, window.location.origin);
        }
    }

    // 2. Initial Scan of IDs
    function scanGrid() {
        try {
            const grid = _$("#grdBenhNhan");
            if (grid.length === 0) return;

            const rowIds = grid.jqGrid('getDataIDs');
            const rowsData = rowIds.map((/** @type {any} */ id) => {
                const rowObj = grid[0].rows.namedItem(id);
                const rowData = grid.jqGrid('getRowData', id);

                if (rowObj) {
                    const cells = rowObj.cells;
                    for (let i = 0; i < cells.length; i++) {
                        const title = cells[i].title;
                        if (title && (title.includes('Phòng') || title.includes('Buồng'))) {
                            rowData._VNPT_ROOM_FALLBACK = title;
                            break;
                        }
                    }
                }

                return { id: id, data: rowData };
            });

            window.postMessage({
                type: "FROM_PAGE_SCRIPT",
                rows: rowsData
            }, window.location.origin);

        } catch (e) {
            log.error('VNPT HIS Extension Error:', e);
        }
    }

    // SMART GRID OBSERVER
    function setupGridObserver() {
        const grid = document.querySelector('#grdBenhNhan tbody');
        if (!grid) {
            setTimeout(setupGridObserver, 1000);
            return;
        }

        /** @type {any} */
        let debounceTimer = null;
        let lastRowCount = 0;

        const observer = new MutationObserver((_mutations) => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                const currentRowCount = grid.querySelectorAll('tr.ui-widget-content').length;
                if (currentRowCount !== lastRowCount) {
                    lastRowCount = currentRowCount;
                    log.debug('Grid changed, scanning...', currentRowCount);
                    scanGrid();
                }
            }, 500);
        });

        observer.observe(grid, { childList: true, subtree: true });
        scanGrid();
        log.debug('Grid observer initialized');
    }

    setupGridObserver();

})();
