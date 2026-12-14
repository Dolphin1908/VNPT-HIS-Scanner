import { retry } from '../utils/retry.js';
import { logger } from '../utils/logger.js';

/**
 * Workflow to automatically fill HIS forms with patient data.
 */
export const FormAutofillWorkflow = {
    name: 'form-autofill',

    async execute(data, selectors) {
        logger.info(this.name, `Starting form autofill for ${data.patientId}`);

        try {
            // Logic to fill fields using selectors
            if (data.weight && selectors.weightField) {
                this._fillField(selectors.weightField, data.weight);
            }
            if (data.height && selectors.heightField) {
                this._fillField(selectors.heightField, data.height);
            }

            // ... additional fields ...

            logger.info(this.name, "Form autofill completed successfully");
            return true;
        } catch (error) {
            logger.error(this.name, error);
            return false;
        }
    },

    _fillField(selector, value) {
        const el = document.querySelector(selector);
        if (el) {
            el.value = value;
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }
};
