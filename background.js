/**
 * VNPT HIS Smart Scanner v4.0.1
 * Service Worker (Background Script)
 * 
 * Currently minimal — all features are accessed via the native menu bar
 * injected into the HIS page. The service worker is kept as a placeholder
 * for potential future features (e.g., alarms, context menus, or background sync).
 */

// Listen for extension install/update
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('[VNPT-HIS] Extension installed');
    } else if (details.reason === 'update') {
        console.log('[VNPT-HIS] Extension updated to v4.0.1');
    }
});
