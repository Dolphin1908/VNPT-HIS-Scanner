/**
 * Jest Test Setup
 * Mock browser APIs and global objects
 */

// Mock chrome API
global.chrome = {
    runtime: {
        getURL: (path) => `chrome-extension://test-id/${path}`,
        sendMessage: jest.fn(),
        onMessage: {
            addListener: jest.fn()
        }
    },
    tabs: {
        query: jest.fn(),
        sendMessage: jest.fn()
    },
    storage: {
        local: {
            get: jest.fn(),
            set: jest.fn()
        }
    }
};

// Mock localStorage
const localStorageMock = {
    store: {},
    getItem: function (key) {
        return this.store[key] || null;
    },
    setItem: function (key, value) {
        this.store[key] = String(value);
    },
    removeItem: function (key) {
        delete this.store[key];
    },
    clear: function () {
        this.store = {};
    }
};
Object.defineProperty(global, 'localStorage', { value: localStorageMock });

// Mock sessionStorage
Object.defineProperty(global, 'sessionStorage', { value: localStorageMock });

// Mock console methods to reduce noise in tests
global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn()
};

// Clear mocks before each test
beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
});
