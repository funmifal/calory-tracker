/* ===== CaloriQ — Smart Calorie Tracker ===== */
/* Uses localStorage for data persistence. No backend required. */

(function () {
    'use strict';

    // ── Constants ──
    const STORAGE_KEYS = {
        entries: 'caloriq_entries',
        goal: 'caloriq_goal',
        userName: 'caloriq_name',
    };

    const DEFAULT_GOAL = 2000;
    const MEAL_ICONS = {
        breakfast: '🌅',
        lunch: '☀️',
        dinner: '🌙',
        snacks: '🍿',
    };

    const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTH_NAMES = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];

    // ── State ──
    let currentDate = new Date();
    let calorieGoal = DEFAULT_GOAL;
    let allEntries = [];

    // ── DOM Refs ──
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dom = {
        dateLabel: $('#date-label'),
        dateFull: $('#date-full'),
        ringProgress: $('#ring-progress'),
        ringConsumed: $('#ring-consumed'),
        ringGoal: $('#ring-goal'),
        remainingValue: $('#remaining-value'),
        entriesCount: $('#entries-count'),
        foodLog: $('#food-log'),
        emptyState: $('#empty-state'),
        logCountBadge: $('#log-count-badge'),
        weeklyChart: $('#weekly-chart'),

        // Meal breakdown
        calBreakfast: $('#cal-breakfast'),
        calLunch: $('#cal-lunch'),
        calDinner: $('#cal-dinner'),
        calSnacks: $('#cal-snacks'),
        barBreakfast: $('#bar-breakfast'),
        barLunch: $('#bar-lunch'),
        barDinner: $('#bar-dinner'),
        barSnacks: $('#bar-snacks'),

        // Modals
        modalAdd: $('#modal-add'),
        modalSettings: $('#modal-settings'),
        formAdd: $('#form-add'),
        formSettings: $('#form-settings'),
        inputFoodName: $('#input-food-name'),
        inputCalories: $('#input-calories'),
        inputServing: $('#input-serving'),
        inputGoal: $('#input-goal'),
        inputName: $('#input-name'),

        // Buttons
        fabAdd: $('#fab-add'),
        btnSettings: $('#btn-settings'),
        btnClearDay: $('#btn-clear-day'),
        btnPrevDay: $('#btn-prev-day'),
        btnNextDay: $('#btn-next-day'),
        modalAddClose: $('#modal-add-close'),
        modalSettingsClose: $('#modal-settings-close'),

        toastContainer: $('#toast-container'),
    };

    // ── Inject SVG gradient for ring ──
    function injectSVGDefs() {
        const svg = document.querySelector('.calorie-ring');
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        defs.innerHTML = `
            <linearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#6ee7b7"/>
                <stop offset="50%" stop-color="#22d3ee"/>
                <stop offset="100%" stop-color="#3b82f6"/>
            </linearGradient>
        `;
        svg.insertBefore(defs, svg.firstChild);
        dom.ringProgress.setAttribute('stroke', 'url(#ringGradient)');
    }

    // ── Utility Functions ──
    function dateKey(date) {
        const d = new Date(date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function todayKey() {
        return dateKey(new Date());
    }

    function isToday(date) {
        return dateKey(date) === todayKey();
    }

    function formatDate(date) {
        const d = new Date(date);
        return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    }

    function formatTime(timestamp) {
        const d = new Date(timestamp);
        let h = d.getHours();
        const m = String(d.getMinutes()).padStart(2, '0');
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return `${h}:${m} ${ampm}`;
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    // ── Storage ──
    function loadEntries() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.entries);
            allEntries = raw ? JSON.parse(raw) : [];
        } catch {
            allEntries = [];
        }
    }

    function saveEntries() {
        localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(allEntries));
    }

    function loadGoal() {
        const saved = localStorage.getItem(STORAGE_KEYS.goal);
        calorieGoal = saved ? parseInt(saved, 10) : DEFAULT_GOAL;
    }

    function saveGoal() {
        localStorage.setItem(STORAGE_KEYS.goal, String(calorieGoal));
    }

    function loadUserName() {
        return localStorage.getItem(STORAGE_KEYS.userName) || '';
    }

    function saveUserName(name) {
        localStorage.setItem(STORAGE_KEYS.userName, name);
    }

    // ── Entries for a specific day ──
    function getEntriesForDate(date) {
        const key = dateKey(date);
        return allEntries.filter((e) => dateKey(new Date(e.timestamp)) === key);
    }

    function getTotalCalories(entries) {
        return entries.reduce((sum, e) => sum + e.calories, 0);
    }

    function getMealCalories(entries, meal) {
        return entries.filter((e) => e.meal === meal).reduce((sum, e) => sum + e.calories, 0);
    }

    // ── Date Navigation ──
    function updateDateDisplay() {
        const key = dateKey(currentDate);
        const today = todayKey();
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = dateKey(yesterday);
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowKey = dateKey(tomorrow);

        if (key === today) {
            dom.dateLabel.textContent = 'Today';
        } else if (key === yesterdayKey) {
            dom.dateLabel.textContent = 'Yesterday';
        } else if (key === tomorrowKey) {
            dom.dateLabel.textContent = 'Tomorrow';
        } else {
            const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            dom.dateLabel.textContent = dayName[currentDate.getDay()];
        }

        dom.dateFull.textContent = formatDate(currentDate);
    }

    function navigateDay(offset) {
        currentDate.setDate(currentDate.getDate() + offset);
        updateDateDisplay();
        renderAll();
    }

    // ── Render Summary Ring ──
    function renderSummary() {
        const entries = getEntriesForDate(currentDate);
        const total = getTotalCalories(entries);
        const circumference = 2 * Math.PI * 85; // ~534
        const progress = Math.min(total / calorieGoal, 1);
        const offset = circumference - (progress * circumference);

        dom.ringProgress.style.strokeDasharray = circumference;
        dom.ringProgress.style.strokeDashoffset = offset;

        // Animate consumed number
        animateNumber(dom.ringConsumed, total);
        dom.ringGoal.textContent = calorieGoal;

        const remaining = Math.max(0, calorieGoal - total);
        dom.remainingValue.textContent = remaining;
        dom.entriesCount.textContent = entries.length;
        dom.logCountBadge.textContent = entries.length;

        // Over limit styling
        const isOver = total > calorieGoal;
        dom.ringProgress.classList.toggle('over-limit', isOver);
        dom.ringConsumed.classList.toggle('over-limit', isOver);
    }

    function animateNumber(el, target) {
        const current = parseInt(el.textContent) || 0;
        if (current === target) return;

        const diff = target - current;
        const duration = 500;
        const startTime = performance.now();

        function step(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // easeOutCubic
            const ease = 1 - Math.pow(1 - progress, 3);
            el.textContent = Math.round(current + diff * ease);
            if (progress < 1) requestAnimationFrame(step);
        }

        requestAnimationFrame(step);
    }

    // ── Render Meal Breakdown ──
    function renderMealBreakdown() {
        const entries = getEntriesForDate(currentDate);
        const meals = ['breakfast', 'lunch', 'dinner', 'snacks'];
        const total = getTotalCalories(entries) || 1;

        meals.forEach((meal) => {
            const cal = getMealCalories(entries, meal);
            const calEl = dom[`cal${capitalize(meal)}`];
            const barEl = dom[`bar${capitalize(meal)}`];

            calEl.textContent = `${cal} kcal`;
            const pct = Math.min((cal / calorieGoal) * 100, 100);
            barEl.style.width = `${pct}%`;
        });
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    // ── Render Food Log ──
    function renderFoodLog() {
        const entries = getEntriesForDate(currentDate);

        // Remove existing entries (not empty state)
        dom.foodLog.querySelectorAll('.food-entry').forEach((el) => el.remove());

        if (entries.length === 0) {
            dom.emptyState.style.display = 'flex';
            return;
        }

        dom.emptyState.style.display = 'none';

        // Sort by timestamp descending (newest first)
        const sorted = [...entries].sort((a, b) => b.timestamp - a.timestamp);

        sorted.forEach((entry, i) => {
            const el = createEntryElement(entry);
            el.style.animationDelay = `${i * 0.05}s`;
            dom.foodLog.appendChild(el);
        });
    }

    function createEntryElement(entry) {
        const div = document.createElement('div');
        div.className = 'food-entry';
        div.dataset.id = entry.id;

        const servingText = entry.serving ? `<span class="entry-serving">${entry.serving}</span>` : '';
        const timeText = `<span class="entry-time">${formatTime(entry.timestamp)}</span>`;
        const metaDot = entry.serving ? '<span class="entry-serving">·</span>' : '';

        div.innerHTML = `
            <div class="entry-meal-icon">${MEAL_ICONS[entry.meal] || '🍽️'}</div>
            <div class="entry-details">
                <div class="entry-name" title="${entry.name}">${entry.name}</div>
                <div class="entry-meta">
                    ${servingText}${metaDot}${timeText}
                </div>
            </div>
            <span class="entry-calories">${entry.calories}<span class="entry-cal-unit">kcal</span></span>
            <button class="btn-delete-entry" aria-label="Delete entry" data-entry-id="${entry.id}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6l-2 14H7L5 6"></path>
                    <path d="M10 11v6M14 11v6"></path>
                </svg>
            </button>
        `;

        div.querySelector('.btn-delete-entry').addEventListener('click', () => {
            deleteEntry(entry.id, div);
        });

        return div;
    }

    // ── Entry CRUD ──
    function addEntry(name, calories, meal, serving) {
        const entry = {
            id: generateId(),
            name: name.trim(),
            calories: parseInt(calories, 10),
            meal,
            serving: serving ? serving.trim() : '',
            timestamp: isToday(currentDate) ? Date.now() : new Date(currentDate).setHours(12, 0, 0, 0),
        };

        allEntries.push(entry);
        saveEntries();
        renderAll();
        showToast(`Added ${entry.name} — ${entry.calories} kcal`, 'success');
    }

    function deleteEntry(id, el) {
        el.classList.add('removing');
        setTimeout(() => {
            allEntries = allEntries.filter((e) => e.id !== id);
            saveEntries();
            renderAll();
        }, 300);
        showToast('Entry removed', 'info');
    }

    function clearDayEntries() {
        const key = dateKey(currentDate);
        const dayEntries = allEntries.filter((e) => dateKey(new Date(e.timestamp)) === key);

        if (dayEntries.length === 0) {
            showToast('No entries to clear', 'info');
            return;
        }

        showConfirm(
            'Clear All Entries?',
            `This will remove all ${dayEntries.length} entries for ${isToday(currentDate) ? 'today' : formatDate(currentDate)}. This action cannot be undone.`,
            () => {
                allEntries = allEntries.filter((e) => dateKey(new Date(e.timestamp)) !== key);
                saveEntries();
                renderAll();
                showToast('All entries cleared', 'success');
            }
        );
    }

    // ── Weekly Chart ──
    function renderWeeklyChart() {
        dom.weeklyChart.innerHTML = '';

        const today = new Date();
        const todayDayKey = dateKey(today);

        // Get past 7 days
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            days.push(d);
        }

        const maxCal = Math.max(
            calorieGoal,
            ...days.map((d) => getTotalCalories(getEntriesForDate(d)))
        );

        days.forEach((d) => {
            const entries = getEntriesForDate(d);
            const total = getTotalCalories(entries);
            const dayKeyStr = dateKey(d);
            const isT = dayKeyStr === todayDayKey;
            const isOver = total > calorieGoal;
            const heightPct = maxCal > 0 ? (total / maxCal) * 100 : 0;

            const col = document.createElement('div');
            col.className = 'week-day-col';

            col.innerHTML = `
                <span class="week-cal-label">${total > 0 ? total : ''}</span>
                <div class="week-bar-wrapper">
                    <div class="week-bar ${isOver ? 'over' : ''} ${isT ? 'today' : ''}" style="height: 0%"></div>
                </div>
                <span class="week-day-label ${isT ? 'is-today' : ''}">${DAY_LABELS[d.getDay()]}</span>
            `;

            dom.weeklyChart.appendChild(col);

            // Animate bar height
            requestAnimationFrame(() => {
                setTimeout(() => {
                    col.querySelector('.week-bar').style.height = `${heightPct}%`;
                }, 100);
            });
        });
    }

    // ── Render All ──
    function renderAll() {
        renderSummary();
        renderMealBreakdown();
        renderFoodLog();
        renderWeeklyChart();
    }

    // ── Modals ──
    function openModal(modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';

        // Focus first input
        setTimeout(() => {
            const firstInput = modal.querySelector('input');
            if (firstInput) firstInput.focus();
        }, 300);
    }

    function closeModal(modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }

    // ── Toast Notifications ──
    function showToast(message, type = 'info') {
        const icons = {
            success: '✓',
            error: '✕',
            info: 'ℹ',
        };

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `<span class="toast-icon">${icons[type]}</span><span>${message}</span>`;

        dom.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 250);
        }, 2500);
    }

    // ── Confirm Dialog ──
    function showConfirm(title, message, onConfirm) {
        const overlay = document.createElement('div');
        overlay.className = 'confirm-overlay';
        overlay.innerHTML = `
            <div class="confirm-dialog">
                <div class="confirm-title">${title}</div>
                <div class="confirm-message">${message}</div>
                <div class="confirm-actions">
                    <button class="btn-confirm-cancel">Cancel</button>
                    <button class="btn-confirm-ok">Confirm</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        overlay.querySelector('.btn-confirm-cancel').addEventListener('click', () => {
            overlay.remove();
        });

        overlay.querySelector('.btn-confirm-ok').addEventListener('click', () => {
            overlay.remove();
            onConfirm();
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });
    }

    // ── Event Listeners ──
    function bindEvents() {
        // FAB → open add modal
        dom.fabAdd.addEventListener('click', () => {
            dom.formAdd.reset();
            // Reset to breakfast
            document.getElementById('meal-breakfast').checked = true;
            openModal(dom.modalAdd);
        });

        // Close modals
        dom.modalAddClose.addEventListener('click', () => closeModal(dom.modalAdd));
        dom.modalSettingsClose.addEventListener('click', () => closeModal(dom.modalSettings));

        // Click overlay to close
        dom.modalAdd.addEventListener('click', (e) => {
            if (e.target === dom.modalAdd) closeModal(dom.modalAdd);
        });
        dom.modalSettings.addEventListener('click', (e) => {
            if (e.target === dom.modalSettings) closeModal(dom.modalSettings);
        });

        // Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (dom.modalAdd.classList.contains('active')) closeModal(dom.modalAdd);
                if (dom.modalSettings.classList.contains('active')) closeModal(dom.modalSettings);
            }
        });

        // Submit add form
        dom.formAdd.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = dom.inputFoodName.value;
            const calories = dom.inputCalories.value;
            const serving = dom.inputServing.value;
            const meal = document.querySelector('input[name="meal-type"]:checked').value;

            if (!name || !calories) return;

            addEntry(name, calories, meal, serving);
            closeModal(dom.modalAdd);
            dom.formAdd.reset();
            document.getElementById('meal-breakfast').checked = true;
        });

        // Settings button
        dom.btnSettings.addEventListener('click', () => {
            dom.inputGoal.value = calorieGoal;
            dom.inputName.value = loadUserName();
            openModal(dom.modalSettings);
        });

        // Submit settings form
        dom.formSettings.addEventListener('submit', (e) => {
            e.preventDefault();
            const goal = parseInt(dom.inputGoal.value, 10);
            const name = dom.inputName.value.trim();

            if (goal && goal >= 500 && goal <= 10000) {
                calorieGoal = goal;
                saveGoal();
                saveUserName(name);
                closeModal(dom.modalSettings);
                renderAll();
                showToast(`Goal set to ${goal} kcal`, 'success');
            } else {
                showToast('Please enter a valid goal (500–10,000)', 'error');
            }
        });

        // Clear day
        dom.btnClearDay.addEventListener('click', clearDayEntries);

        // Date navigation
        dom.btnPrevDay.addEventListener('click', () => navigateDay(-1));
        dom.btnNextDay.addEventListener('click', () => navigateDay(1));

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Don't fire shortcuts when modal is open or input is focused
            if (document.activeElement.tagName === 'INPUT') return;
            if (dom.modalAdd.classList.contains('active')) return;
            if (dom.modalSettings.classList.contains('active')) return;

            if (e.key === 'ArrowLeft') navigateDay(-1);
            if (e.key === 'ArrowRight') navigateDay(1);
            if (e.key === 'n' || e.key === 'N') {
                dom.fabAdd.click();
            }
        });
    }

    // ── Initialize ──
    function init() {
        injectSVGDefs();
        loadEntries();
        loadGoal();
        updateDateDisplay();
        renderAll();
        bindEvents();

        // Greeting
        const name = loadUserName();
        if (name) {
            showToast(`Welcome back, ${name}! 🌟`, 'success');
        }
    }

    // Wait for DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
