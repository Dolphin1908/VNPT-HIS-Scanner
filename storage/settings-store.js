class SettingsStore {
    constructor() {
        this.cache = null;
        this.DEFAULT_SETTINGS = {
            scanTimeout: 5000,
            apiTimeout: 8000,
            autoScan: true,
            vitalsDisplay: true,
            historySummary: true,
            templateAutofill: true,
            darkMode: false,
            aiEnabled: false
        };
    }

    async load() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['his_settings'], (result) => {
                this.cache = result.his_settings || { ...this.DEFAULT_SETTINGS };
                resolve(this.cache);
            });
        });
    }

    async save(newSettings) {
        this.cache = { ...this.cache, ...newSettings };
        return new Promise((resolve) => {
            chrome.storage.local.set({ his_settings: this.cache }, () => {
                resolve(this.cache);
            });
        });
    }

    get(key) {
        if (!this.cache) return this.DEFAULT_SETTINGS[key];
        return this.cache[key] !== undefined ? this.cache[key] : this.DEFAULT_SETTINGS[key];
    }
}

export const settingsStore = new SettingsStore();
