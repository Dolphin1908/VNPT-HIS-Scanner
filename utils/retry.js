/**
 * Utility for retrying asynchronous operations with exponential backoff.
 */
export const retry = async (fn, maxAttempts = 3, initialDelay = 1000) => {
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;
            if (attempt === maxAttempts) break;

            // Exponential backoff: 1s, 2s, 4s...
            const delay = initialDelay * Math.pow(2, attempt - 1);
            console.warn(`Attempt ${attempt} failed. Retrying in ${delay}ms...`, error);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }

    throw lastError;
};
