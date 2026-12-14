import { retry } from '../utils/retry.js';
import { logger } from '../utils/logger.js';

/**
 * Workflow to scan room/bed information for a patient.
 */
export const ScanRoomWorkflow = {
    name: 'scan-room',

    async execute(patientId) {
        logger.info(this.name, `Scanning room for patient ${patientId}`);

        try {
            const data = await retry(async () => {
                return new Promise((resolve, reject) => {
                    const requestId = Math.random().toString(36).substring(7);

                    const listener = (event) => {
                        if (event.data.type === 'FETCH_ROOM_RESULT' && event.data.rowId === patientId && event.data.requestId === requestId) {
                            window.removeEventListener('message', listener);
                            resolve(event.data.giuong);
                        }
                    };

                    window.addEventListener('message', listener);

                    window.postMessage({
                        type: 'REQ_FETCH_ROOM',
                        rowId: patientId,
                        requestId
                    }, window.location.origin);

                    setTimeout(() => {
                        window.removeEventListener('message', listener);
                        reject(new Error('Room scan timeout'));
                    }, 4000);
                });
            });

            return data || "N/A";
        } catch (error) {
            logger.error(this.name, error);
            return "Error";
        }
    }
};
