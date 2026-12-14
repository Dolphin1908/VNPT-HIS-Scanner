/**
 * Unit Tests for VNPTStore Module (State Management)
 */

const fs = require('fs');
const path = require('path');

// Mock VNPTLogger
global.VNPTLogger = {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
};

// Load the module code
const moduleCode = fs.readFileSync(
    path.join(__dirname, '../modules/store.js'),
    'utf8'
);

describe('VNPTStore', () => {
    beforeEach(() => {
        localStorage.clear();
        window.VNPTStore = undefined;
        eval(moduleCode);
        VNPTStore.init();
    });

    describe('getState', () => {
        it('should return a snapshot of the state', () => {
            const state = VNPTStore.getState();

            expect(state).toHaveProperty('isScanning');
            expect(state).toHaveProperty('isDarkMode');
            expect(state).toHaveProperty('scanProgress');
        });

        it('should return a copy, not the original', () => {
            const state1 = VNPTStore.getState();
            const state2 = VNPTStore.getState();

            expect(state1).not.toBe(state2);
        });
    });

    describe('get', () => {
        it('should get a specific state value', () => {
            expect(VNPTStore.get('isScanning')).toBe(false);
            expect(VNPTStore.get('isDarkMode')).toBe(false);
        });
    });

    describe('set', () => {
        it('should set a specific state value', () => {
            VNPTStore.set('isDarkMode', true);
            expect(VNPTStore.get('isDarkMode')).toBe(true);
        });
    });

    describe('setState', () => {
        it('should update multiple values at once', () => {
            VNPTStore.setState({
                isScanning: true,
                isDarkMode: true
            });

            expect(VNPTStore.get('isScanning')).toBe(true);
            expect(VNPTStore.get('isDarkMode')).toBe(true);
        });
    });

    describe('subscribe', () => {
        it('should call callback when state changes', () => {
            const callback = jest.fn();
            VNPTStore.subscribe('isDarkMode', callback);

            VNPTStore.set('isDarkMode', true);

            expect(callback).toHaveBeenCalledWith(true, expect.any(Object));
        });

        it('should return unsubscribe function', () => {
            const callback = jest.fn();
            const unsubscribe = VNPTStore.subscribe('isDarkMode', callback);

            unsubscribe();
            VNPTStore.set('isDarkMode', true);

            expect(callback).not.toHaveBeenCalled();
        });

        it('should support wildcard subscription', () => {
            const callback = jest.fn();
            VNPTStore.subscribe('*', callback);

            VNPTStore.set('isScanning', true);

            expect(callback).toHaveBeenCalled();
        });
    });

    describe('actions', () => {
        it('startScan should set scanning state', () => {
            VNPTStore.actions.startScan('drug', 10);

            expect(VNPTStore.get('isScanning')).toBe(true);
            expect(VNPTStore.get('scanMode')).toBe('drug');
            expect(VNPTStore.get('scanProgress')).toEqual({ current: 0, total: 10 });
        });

        it('updateProgress should update current progress', () => {
            VNPTStore.actions.startScan('drug', 10);
            VNPTStore.actions.updateProgress(5);

            expect(VNPTStore.get('scanProgress').current).toBe(5);
        });

        it('endScan should reset scanning state', () => {
            VNPTStore.actions.startScan('drug', 10);
            VNPTStore.actions.endScan({ 'row1': 'UNSENT' });

            expect(VNPTStore.get('isScanning')).toBe(false);
            expect(VNPTStore.get('scanMode')).toBeNull();
            expect(VNPTStore.get('scanResults')).toHaveProperty('row1');
        });

        it('toggleDarkMode should toggle isDarkMode', () => {
            expect(VNPTStore.get('isDarkMode')).toBe(false);

            VNPTStore.actions.toggleDarkMode();
            expect(VNPTStore.get('isDarkMode')).toBe(true);

            VNPTStore.actions.toggleDarkMode();
            expect(VNPTStore.get('isDarkMode')).toBe(false);
        });

        it('selectPatient should set selectedPatientId', () => {
            VNPTStore.actions.selectPatient('patient-123');
            expect(VNPTStore.get('selectedPatientId')).toBe('patient-123');
        });

        it('clearResults should reset scanResults', () => {
            VNPTStore.setState({ scanResults: { 'row1': 'UNSENT' } });
            VNPTStore.actions.clearResults();

            expect(VNPTStore.get('scanResults')).toEqual({});
        });
    });

    describe('persistence', () => {
        it('should persist isDarkMode to localStorage', () => {
            VNPTStore.set('isDarkMode', true);

            const stored = JSON.parse(localStorage.getItem('vnpt_store_state'));
            expect(stored.data.isDarkMode).toBe(true);
        });

        it('should restore state from localStorage on init', () => {
            localStorage.setItem('vnpt_store_state', JSON.stringify({
                data: { isDarkMode: true },
                timestamp: Date.now()
            }));

            window.VNPTStore = undefined;
            eval(moduleCode);
            VNPTStore.init();

            expect(VNPTStore.get('isDarkMode')).toBe(true);
        });
    });
});
