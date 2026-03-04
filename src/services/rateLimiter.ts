/**
 * Rate-limiting utilities for Gemini API calls.
 * Provides retry with exponential backoff and inter-call delays
 * to avoid 429 RESOURCE_EXHAUSTED errors on the free tier.
 */

/** Simple promise-based delay */
export const delay = (ms: number): Promise<void> =>
    new Promise(resolve => setTimeout(resolve, ms));

/**
 * Wraps an async function with retry + exponential backoff.
 * Retries on 429 and 5xx errors automatically.
 *
 * @param fn        The async function to execute
 * @param maxRetries Maximum number of retry attempts (default: 3)
 * @param baseDelay  Initial delay in ms before first retry (default: 2000)
 * @returns          The result of fn() on success
 */
export async function retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    baseDelay: number = 2000
): Promise<T> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error: any) {
            lastError = error;

            // Check if error is retryable (429, 500, 503, or RESOURCE_EXHAUSTED)
            const isRetryable = isRetryableError(error);

            if (!isRetryable || attempt === maxRetries) {
                throw error;
            }

            // Extract retry delay from error if available, otherwise use exponential backoff
            const retryAfterMs = extractRetryDelay(error) || baseDelay * Math.pow(2, attempt);
            const jitter = Math.random() * 1000; // 0-1s jitter to avoid thundering herd

            console.warn(
                `[RateLimiter] Attempt ${attempt + 1}/${maxRetries + 1} failed. ` +
                `Retrying in ${Math.round(retryAfterMs + jitter)}ms...`,
                error?.message?.substring(0, 100) || ''
            );

            await delay(retryAfterMs + jitter);
        }
    }

    throw lastError;
}

/** Check if an error is retryable (rate limit or server error) */
function isRetryableError(error: any): boolean {
    if (!error) return false;

    // Check HTTP status codes
    const status = error.status || error.statusCode || error.httpStatusCode;
    if (status === 429 || (status >= 500 && status < 600)) return true;

    // Check error message strings
    const message = String(error.message || error);
    if (
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('Too Many Requests') ||
        message.includes('quota') ||
        message.includes('500') ||
        message.includes('503')
    ) {
        return true;
    }

    return false;
}

/** Attempt to extract a retry delay (in ms) from the API error response */
function extractRetryDelay(error: any): number | null {
    const message = String(error.message || error);

    // Look for "Please retry in XXs" or "retryDelay":"XXs"
    const match = message.match(/retry\s+in\s+([\d.]+)s/i) ||
        message.match(/retryDelay.*?([\d.]+)s/i);

    if (match) {
        return Math.ceil(parseFloat(match[1]) * 1000);
    }

    return null;
}
