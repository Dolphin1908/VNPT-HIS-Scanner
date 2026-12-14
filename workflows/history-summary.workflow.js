import { retry } from '../utils/retry.js';
import { logger } from '../utils/logger.js';
import { TreatmentParser } from '../parsers/treatment-parser.js';

/**
 * Workflow to generate a structured history summary using rule-based parsing.
 */
export const HistorySummaryWorkflow = {
    name: 'history-summary',

    async execute(patientId) {
        logger.info(this.name, `Generating history summary for patient ${patientId}`);

        try {
            const historyData = await retry(async () => {
                return new Promise((resolve, reject) => {
                    const requestId = Math.random().toString(36).substring(7);

                    const listener = (event) => {
                        if (event.data.type === 'FETCH_HISTORY_RESULT' && event.data.rowId === patientId && event.data.requestId === requestId) {
                            window.removeEventListener('message', listener);
                            resolve(event.data.history);
                        }
                    };

                    window.addEventListener('message', listener);

                    window.postMessage({
                        type: 'REQ_FETCH_HISTORY',
                        rowId: patientId,
                        requestId
                    }, window.location.origin);

                    setTimeout(() => {
                        window.removeEventListener('message', listener);
                        reject(new Error('History fetch timeout'));
                    }, 8000);
                });
            });

            // Rule-based processing
            const rawTreatment = historyData.QUATRINHBENHLY || historyData.RAW_PATHOLOGY || "";
            const structuredTimeline = TreatmentParser.parseTimeline(rawTreatment);

            return {
                reason: historyData.LYDOVAOVIEN || "N/A",
                timeline: structuredTimeline,
                currentStatus: historyData.KHAMBENH_TOANTHAN || "Ổn định",
                vitals: {
                    bp: `${historyData.KHAMBENH_HUYETAP || '--'}/${historyData.KHAMBENH_HUYETAP_DUOI || '--'}`,
                    pulse: historyData.KHAMBENH_MACH || '--',
                    temp: historyData.KHAMBENH_NHIETDO || '--'
                }
            };

        } catch (error) {
            logger.error(this.name, error);
            throw error;
        }
    }
};
