/**
 * VNPT HIS Smart Scanner v4.0.1
 * Module: Dashboard (Analytics & Statistics)
 * 
 * Hiển thị thống kê trực quan phân bổ bệnh nhân theo buồng.
 * Hỗ trợ hiển thị Mini-Dashboard với thiết kế cao cấp và vị trí thông minh.
 */

const VNPTDashboard = (function () {
    /**
     * Escape HTML entities for safe innerHTML interpolation.
     * @param {string} value
     * @returns {string}
     */
    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /**
     * Hiển thị Dashboard Modal
     */
    function showDashboard() {
        closeDashboard();

        const overview = window.VNPTIntegration ? window.VNPTIntegration.getOverview() : { total: 0 };

        const modal = document.createElement('div');
        modal.id = 'vnpt-dashboard-modal';
        modal.className = 'vnpt-glass-overlay';
        modal.innerHTML = `
            <div class="vnpt-dashboard-content">
                <div class="vnpt-dashboard-header">
                    <h3>📊 Thống kê Hoạt động</h3>
                    <button id="vnpt-dashboard-close">&times;</button>
                </div>
                
                <div class="vnpt-dashboard-grid">
                    <div class="vnpt-chart-card">
                        <h4>Phân bổ theo Buồng</h4>
                        <div id="vnpt-room-chart-container" class="vnpt-room-stats-list"></div>
                    </div>

                    <div class="vnpt-stats-column">
                        <div class="vnpt-stat-card">
                            <span class="stat-icon">🏥</span>
                            <div class="stat-info">
                                <span class="stat-value" id="dash-total-patients">${overview.total}</span>
                                <span class="stat-label">Tổng số bệnh nhân</span>
                            </div>
                        </div>
                        <div class="vnpt-stat-card">
                            <span class="stat-icon">🚪</span>
                            <div class="stat-info">
                                <span class="stat-value" id="dash-total-rooms">0</span>
                                <span class="stat-label">Số buồng đã quét</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="vnpt-dashboard-footer">
                    <button id="vnpt-export-csv-dash" class="vnpt-btn vnpt-btn-secondary">Xuất Báo cáo CSV</button>
                    <button id="vnpt-dashboard-ok" class="vnpt-btn vnpt-btn-primary">Đóng</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        injectDashboardStyles();
        renderRoomStats();

        modal.querySelector('#vnpt-dashboard-close')?.addEventListener('click', closeDashboard);
        modal.querySelector('#vnpt-dashboard-ok')?.addEventListener('click', closeDashboard);
        modal.querySelector('#vnpt-export-csv-dash')?.addEventListener('click', () => {
            if (window.VNPTExport) window.VNPTExport.toCSV();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeDashboard();
        });
    }

    /**
     * Hiển thị Mini Dashboard khi hover
     * @param {HTMLElement} anchor 
     */
    function showMini(anchor) {
        hideMini();

        const rect = anchor.getBoundingClientRect();
        const miniWidth = 240;
        const spacing = 15;

        let leftPos = rect.right + spacing;
        // Smart Positioning: If no space on right, show on left
        if (leftPos + miniWidth > window.innerWidth) {
            leftPos = rect.left - miniWidth - spacing;
        }

        const mini = document.createElement('div');
        mini.id = 'vnpt-mini-dashboard';
        mini.className = 'vnpt-mini-card';
        mini.style.top = `${rect.top}px`;
        mini.style.left = `${leftPos}px`;
        mini.style.width = `${miniWidth}px`;

        mini.innerHTML = `
            <div class="mini-header">
                <span>📊 Mật độ Buồng</span>
                <span class="mini-tag">Live</span>
            </div>
            <div id="vnpt-mini-chart-container" class="vnpt-room-stats-list mini"></div>
        `;

        document.body.appendChild(mini);
        injectDashboardStyles();
        renderRoomStats('vnpt-mini-chart-container');
    }

    function hideMini() {
        const mini = document.getElementById('vnpt-mini-dashboard');
        if (mini) mini.remove();
    }

    /**
     * Render room statistics
     */
    function renderRoomStats(containerId = 'vnpt-room-chart-container') {
        const container = document.getElementById(containerId);
        if (!container || !window.VNPTStore) return;

        const isMini = containerId.includes('mini');
        const stats = window.VNPTStore.get('roomStatistics') || {};
        const entries = Object.entries(stats).sort((a, b) => b[1] - a[1]);
        const totalInRooms = Object.values(stats).reduce((a, b) => a + b, 0);
        const highestCount = entries.length > 0 ? entries[0][1] : 0;

        const totalRoomsEl = document.getElementById('dash-total-rooms');
        if (totalRoomsEl) totalRoomsEl.textContent = entries.length.toString();

        if (entries.length === 0) {
            container.innerHTML = `<div class="empty-stats">${isMini ? 'Chưa có dữ liệu' : 'Chưa có dữ liệu buồng. Hãy chạy "Quét Buồng" trước.'}</div>`;
            return;
        }

        container.innerHTML = entries.map(([name, count]) => {
            const percent = totalInRooms > 0 ? Math.round((count / totalInRooms) * 100) : 0;
            const isHighest = count === highestCount && count > 0;
            const safeName = escapeHtml(name);

            return `
                <div class="vnpt-room-stat-row ${isMini ? 'mini' : ''} ${isHighest ? 'is-lead' : ''}">
                    <div class="room-name" title="${safeName}">
                        ${isHighest ? '<span class="lead-icon">👑</span>' : ''}
                        ${safeName}
                    </div>
                    <div class="room-bar-wrapper">
                        <div class="room-bar ${isHighest ? 'highest' : ''}" style="width: ${Math.max(percent, 4)}%">
                            ${isMini && percent > 35 ? `<span class="room-count-inside">${count}</span>` : ''}
                        </div>
                    </div>
                    ${!isMini || percent <= 35 ? `<div class="room-count">${count}</div>` : ''}
                </div>
            `;
        }).join('');
    }

    function closeDashboard() {
        hideMini();
        const modal = document.getElementById('vnpt-dashboard-modal');
        if (modal) modal.remove();
    }

    function injectDashboardStyles() {
        if (document.getElementById('vnpt-dashboard-css')) return;
        const style = document.createElement('style');
        style.id = 'vnpt-dashboard-css';
        style.textContent = `
            :root {
                --mini-bg: rgba(255, 255, 255, 0.85);
                --mini-border: rgba(255, 255, 255, 0.3);
                --mini-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.2);
            }

            .vnpt-glass-overlay {
                position: fixed;
                top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(15, 23, 42, 0.6);
                backdrop-filter: blur(8px);
                z-index: 100000;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                animation: vnpt-fade-in 0.3s forwards;
            }
            .vnpt-dashboard-content {
                background: white; border-radius: 20px; width: 600px; max-width: 90%; padding: 24px; box-shadow: 0 20px 50px rgba(0,0,0,0.2);
            }
            .vnpt-dashboard-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
            .vnpt-dashboard-header h3 { margin: 0; font-size: 20px; color: var(--vnpt-primary); font-weight: 800; }
            #vnpt-dashboard-close { background: none; border: none; font-size: 28px; cursor: pointer; color: #94a3b8; transition: color 0.2s; }
            #vnpt-dashboard-close:hover { color: #ef4444; }

            .vnpt-dashboard-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 24px; margin-bottom: 24px; }
            .vnpt-chart-card { background: #f8fafc; border-radius: 16px; padding: 20px; min-height: 200px; }
            .vnpt-chart-card h4 { margin: 0 0 15px 0; font-size: 14px; font-weight: 700; color: #475569; }

            .vnpt-room-stats-list { width: 100%; max-height: 250px; overflow-y: auto; padding-right: 8px; }
            .vnpt-room-stats-list::-webkit-scrollbar { width: 4px; }
            .vnpt-room-stats-list::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }

            .vnpt-room-stat-row { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; transition: transform 0.2s; }
            .vnpt-room-stat-row:hover { transform: translateX(4px); }
            .vnpt-room-stat-row .room-name { width: 60px; font-weight: 700; font-size: 12px; color: #1e293b; display: flex; align-items: center; gap: 4px; }
            .vnpt-room-stat-row .room-bar-wrapper { flex: 1; height: 12px; background: #e2e8f0; border-radius: 6px; overflow: hidden; }
            .vnpt-room-stat-row .room-bar { height: 100%; background: linear-gradient(90deg, #6366f1, #4f46e5); border-radius: 6px; transition: width 0.6s cubic-bezier(0.34, 1.56, 0.64, 1); }
            .vnpt-room-stat-row .room-bar.highest { background: linear-gradient(90deg, #f59e0b, #d97706); }
            .vnpt-room-stat-row .room-count { width: 30px; font-weight: 800; text-align: right; color: #475569; font-size: 12px; }

            .vnpt-stats-column { display: flex; flex-direction: column; gap: 12px; }
            .vnpt-stat-card { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; display: flex; align-items: center; gap: 16px; transition: box-shadow 0.2s; }
            .vnpt-stat-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
            .stat-icon { width: 44px; height: 44px; background: #f1f5f9; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 22px; }
            .stat-info { display: flex; flex-direction: column; }
            .stat-value { font-size: 22px; font-weight: 800; color: #0f172a; }
            .stat-label { font-size: 12px; color: #64748b; font-weight: 500; }

            /* Mini Card Styles (Glassmorphism) */
            .vnpt-mini-card {
                position: fixed;
                background: var(--mini-bg);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                border: 1px solid var(--mini-border);
                border-radius: 16px;
                box-shadow: var(--mini-shadow);
                padding: 16px;
                z-index: 100001;
                pointer-events: none;
                animation: vnpt-pop-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
            }
            .mini-header {
                display: flex; justify-content: space-between; align-items: center;
                margin-bottom: 15px; font-size: 12px; font-weight: 800; color: #1e293b;
            }
            .mini-tag {
                background: #ef4444; color: white; padding: 2px 6px; border-radius: 4px; font-size: 9px;
                text-transform: uppercase; animation: vnpt-blink 1.5s infinite;
            }
            .vnpt-room-stat-row.mini { margin-bottom: 8px; }
            .vnpt-room-stat-row.mini .room-name { width: 45px; font-size: 10px; }
            .vnpt-room-stat-row.mini .room-bar-wrapper { height: 16px; background: rgba(0,0,0,0.05); }
            .vnpt-room-stat-row.mini .room-bar { display: flex; align-items: center; justify-content: flex-end; padding-right: 6px; }
            .room-count-inside { color: white; font-weight: 900; font-size: 10px; text-shadow: 0 1px 2px rgba(0,0,0,0.2); }
            .lead-icon { font-size: 12px; position: absolute; left: -14px; }
            .empty-stats { color: #94a3b8; font-size: 11px; text-align: center; padding: 20px 0; font-style: italic; }

            @keyframes vnpt-pop-in { from { opacity: 0; transform: scale(0.9) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
            @keyframes vnpt-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
            @keyframes vnpt-fade-in { from { opacity: 0; } to { opacity: 1; } }

            .vnpt-dark-mode .vnpt-dashboard-content { background: #0f172a; border: 1px solid #1e293b; }
            .vnpt-dark-mode .vnpt-chart-card { background: #1e293b; }
            .vnpt-dark-mode .vnpt-stat-card { background: #1e293b; border-color: #334155; }
            .vnpt-dark-mode .stat-value { color: #f8fafc; }
            .vnpt-dark-mode .stat-icon { background: #0f172a; }
            .vnpt-dark-mode .room-name { color: #e2e8f0; }
            .vnpt-dark-mode .vnpt-mini-card { 
                --mini-bg: rgba(15, 23, 42, 0.85); 
                --mini-border: rgba(255, 255, 255, 0.1); 
                color: #f8fafc; 
            }
            .vnpt-dark-mode .mini-header { color: #f8fafc; }
            .vnpt-dark-mode .vnpt-room-stat-row.mini .room-bar-wrapper { background: rgba(255,255,255,0.05); }
        `;
        document.head.appendChild(style);
    }

    return {
        show: showDashboard,
        showMini,
        hideMini
    };
})();

window.VNPTDashboard = VNPTDashboard;
