/**
 * VNPT HIS Extension v4.0.1
 * Nutrition Iframe Helper
 * 
 * Được inject vào iframe chứa form DD-03 qua web_accessible_resources.
 * Chạy trong PAGE CONTEXT (có truy cập jQuery).
 * Chỉ xử lý 1 lệnh: NUTRITION_FILL_FORM
 */
(function () {
    'use strict';
    var PARENT_ORIGIN = window.location.origin;

    var $ = window.jQuery || window.$;

    // Cleanup listener cũ (tránh duplicate)
    if (window._vnptNutritionHandler) {
        window.removeEventListener('message', window._vnptNutritionHandler);
    }

    window._vnptNutritionHandler = function (event) {
        if (event.source !== window.parent) return;
        if (event.origin !== PARENT_ORIGIN) return;
        if (!event.data || event.data.type !== 'NUTRITION_FILL_FORM') return;

        try {
            var d = event.data;
            var weight = d.weight || '';
            var height = d.height || '';
            var bp = d.bloodPressure || '';

            setVal('textfield_1535', weight);
            setVal('textfield_1536', height);

            // Xử lý Huyết áp (nếu có định dạng 120/80)
            if (bp && bp.includes('/')) {
                var parts = bp.split('/');
                setVal('textfield_1537', parts[0]);
                setVal('textfield_1538', parts[1]);
            } else if (bp) {
                setVal('textfield_1537', bp);
            }

            // Tự tính BMI = cân nặng / (chiều cao ^ 2)
            var bmi = '';
            var w = parseFloat(weight);
            var h = parseFloat(height);
            if (!isNaN(w) && !isNaN(h) && h > 0) {
                bmi = (w / (h * h)).toFixed(2);
            }
            setVal('textfield_1526', bmi);


            // Sụt cân trong 3 tháng gần đây: tick "Không"
            var sutCan = document.getElementById('checkbox_1527');
            if (sutCan && !sutCan.checked) sutCan.click();

            // Phần II: tick ALL "Không"
            ['checkbox_1539', 'checkbox_1540', 'checkbox_1553', 'checkbox_1554', 'checkbox_1542', 'checkbox_1543'].forEach(function (id) {
                var cb = document.getElementById(id);
                if (cb && !cb.checked) cb.click();
            });

            // Phần III: tick "Bổ sung DD qua miệng"
            var bsMieng = document.getElementById('checkbox_1546');
            if (bsMieng && !bsMieng.checked) bsMieng.click();

            sendResponse(true);
        } catch (e) {
            sendResponse(false, e.message || 'Lỗi không xác định');
        }
    };

    window.addEventListener('message', window._vnptNutritionHandler);

    function setVal(id, val) {
        var el = document.getElementById(id);
        if (!el) return;
        el.value = val;
        if ($) {
            $(el).trigger('change').trigger('input');
        } else {
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    function sendResponse(success, error) {
        var msg = { type: 'NUTRITION_FILL_RESULT', success: success };
        if (error) msg.error = error;
        window.parent.postMessage(msg, PARENT_ORIGIN);
    }
})();
