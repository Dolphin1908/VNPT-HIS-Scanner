/**
 * SECURE JWT STORAGE (Closure-based)
 * Captured from HIS API calls for background authentication.
 */
window.JWTStore = (function () {
    let _token = null;
    return {
        set: (token) => {
            _token = token;
            // Broadcast to content script
            window.postMessage({ type: 'VNPT_TOKEN_CAPTURED', token: token }, window.location.origin);
        },
        get: () => _token,
        clear: () => { _token = null; }
    };
})();

// Automatic capture logic moved to ajax-interceptor.js
