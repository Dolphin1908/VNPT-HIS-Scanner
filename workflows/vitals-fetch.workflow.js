import { retry } from '../utils/retry.js';
import { logger } from '../utils/logger.js';

/**
 * Workflow to fetch vitals for a specific patient.
 */
export const VitalsFetchWorkflow = {
    name: 'vitals-fetch',

    async execute(patientId) {
        logger.info(this.name, `Starting vitals fetch for patient ${patientId}`);

        try {
            const vitals = await retry(async () => {
                return new Promise((resolve, reject) => {
                    const requestId = Math.random().toString(36).substring(7);

                    const listener = (event) => {
                        if (event.data.type === 'FETCH_VITALS_RESULT' && event.data.requestId === requestId) {
                            window.removeEventListener('message', listener);
                            resolve(event.data.vitals);
                        }
                    };

                    window.addEventListener('message', listener);

                    window.postMessage({
                        type: 'REQ_FETCH_VITALS',
                        rowId: patientId,
                        requestId
                    }, window.location.origin);

                    // Timeout for the specific request
                    setTimeout(() => {
                        window.removeEventListener('message', listener);
                        reject(new Error('Vitals fetch timeout'));
                    }, 5000);
                });
            });

            logger.info(this.name, `Successfully fetched vitals for ${patientId}`);
            return vitals;

        } catch (error) {
            logger.error(this.name, error);
            throw error;
        }
    }
};
