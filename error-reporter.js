/**
 * Error Reporter - 統一錯誤捕捉、脫敏與本機回報模組
 *
 * 捕捉 method name、輸入摘要與淨化後的錯誤訊息（剝除 stack trace、路徑、行號、URL），
 * 產生可複製的離線錯誤回報文字。
 */

class ErrorReporter {
    constructor() {
        this.maxMessageLength = 200;
        this.onReportCallback = null;
        this._globalHandlersInstalled = false;
    }

    setOnReport(callback) {
        this.onReportCallback = typeof callback === 'function' ? callback : null;
    }

    installGlobalHandlers() {
        if (this._globalHandlersInstalled || typeof window === 'undefined') {
            return;
        }
        this._globalHandlersInstalled = true;

        window.addEventListener('error', (event) => {
            const err = event && event.error
                ? event.error
                : (event && event.message ? new Error(event.message) : new Error('Runtime error'));
            this.report('window.onerror', { type: 'runtime' }, err, {
                userMessage: '系統發生非預期錯誤，請複製錯誤回報提供協助'
            });
        });

        window.addEventListener('unhandledrejection', (event) => {
            const reason = event && 'reason' in event ? event.reason : new Error('Unhandled promise rejection');
            this.report('window.unhandledrejection', { type: 'promise' }, reason, {
                userMessage: '非同步操作發生錯誤，請複製錯誤回報提供協助'
            });
        });
    }

    report(methodName, input, error, options = {}) {
        const record = {
            id: this._generateId(),
            timestamp: new Date().toISOString(),
            env: this._getEnvironment(),
            method: String(methodName || 'unknown'),
            input: this._serializeInput(input),
            message: this.sanitizeErrorMessage(error)
        };

        console.error('[PayRight Error]', record);

        if (!options.silent && this.onReportCallback) {
            try {
                this.onReportCallback(record, options);
            } catch (_callbackError) {
                // 避免回報 UI 本身再次觸發無窮錯誤迴圈
            }
        }

        return record;
    }

    sanitizeErrorMessage(error) {
        let raw = '';
        if (error instanceof Error) {
            const name = error.name && error.name !== 'Error' ? `${error.name}: ` : '';
            raw = `${name}${error.message || ''}`;
        } else if (typeof error === 'string') {
            raw = error;
        } else if (error && typeof error === 'object') {
            if (typeof error.message === 'string') {
                raw = error.message;
            } else if (typeof error.code === 'string' || typeof error.code === 'number') {
                raw = `Error code ${error.code}`;
            }
        }

        if (!raw || !raw.trim()) {
            return 'Unknown error';
        }

        let cleaned = raw.split(/\r?\n/)[0].trim();
        cleaned = cleaned.replace(/\s+at\s+[^\s]+(\s*\([^)]*\))?/g, '');
        cleaned = cleaned.replace(/file:\/\/\/[^\s)'"]+/gi, '[path]');
        cleaned = cleaned.replace(/https?:\/\/[^\s)'"]+/gi, '[url]');
        cleaned = cleaned.replace(/[A-Za-z]:\\[^\s)'"]+/g, '[path]');
        cleaned = cleaned.replace(/(?:^|[\s(])\/(?:[\w.-]+\/)+[\w.-]+/g, ' [path]');
        cleaned = cleaned.replace(/\b[\w.-]+\.(?:m?js|ts|html|java|kt):\d+(?::\d+)?\b/gi, '[source]');
        cleaned = cleaned.replace(/:\d+:\d+\b/g, '');
        cleaned = cleaned.replace(/\s+/g, ' ').trim();

        if (!cleaned) {
            return 'Unknown error';
        }
        return cleaned.length > this.maxMessageLength
            ? `${cleaned.slice(0, this.maxMessageLength)}...`
            : cleaned;
    }

    formatReportText(record) {
        if (!record) {
            return '';
        }

        return [
            '【別多付・錯誤回報】',
            `代碼：${record.id}`,
            `時間：${record.timestamp}`,
            `環境：${record.env}`,
            `方法：${record.method}`,
            `輸入：${record.input}`,
            `訊息：${record.message}`
        ].join('\n');
    }

    _getEnvironment() {
        const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
        const isNative = typeof window !== 'undefined'
            && Boolean(window.Capacitor?.isNativePlatform?.());

        let os = 'Unknown OS';
        const androidMatch = ua.match(/Android\s([\d.]+)/i);
        const iosMatch = ua.match(/(?:iPhone|iPad).*OS\s([\d_]+)/i);
        const winMatch = ua.match(/Windows NT\s([\d.]+)/i);
        const macMatch = ua.match(/Mac OS X\s([\d_]+)/i);

        if (androidMatch) {
            os = `Android ${androidMatch[1]}`;
        } else if (iosMatch) {
            os = `iOS ${iosMatch[1].replace(/_/g, '.')}`;
        } else if (winMatch) {
            os = `Windows NT ${winMatch[1]}`;
        } else if (macMatch) {
            os = `macOS ${macMatch[1].replace(/_/g, '.')}`;
        }

        if (isNative) {
            const wvMatch = ua.match(/Chrome\/([\d.]+)/i);
            return wvMatch ? `${os} / APK (WebView ${wvMatch[1]})` : `${os} / APK`;
        }

        const chromeMatch = ua.match(/Chrome\/([\d.]+)/i);
        const browser = chromeMatch ? `Chrome ${chromeMatch[1]}` : 'Web';
        return `${os} / ${browser}`;
    }

    _serializeInput(input) {
        try {
            const json = JSON.stringify(input);
            return json === undefined ? 'null' : json;
        } catch (_e) {
            return '"[unserializable]"';
        }
    }

    _generateId() {
        const bytes = crypto.getRandomValues(new Uint8Array(3));
        const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        return `ERR-${hex.toUpperCase()}`;
    }
}

const errorReporter = new ErrorReporter();
globalThis.errorReporter = errorReporter;

if (typeof window !== 'undefined') {
    errorReporter.installGlobalHandlers();
}
