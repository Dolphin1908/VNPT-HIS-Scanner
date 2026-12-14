/**
 * Unit Tests for VNPTStorage Module
 */

// Import the module (we'll mock window)
const fs = require('fs');
const path = require('path');

// Load the module code
const moduleCode = fs.readFileSync(
    path.join(__dirname, '../modules/storage.js'),
    'utf8'
);

// Execute in context
eval(moduleCode);

describe('VNPTStorage', () => {
    const STORAGE_KEY = 'vnpt_scan_results';

    beforeEach(() => {
        localStorage.clear();
        // Re-init VNPTStorage by re-evaluating
        window.VNPTStorage = undefined;
        eval(moduleCode);
    });

    describe('saveResults', () => {
        it('should save results to localStorage', () => {
            const results = { 'row1': 'UNSENT', 'row2': 'OK' };
            VNPTStorage.saveResults(results);

            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            expect(stored.results).toEqual(results);
            expect(stored.timestamp).toBeDefined();
        });

        it('should include timestamp for TTL', () => {
            const results = { 'row1': 'UNSENT' };
            const before = Date.now();
            VNPTStorage.saveResults(results);
            const after = Date.now();

            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            expect(stored.timestamp).toBeGreaterThanOrEqual(before);
            expect(stored.timestamp).toBeLessThanOrEqual(after);
        });
    });

    describe('getResults', () => {
        it('should return null if no data stored', () => {
            const result = VNPTStorage.getResults();
            expect(result).toBeNull();
        });

        it('should return stored results', () => {
            const results = { 'row1': 'UNSENT' };
            VNPTStorage.saveResults(results);

            const retrieved = VNPTStorage.getResults();
            expect(retrieved).toEqual(results);
        });

        it('should return null for expired data (>24h)', () => {
            const oldData = {
                data: { 'row1': 'UNSENT' },
                timestamp: Date.now() - (25 * 60 * 60 * 1000) // 25 hours ago
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(oldData));

            const result = VNPTStorage.getResults();
            expect(result).toBeNull();
        });
    });

    describe('clearResults', () => {
        it('should remove stored results', () => {
            VNPTStorage.saveResults({ 'row1': 'UNSENT' });
            VNPTStorage.clearResults();

            expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
        });
    });

    describe('addResult', () => {
        it('should add a single result', () => {
            VNPTStorage.addResult('row1', 'UNSENT');

            const results = VNPTStorage.getResults();
            expect(results['row1']).toBe('UNSENT');
        });

        it('should merge with existing results', () => {
            VNPTStorage.saveResults({ 'row1': 'OK' });
            VNPTStorage.addResult('row2', 'UNSENT');

            const results = VNPTStorage.getResults();
            expect(results['row1']).toBe('OK');
            expect(results['row2']).toBe('UNSENT');
        });
    });
});
