/**
 * VNPT HIS Smart Scanner v4.0.1
 * Module: Row Observer (Interaction Tracking)
 * 
 * Handles patient selection and grid interactions.
 */

const VNPTRowObserver = (function () {

    /**
     * Initialize listeners for patient selection
     * @param {Function} onSelect - Callback when a patient is selected
     */
    function init(onSelect) {
        // 1. Mouse Click Listener
        document.addEventListener('mousedown', (e) => {
            const target = /** @type {HTMLElement} */ (e.target);
            if (!target) return;

            const tr = target.closest('tr.ui-widget-content');
            if (tr && tr.id && tr.id.length > 5) {
                const grid = tr.closest('#grdBenhNhan');
                if (grid) {
                    onSelect(tr.id);
                }
            }
        }, true);

        // 2. Fallback: Interval Check for jqGrid highlight
        setInterval(() => {
            const activeRow = document.querySelector('#grdBenhNhan tr.ui-state-highlight');
            if (activeRow && activeRow.id) {
                onSelect(activeRow.id);
            }
        }, 2000);
    }

    return {
        init
    };
})();

window.VNPTRowObserver = VNPTRowObserver;
