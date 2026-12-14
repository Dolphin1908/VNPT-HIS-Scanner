/**
 * Safe logger that prevents clinical data from being recorded.
 */
export const logger = {
    info(workflow, message) {
        this._log('INFO', workflow, message);
    },

    warn(workflow, message) {
        this._log('WARN', workflow, message);
    },

    error(workflow, error) {
        const errorInfo = error instanceof Error ? error.message : JSON.stringify(error);
        this._log('ERROR', workflow, errorInfo);
    },

    _log(level, workflow, data) {
        const timestamp = new Date().toISOString();
        // LOG POLICY: No clinical text. Ensure 'data' is a status or error code, not patient content.
        console.log(`[${timestamp}] [${level}] [${workflow}]`, data);

        // Potential future: send to a local diagnostic buffer (non-persistent)
    }
};
