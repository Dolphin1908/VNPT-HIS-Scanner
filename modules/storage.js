/**
 * VNPT HIS Extension v4.0.1
 * Module: Storage (localStorage Persistence)
 * 
 * Lưu trữ kết quả quét vào localStorage để giữ lại khi refresh trang.
 */

const VNPTStorage = (function () {
    const STORAGE_KEY = 'vnpt_scan_results';

    /**
     * Lưu kết quả quét
     * @param {any} results - { rowId: status, ... }
     */
    function saveResults(results) {
        const data = {
            timestamp: Date.now(),
            results: results
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        console.log('[Storage] Đã lưu kết quả quét:', Object.keys(results).length, 'bệnh nhân');
    }

    /**
     * Lấy kết quả đã lưu (nếu còn hạn)
     * @returns {any}
     */
    function getResults() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;

        try {
            const data = JSON.parse(raw);
            const ageHours = (Date.now() - data.timestamp) / (1000 * 60 * 60);

            const configTTL = window.VNPTConfig?.cacheExpiry || 24;
            if (ageHours > configTTL) {
                console.log(`[Storage] Dữ liệu đã hết hạn (${configTTL} giờ), xóa cache`);
                clearResults();
                return null;
            }

            return data.results;
        } catch (e) {
            console.error('[Storage] Lỗi parse dữ liệu:', e);
            return null;
        }
    }

    /**
     * Xóa cache
     */
    function clearResults() {
        localStorage.removeItem(STORAGE_KEY);
        console.log('[Storage] Đã xóa cache');
    }

    /**
     * Thêm/cập nhật 1 kết quả
     * @param {string} rowId 
     * @param {string} status - 'UNSENT' | 'OK'
     */
    function addResult(rowId, status) {
        const results = getResults() || {};
        results[rowId] = status;
        saveResults(results);
    }

    /**
     * Khôi phục giao diện từ cache
     * @param {Function} applyStatusFn - Hàm gọi để áp dụng trạng thái lên row
     */
    function restoreUI(applyStatusFn) {
        const results = getResults();
        if (!results) return;

        console.log('[Storage] Khôi phục UI từ cache...');
        let count = 0;

        Object.keys(results).forEach(rowId => {
            const tr = document.getElementById(rowId);
            if (tr && results[rowId] === 'UNSENT') {
                applyStatusFn(tr);
                count++;
            }
        });

        console.log('[Storage] Đã khôi phục', count, 'cảnh báo');
    }

    /**
     * Lấy thời gian lưu cache
     * @returns {string|null}
     */
    function getCacheTime() {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;

        try {
            const data = JSON.parse(raw);
            return new Date(data.timestamp).toLocaleString('vi-VN');
        } catch {
            return null;
        }
    }

    // Public API
    return {
        saveResults,
        getResults,
        clearResults,
        addResult,
        restoreUI,
        getCacheTime
    };
})();

// Export for use in content.js
window.VNPTStorage = VNPTStorage;
