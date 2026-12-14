const AIAuditLogger = {
    /**
     * @param {string} patientId 
     * @param {string} inputData 
     * @param {string} outputData 
     * @param {string} model 
     * @returns {Promise<void>}
     */
    async log(patientId, inputData, outputData, model) {
        const logEntry = {
            timestamp: new Date().toISOString(),
            patientId: patientId || "UNKNOWN",
            model: model,
            input: inputData,
            output: outputData
        };

        return new Promise((resolve) => {
            chrome.storage.local.get(['ai_audit_logs'], (/** @type {any} */ result) => {
                const logs = result.ai_audit_logs || [];
                logs.unshift(logEntry); // Add to beginning
                // Keep only last 1000 logs to save space
                if (logs.length > 1000) logs.length = 1000;
                chrome.storage.local.set({ ai_audit_logs: logs }, () => resolve());
            });
        });
    },

    /**
     * @returns {Promise<any[]>}
     */
    async getLogs() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['ai_audit_logs'], (/** @type {any} */ result) => {
                resolve(result.ai_audit_logs || []);
            });
        });
    },

    /**
     * @returns {Promise<void>}
     */
    async clearLogs() {
        return new Promise((resolve) => {
            chrome.storage.local.remove('ai_audit_logs', () => resolve());
        });
    }
};

/** @type {any} */
(window).AIAuditLogger = AIAuditLogger;
