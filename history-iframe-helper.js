/**
 * VNPT HIS Smart Scanner v4.0.1
 * History Iframe Helper
 * * Inject vào iframe chứa form "Tạo Bệnh án".
 */
(function () {
    'use strict';
    var PARENT_ORIGIN = window.location.origin;
    var $ = window.jQuery || window.$;

    if (window._vnptHistoryHandler) {
        window.removeEventListener('message', window._vnptHistoryHandler);
    }

    // Shortcut inside iframe
    window.addEventListener('keydown', function (e) {
        var isL = e.key === 'L' || e.key === 'l';
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && isL) {
            window.VNPT_LogFormFields();
        }
    });

    window._vnptHistoryHandler = function (event) {
        if (event.source !== window.parent || event.origin !== PARENT_ORIGIN || !event.data) return;
        if (event.data.type === 'LOG_FIELDS') { window.VNPT_LogFormFields(); return; }
        if (event.data.type !== 'HISTORY_FILL_FORM') return;

        try {
            var data = event.data.history || {};
            var mapping = event.data.mapping || {};
            var defaultMsg = event.data.defaultMsg || "Chưa ghi nhận bất thường";
            var specializedFields = event.data.specializedFields || [];

            // Lấy mã ICD hiện tại từ form
            var icdInput = document.getElementById('txtMABENHCHINH') || document.querySelector('[name="txtMABENHCHINH"]');
            var icdCode = icdInput ? (icdInput.value || "").trim().toUpperCase() : "";

            // Lấy data từ file icd-mapping.js (Kiểm tra an toàn nếu file chưa load kịp)
            var icdData = (window.ICD_MAPPING && window.ICD_MAPPING[icdCode]) ? window.ICD_MAPPING[icdCode] : {};

            var promises = [];
            for (var key in mapping) {
                var fieldId = mapping[key];
                var val = data[key];

                // Nếu là trường chuyên khoa và trống -> Ưu tiên lấy từ ICD_MAPPING, nếu không có mới lấy defaultMsg
                if (specializedFields.indexOf(fieldId) !== -1 && (!val || val.trim() === '')) {
                    var ids = fieldId.split('|');
                    var icdVal = null;
                    for (var i = 0; i < ids.length; i++) {
                        if (icdData[ids[i]]) {
                            icdVal = icdData[ids[i]];
                            break;
                        }
                    }
                    val = icdVal || defaultMsg;
                }

                if (val !== undefined) {
                    if (key === 'GENERATED_SUMMARY' && event.data.useAiTyping) {
                        promises.push(typeValAsync(fieldId, val));
                    } else {
                        setVal(fieldId, val);
                    }
                }
            }

            Promise.all(promises).then(() => sendResponse(true)).catch(e => sendResponse(false, e.message));
        } catch (e) {
            sendResponse(false, e.message);
        }
    };

    window.addEventListener('message', window._vnptHistoryHandler);

    // Label keywords to search when field ID not found
    var LABEL_HINTS = {
        'txtTTNBRAVIEN': ['Tình trạng', 'ra viện'],
        'txtBENHLYDBLS': ['Quá trình bệnh lý', 'diễn biến lâm sàng'],
        'txtKQXNCLS': ['kết quả xét nghiệm', 'cận lâm sàng', 'giá trị chẩn đoán'],
        'txtPPDIEUTRI': ['Phương pháp điều trị'],
        'txtHDTVACDT': ['Hướng điều trị', 'chế độ tiếp theo']
    };

    function getFieldElement(fieldIdStr) {
        if (!fieldIdStr) return null;
        var ids = fieldIdStr.split('|');
        var el = null;
        var targetId = ids[0];

        for (var i = 0; i < ids.length; i++) {
            var currId = ids[i];
            el = document.getElementById(currId) || document.querySelector('[name="' + currId + '"]');
            if (el) return { el: el, targetId: currId };
        }

        if (!el && LABEL_HINTS[ids[0]]) {
            var hints = LABEL_HINTS[ids[0]];
            var allTextareas = document.querySelectorAll('textarea');
            for (var t = 0; t < allTextareas.length; t++) {
                var ta = allTextareas[t];
                var container = ta.closest('tr') || ta.closest('div') || ta.parentElement;
                if (!container) continue;
                var containerText = container.textContent || '';
                var prevSibling = container.previousElementSibling;
                var prevText = prevSibling ? (prevSibling.textContent || '') : '';
                var searchText = containerText + ' ' + prevText;

                var matched = hints.every(function (hint) { return searchText.includes(hint); });
                if (matched) {
                    console.log('[VNPT-Helper] Found "' + targetId + '" via label search:', ta.id || ta.name || '(no id)');
                    return { el: ta, targetId: targetId };
                }
            }
        }
        return null;
    }

    function typeValAsync(fieldIdStr, val) {
        return new Promise(function (resolve, reject) {
            var found = getFieldElement(fieldIdStr);
            if (!found) {
                console.warn('[VNPT-Helper] Field NOT FOUND for typing:', fieldIdStr);
                return resolve(undefined);
            }
            var el = found.el;
            el.value = '';
            var i = 0;
            var interval = setInterval(function () {
                el.value += val.charAt(i);

                if ($) {
                    $(el).trigger('input');
                } else {
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                }

                el.scrollTop = el.scrollHeight; // Scroll down

                i++;
                if (i >= val.length) {
                    clearInterval(interval);
                    if ($) {
                        $(el).trigger('change');
                    } else {
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    resolve(undefined);
                }
            }, 10); // 10ms per char for fast typing
        });
    }

    function setVal(fieldIdStr, val) {
        if (val === undefined || val === null) return;
        var found = getFieldElement(fieldIdStr);
        if (!found) return;
        var el = found.el;
        el.value = val;
        if ($) { $(el).trigger('change').trigger('input'); } 
        else { 
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    function sendResponse(success, error) {
        window.parent.postMessage({
            type: 'HISTORY_FILL_RESULT',
            success: success,
            error: error
        }, PARENT_ORIGIN);
    }

    // Utility to log all form fields (for user to help mapping)
    window.VNPT_LogFormFields = function () {
        var inputs = document.querySelectorAll('input, textarea, select');
        var fields = Array.from(inputs).map(function (el) {
            return {
                id: el.id,
                name: el.name,
                placeholder: el.placeholder,
                value: el.value,
                label: el.closest('.x-form-item')?.querySelector('label')?.textContent || ''
            };
        });
        console.table(fields);
        return fields;
    };
})();