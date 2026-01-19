const state = {
    history: [],
    maxTime: 0,
    mode: 'offset' // 'offset' | 'cursor'
};

const elements = {
    buttons: document.querySelectorAll('.btn[data-page]'),
    customInput: document.getElementById('customPage'),
    goBtn: document.getElementById('goBtn'),
    currentPage: document.getElementById('currentPageDisplay'),
    queryTime: document.getElementById('queryTimeDisplay'),
    lookupTime: document.getElementById('lookupTimeDisplay'),
    lookupTimeCard: document.getElementById('lookupTimeCard'),
    strategyDisplay: document.getElementById('strategyDisplay'),
    barChart: document.getElementById('barChart'),
    container: document.querySelector('.container'),
    modeBtns: document.querySelectorAll('.mode-btn')
};

// Format time: "125ms" or "1.25s"
function formatTime(ms) {
    if (ms >= 1000) {
        return (ms / 1000).toFixed(2) + 's';
    }
    return Math.round(ms) + 'ms';
}

async function fetchPage(page) {
    // Visual feedback
    document.body.style.cursor = 'wait';
    elements.container.style.opacity = '0.7';

    try {
        let totalTime = 0;
        let lookupTime = 0;
        let fetchTime = 0;

        if (state.mode === 'cursor') {
            // Step 1: Lookup Cursor
            const lookupStart = performance.now();
            const lookupRes = await fetch(`/api/cursor/lookup?page=${page}&size=50`);
            const lookupData = await lookupRes.json();
            lookupTime = performance.now() - lookupStart;

            if (lookupData.error) throw new Error(lookupData.error);
            const cursor = lookupData.cursor;

            // Step 2: Fetch Data
            const fetchStart = performance.now();
            const fetchRes = await fetch(`/api/cursor/products?cursor=${cursor}&size=50`);
            const fetchData = await fetchRes.json();
            // Use server reported time if available, else client side
            fetchTime = fetchData.queryTime !== undefined ? fetchData.queryTime : (performance.now() - fetchStart);
            
            totalTime = fetchTime; // We emphasize the fetch time advantage
        } else {
            // Offset Mode
            const start = performance.now();
            const res = await fetch(`/api/offset/products?page=${page}&size=50`);
            const data = await res.json();
            fetchTime = data.queryTime !== undefined ? data.queryTime : (performance.now() - start);
            totalTime = fetchTime;
            lookupTime = 0;
        }

        updateUI(page, 50, fetchTime, lookupTime);
        addToHistory(page, fetchTime, state.mode);
    } catch (err) {
        console.error('Failed to fetch page', err);
        alert('Failed to fetch page data');
    } finally {
        document.body.style.cursor = 'default';
        elements.container.style.opacity = '1';
    }
}

function updateUI(page, limit, fetchTime, lookupTime) {
    // Update metrics
    elements.currentPage.textContent = page;
    elements.queryTime.textContent = formatTime(fetchTime);
    
    if (state.mode === 'cursor') {
        elements.strategyDisplay.textContent = 'CURSOR (SEEK)';
        elements.lookupTimeCard.style.display = 'block';
        elements.lookupTime.textContent = formatTime(lookupTime);
    } else {
        elements.strategyDisplay.textContent = 'OFFSET (SKIP)';
        elements.lookupTimeCard.style.display = 'none';
    }
    
    // Update active button state
    document.querySelectorAll('.btn[data-page]').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.querySelector(`.btn[data-page="${page}"]`);
    if (activeBtn) activeBtn.classList.add('active');
}

function addToHistory(page, time, mode) {
    // Add to history
    state.history.push({ page, time, mode });
    
    // Update max time for scaling
    state.maxTime = Math.max(state.maxTime, time);
    
    // Keep only last 20 entries
    if (state.history.length > 20) {
        state.history.shift();
    }
    
    renderChart();
}

function renderChart() {
    elements.barChart.innerHTML = '';
    
    const maxVal = Math.max(...state.history.map(x => x.time), 10);

    state.history.forEach((item, index) => {
        const heightPct = (item.time / maxVal) * 100;
        
        const col = document.createElement('div');
        col.className = 'bar-column';
        
        const bar = document.createElement('div');
        bar.className = 'bar';
        if (index === state.history.length - 1) bar.classList.add('current');
        
        bar.style.height = `${Math.max(1, heightPct)}%`;
        
        // Color coding
        if (item.mode === 'cursor') {
            bar.style.backgroundColor = '#22c55e'; // Green for cursor
        } else {
            if (item.time > 500) bar.style.backgroundColor = '#ef4444'; // Red
            else if (item.time > 100) bar.style.backgroundColor = '#f59e0b'; // Orange
            else bar.style.backgroundColor = '#3b82f6'; // Blue
        }
        
        const label = document.createElement('div');
        label.className = 'bar-label';
        label.textContent = `P${item.page}`;
        
        const timeLabel = document.createElement('div');
        timeLabel.className = 'bar-label';
        timeLabel.style.marginBottom = '2px';
        timeLabel.textContent = formatTime(item.time);
        
        col.appendChild(timeLabel);
        col.appendChild(bar);
        col.appendChild(label);
        
        elements.barChart.appendChild(col);
    });
}

// Mode Switching
elements.modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        elements.modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.mode = btn.dataset.mode;
        
        // Update UI immediately (optional, or just wait for next fetch)
        if (state.mode === 'cursor') {
            elements.strategyDisplay.textContent = 'CURSOR (SEEK)';
        } else {
            elements.strategyDisplay.textContent = 'OFFSET (SKIP)';
            elements.lookupTimeCard.style.display = 'none';
        }
    });
});

// Event Listeners
elements.buttons.forEach(btn => {
    btn.addEventListener('click', () => {
        const page = parseInt(btn.dataset.page);
        fetchPage(page);
    });
});

elements.goBtn.addEventListener('click', () => {
    const page = parseInt(elements.customInput.value);
    if (page && page > 0) {
        fetchPage(page);
    }
});

elements.customInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const page = parseInt(elements.customInput.value);
        if (page && page > 0) {
            fetchPage(page);
        }
    }
});

// Initial load
fetchPage(1);
