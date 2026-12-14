/**
 * VNPT HIS Extension v3.5.1
 * Type Definitions
 */

// ===========================================
// CONFIG TYPES
// ===========================================
declare global {
    interface VNPTRetryConfig {
        maxRetries: number;
        baseDelayMs: number;
        maxDelayMs: number;
    }

    interface VNPTSelectors {
        patientGrid: {
            table: string;
            rows: string;
            cells: {
                name: string[];
                room: string[];
                doctor: string[];
                dob: string[];
                gender: string[];
                icon: string[];
            };
        };
        drugGrid: {
            container: string;
            grid: string;
            loader: string;
            rows: string;
            cells: {
                name: string;
                amount: string;
                status: string;
                icon: string;
            };
        };
        nutritionForm: {
            iframe: string;
            fields: {
                weight: string;
                height: string;
                bmi: string;
            };
            section2: {
                sutCan: string;
                bmiThap: string;
                teoCo: string;
                phuNgoaiVi: string;
                benhLyTieuHoa: string;
                anUongGiamSut: string;
            };
            section3: {
                boSungMieng: string;
            };
            buttons: {
                createNew: string;
                confirmSuccess: string;
            };
        };
        ui: {
            mainPanel: string;
            buttons: {
                scanDrug: string;
                scanRoom: string;
                scanVitals: string;
                createNutrition: string;
                dashboard: string;
                stop: string;
                clear: string;
                minimize: string;
                darkToggle: string;
            };
            status: string;
            progress: string;
        };
        nativeMenu: {
            container: string;
            items: {
                scanDrug: string;
                scanRoom: string;
                scanVitals: string;
                createNutrition: string;
                toggleUI: string;
            };
        };
    }

    interface VNPTClasses {
        activeRow: string;
        warningBadge?: string;
        minimized: string;
        darkMode: string;
        hasRealName: string;
        nativeActive: string;
    }

    interface VNPTTimeouts {
        scanDelay: number;
        loadTimeout: number;
        pollingInterval: number;
        menuEventDelay: number;
        maxWaitTime: number;
    }

    interface VNPTStorageKeys {
        scanResults: string;
        darkMode: string;
        errorLogs: string;
    }

    interface VNPTSecurity {
        allowedOrigin: string;
    }

    interface VNPTConfigType {
        VERSION: string;
        DEBUG: boolean;
        cacheExpiry?: number;
        retry: VNPTRetryConfig;
        selectors: Record<string, any>;
        classes: VNPTClasses;
        timeouts: VNPTTimeouts;
        storage: VNPTStorageKeys;
        security: VNPTSecurity;
    }

    // ===========================================
    // LOGGER TYPES
    // ===========================================
    interface VNPTErrorLogEntry {
        time: string;
        module: string;
        message: string;
        data: unknown;
        url: string;
    }

    interface VNPTLoggerType {
        debug(module: string, message: string, ...args: unknown[]): void;
        info(module: string, message: string, ...args: unknown[]): void;
        warn(module: string, message: string, ...args: unknown[]): void;
        error(module: string, message: string, data?: unknown): VNPTErrorLogEntry;
        getErrorLogs(): VNPTErrorLogEntry[];
        clearErrorLogs(): void;
        isDebugEnabled(): boolean;
    }

    // ===========================================
    // STORAGE TYPES
    // ===========================================
    interface VNPTScanResults {
        [rowId: string]: 'UNSENT' | 'OK';
    }

    interface VNPTStorageType {
        saveResults(results: VNPTScanResults): void;
        getResults(): VNPTScanResults | null;
        clearResults(): void;
        addResult(rowId: string, status: 'UNSENT' | 'OK'): void;
        restoreUI(applyStatusFn: (tr: HTMLTableRowElement) => void): void;
        getCacheTime(): string | null;
    }

    // ===========================================
    // SHORTCUTS TYPES
    // ===========================================
    type ShortcutAction = 'scanDrugs' | 'scanRooms' | 'scanVitals' | 'createNutrition' | 'toggleDark' | 'minimize' | 'clearCache';

    interface VNPTShortcutsType {
        init(): void;
        register(action: ShortcutAction, handler: () => void): void;
        getShortcutList(): Array<{ key: string; description: string }>;
    }

    // ===========================================
    // NOTIFICATION TYPES
    // ===========================================
    interface VNPTNotificationType {
        init(): void;
        requestPermission(): Promise<boolean>;
        send(title: string, body: string, icon?: string): void;
    }

    // ===========================================
    // REALTIME TYPES
    // ===========================================
    interface VNPTRealtimeCallbacks {
        onNew?: (id: string, name: string) => void;
        onRemoved?: (id: string) => void;
    }

    export type ToastType = 'info' | 'warning' | 'success';

    interface VNPTRealtimeType {
        showToast(message: string, type?: ToastType): void;
    }

    // ===========================================
    // UI TYPES
    // ===========================================
    interface VNPTUIType {
        init(): void;
        toggleDarkMode(): boolean;
        isDarkMode(): boolean;
        updateProgress(current: number, total: number): void;
        showNotification(message: string, type?: ToastType): void;
    }

    // ===========================================
    // INTEGRATION TYPES
    // ===========================================
    interface VNPTRoom {
        id: number;
        name: string;
    }

    interface VNPTDoctor {
        id: string;
        name: string;
    }

    interface VNPTOverview {
        total: number;
        withDrugs: number;
        warnings: number;
        ok: number;
    }

    interface VNPTIntegrationType {
        getRoomList(): VNPTRoom[];
        getDoctorList(): VNPTDoctor[];
        setFilter(type: 'room' | 'doctor', value: string | null): void;
        clearFilters(): void;
        filterRows(rows: NodeListOf<HTMLTableRowElement>): HTMLTableRowElement[];
        getOverview(): VNPTOverview;
        injectFilterUI(container: HTMLElement): void;
    }

    // ===========================================
    // STORE TYPES (State Management)
    // ===========================================
    interface VNPTState {
        // Scan state
        isScanning: boolean;
        scanMode: 'drug' | 'room' | null;
        scanProgress: { current: number; total: number };
        scanResults: VNPTScanResults;

        // Patient state
        selectedPatientId: string | null;
        patientList: Array<{ id: string; data: Record<string, unknown> }>;

        // UI state
        isDarkMode: boolean;
        isPanelMinimized: boolean;
        isPanelVisible: boolean;

        // Filter state
        selectedRoom: string | null;
        selectedDoctor: string | null;

        // Connection state
        isOnline: boolean;
        lastSync: number | null;

        // Statistics
        roomStatistics: Record<string, number>;

        // Cache
        patientDataMap: Record<string, any>;
        vitalsDataMap: Record<string, { weight?: string, height?: string, bmi?: string, bloodPressure?: string, pulse?: string, temperature?: string }>;

        // Index signature for dynamic access
        [key: string]: any;
    }

    interface VNPTStoreActions {
        startScan(mode: 'drug' | 'room', total: number): void;
        updateProgress(current: number): void;
        updateProgress(current: number): void;
        endScan(results?: VNPTScanResults, roomStats?: Record<string, number>): void;
        selectPatient(patientId: string | null): void;
        toggleDarkMode(): void;
        togglePanel(): void;
        setFilter(room?: string | null, doctor?: string | null): void;
        clearResults(): void;
        setPatientList(patients: VNPTState['patientList']): void;
        updatePatientDataMap(rows: any[]): void;
        updateVitals(patientId: string, vitals: { weight?: string, height?: string, bmi?: string, bloodPressure?: string, pulse?: string, temperature?: string }): void;
    }

    interface VNPTStoreType {
        getState(): VNPTState;
        get<K extends keyof VNPTState>(key: K): any;
        set<K extends keyof VNPTState>(key: K, value: any): void;
        setState(updates: Partial<VNPTState>): void;
        subscribe(key: keyof VNPTState | '*', callback: (value: any, state: VNPTState) => void): () => void;
        init(): void;
        actions: VNPTStoreActions;
        readonly state: VNPTState;
    }

    // ===========================================
    // HISTORY TYPES
    // ===========================================
    interface VNPTHistoryType {
        init(): void;
        fetchHistoryForPatient(rowId: string): Promise<Record<string, unknown> | null>;
        doFillForm(iframe?: HTMLIFrameElement): Promise<void>;
    }

    // ===========================================
    // GLOBAL WINDOW EXTENSIONS
    // ===========================================
    interface Window {
        VNPTConfig: VNPTConfigType;
        VNPTLogger: VNPTLoggerType;
        VNPTStore: VNPTStoreType;
        VNPTStorage: VNPTStorageType;
        VNPTShortcuts: VNPTShortcutsType;
        VNPTNotification: VNPTNotificationType;
        VNPTRealtime: VNPTRealtimeType;
        VNPTUI: VNPTUIType;
        VNPTIntegration: VNPTIntegrationType;
        VNPTMessaging: { init: (cb: () => void) => void, sendRequest: (type: string, payload?: any, timeout?: number) => Promise<any> };
        VNPTMenuManager: { injectNativeMenu: (callbacks: any) => boolean, updateProgress: (p: number, c?: boolean) => void, toggleStopButton: (s: boolean) => void };
        VNPTRowObserver: { init: (onSelect: (id: string) => void) => void };
        VNPTScanFlow: { start: (mode: 'room' | 'vitals', options: any) => Promise<void>, stop: () => void, isScanning: () => boolean };
        VNPTHistory: VNPTHistoryType;
        VNPTNutrition: { init: () => void; doFillForm: (iframe?: HTMLIFrameElement) => Promise<void> };
        VNPTDashboard: { show: () => void, showMini: (anchor: HTMLElement) => void, hideMini: () => void };
        VNPTExport?: { toCSV: (options?: any) => void; toJSON: (options?: any) => void };
        VNPTSelectors?: VNPTSelectors;
        VNPTMessagingBridge?: any;
        _vnptScanningRowId?: string;
        _vnptRealtimeDebounce?: number;
    }
}

export { };
