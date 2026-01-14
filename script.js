document.addEventListener('DOMContentLoaded', () => {
    // --- Selectors ---

    // Core (Tracker)
    const macroForm = document.getElementById('macro-form');
    const entriesList = document.getElementById('entries-list');
    const totalKcalEl = document.getElementById('total-kcal');
    const totalProteinEl = document.getElementById('total-protein');
    const totalFatsEl = document.getElementById('total-fats');
    const latestWeightEl = document.getElementById('latest-weight');
    const clearBtn = document.getElementById('clear-data-btn');
    const toggleEntriesBtn = document.getElementById('toggle-entries-btn');
    const confirmationModal = document.getElementById('confirmation-modal');
    const confirmYesBtn = document.getElementById('confirm-yes');
    const confirmNoBtn = document.getElementById('confirm-no');
    const confirmMessageEl = document.getElementById('confirmation-message');
    let confirmCallback = null;

    // Header & Settings
    const settingsToggle = document.getElementById('settings-toggle');
    const themeToggle = document.getElementById('theme-toggle');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings');
    const settingsForm = document.getElementById('settings-form');
    const menuBtn = document.getElementById('menu-btn');

    // Sidebar
    const sidebar = document.getElementById('sidebar');
    const closeSidebarBtn = document.getElementById('close-sidebar');
    const sidebarOverlay = document.getElementById('sidebar-overlay');
    const navBtns = document.querySelectorAll('.nav-btn');
    const sections = {
        'tracker-section': document.getElementById('tracker-section'),
        'kfa-section': document.getElementById('kfa-section')
    };

    // KFA
    const kfaForm = document.getElementById('kfa-form');
    const genderInputs = document.getElementsByName('gender');
    const hipGroup = document.getElementById('hip-group');
    const kfaResult = document.getElementById('kfa-result');
    const kfaValueDisplay = document.getElementById('kfa-value-display');
    const kfaCategory = document.getElementById('kfa-category');

    // Stats & Targets Display
    const targetKcalEl = document.getElementById('target-kcal');
    const targetProteinEl = document.getElementById('target-protein');
    const targetFatsEl = document.getElementById('target-fats');

    // Rollover
    const rolloverBanner = document.getElementById('rollover-banner');
    const rolloverValueEl = document.getElementById('rollover-value');

    // Bars
    const progressKcal = document.getElementById('progress-kcal');
    const progressProtein = document.getElementById('progress-protein');
    const progressFats = document.getElementById('progress-fats');

    // Inputs inside Settings
    const inputTargetKcal = document.getElementById('target-kcal-input');
    const inputTargetProtein = document.getElementById('target-protein-input');
    const inputTargetFats = document.getElementById('target-fats-input');
    const inputEnableRollover = document.getElementById('enable-rollover');

    // Calculator Keypad
    const calcPopup = document.getElementById('calculator-popup');
    const calcDisplayLabel = document.getElementById('active-input-label');
    const closeCalcBtn = document.getElementById('close-calc');
    const calcButtons = document.querySelectorAll('.calc-btn');
    let activeInputId = null;

    // --- Helper: Safe Math Evaluation ---
    const evaluateExpression = (str) => {
        if (!str) return 0;
        // Normalize: replace comma with dot
        let cleanStr = str.toString().replace(/,/g, '.');
        // Validate: allow only numbers, +, -, *, /, ., (, ) and whitespace
        if (!/^[\d\+\-\*\/\.\(\)\s]+$/.test(cleanStr)) {
            return parseFloat(cleanStr) || 0; // Fallback to standard parse if invalid chars
        }
        try {
            return new Function('return ' + cleanStr)();
        } catch (e) {
            return 0;
        }
    };

    // --- State ---
    let entries = JSON.parse(localStorage.getItem('macroEntries')) || [];
    let settings = JSON.parse(localStorage.getItem('macroSettings')) || {
        targetKcal: 2500,
        targetProtein: 180,
        targetFats: 80,
        rolloverEnabled: false,
        theme: 'dark',
        inputMode: 'standard' // 'standard' or 'calculator'
    };
    let rolloverKcal = 0;

    // --- Actions ---

    const saveEntries = () => {
        localStorage.setItem('macroEntries', JSON.stringify(entries));
    };

    const saveSettings = () => {
        localStorage.setItem('macroSettings', JSON.stringify(settings));
        initializeTheme();
        updateInputMode();
        updateUI();
    };

    const calculateStats = () => {
        const today = new Date().toLocaleDateString();
        const todaysEntries = entries.filter(e => e.date === today);
        let currentKcal = 0;
        let currentProtein = 0;
        let currentFats = 0;
        let currentWeight = null;

        todaysEntries.forEach(entry => {
            currentKcal += entry.kcal;
            currentProtein += entry.protein;
            currentFats += entry.fats;
            if (entry.weight) currentWeight = entry.weight;
        });

        // Fallback weight
        if (!currentWeight && entries.length > 0) {
            for (let i = entries.length - 1; i >= 0; i--) {
                if (entries[i].weight) {
                    currentWeight = entries[i].weight;
                    break;
                }
            }
        }

        // Rollover
        rolloverKcal = 0;
        if (settings.rolloverEnabled) {
            const yesterdayDate = new Date();
            yesterdayDate.setDate(yesterdayDate.getDate() - 1);
            const yesterdayStr = yesterdayDate.toLocaleDateString();

            const yesterdaysEntries = entries.filter(e => e.date === yesterdayStr);
            if (yesterdaysEntries.length > 0) {
                let yKcal = 0;
                yesterdaysEntries.forEach(e => yKcal += e.kcal);
                rolloverKcal = settings.targetKcal - yKcal;
            }
        }

        return { currentKcal, currentProtein, currentFats, currentWeight };
    };

    // --- Calculator Logic ---
    const openCalculator = (inputId) => {
        if (settings.inputMode !== 'calculator') return;

        activeInputId = inputId;
        const input = document.getElementById(inputId);
        // Find label
        let labelText = 'Eingabe';
        const group = input.closest('.input-group');
        if (group) {
            const label = group.querySelector('label');
            if (label) labelText = label.textContent;
        }

        calcDisplayLabel.textContent = labelText;
        calcPopup.classList.remove('hidden');

        // Highlight active
        document.querySelectorAll('.input-group input').forEach(i => i.style.borderColor = '');
        input.style.borderColor = '#6366f1';
    };

    const closeCalculator = () => {
        calcPopup.classList.add('hidden');
        if (activeInputId) {
            document.getElementById(activeInputId).style.borderColor = '';
            activeInputId = null;
        }
    };

    const handleCalcInput = (key) => {
        if (!activeInputId) return;
        const input = document.getElementById(activeInputId);

        if (key === 'AC') {
            input.value = '';
        } else if (key === 'DEL') {
            input.value = input.value.slice(0, -1);
        } else if (key === 'ENTER') {
            closeCalculator();
        } else {
            // Append
            input.value += key;
        }
    };

    const updateInputMode = () => {
        const inputs = [
            document.getElementById('kcal'),
            document.getElementById('protein'),
            document.getElementById('fats'),
            document.getElementById('weight')
        ];

        inputs.forEach(input => {
            // Remove old listener if exists (simplest way is to clone or overwrite)
            // We'll just overwrite onclick property to avoid stacking listeners or usage named functions

            if (settings.inputMode === 'calculator') {
                input.type = 'text';
                input.inputMode = 'text';
                // CRITICAL: inputmode="none" hides system keyboard on mobile
                input.setAttribute('inputmode', 'none');
                input.setAttribute('readonly', 'readonly'); // Also helps on some devices, user can't type
                input.placeholder = input.id === 'weight' ? 'z.B. 80.5' : 'z.B. 100 + 50';

                // Add click/focus listener
                input.onclick = (e) => {
                    e.preventDefault();
                    openCalculator(input.id);
                };
                // Also handle focus just in case
                input.onfocus = (e) => {
                    e.preventDefault();
                    input.blur(); // Remove focus so caret doesn't show
                    openCalculator(input.id);
                };

            } else {
                input.type = 'number';
                input.removeAttribute('inputmode');
                input.removeAttribute('readonly');
                input.placeholder = input.id === 'weight' ? 'z.B. 80.5' : 'z.B. 500';

                input.onclick = null;
                input.onfocus = null;
            }
        });
    };

    // Bind Calculator Keys
    calcButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const key = btn.getAttribute('data-key');
            handleCalcInput(key);
        });
    });

    if (closeCalcBtn) {
        closeCalcBtn.addEventListener('click', (e) => {
            e.preventDefault();
            closeCalculator();
        });
    }


    const updateUI = () => {
        const stats = calculateStats();

        // Rollover
        if (settings.rolloverEnabled && rolloverKcal !== 0) {
            rolloverBanner.style.display = 'flex';
            rolloverValueEl.textContent = rolloverKcal > 0 ? `+${rolloverKcal}` : rolloverKcal;
            rolloverValueEl.style.color = rolloverKcal > 0 ? '#4ade80' : '#ef4444';
        } else {
            rolloverBanner.style.display = 'none';
        }

        // Targets
        const effectiveTargetKcal = settings.targetKcal + rolloverKcal;

        totalKcalEl.textContent = Math.round(stats.currentKcal);
        targetKcalEl.textContent = effectiveTargetKcal;

        totalProteinEl.textContent = Math.round(stats.currentProtein);
        targetProteinEl.textContent = settings.targetProtein;

        totalFatsEl.textContent = Math.round(stats.currentFats);
        targetFatsEl.textContent = settings.targetFats;

        latestWeightEl.textContent = stats.currentWeight ? `${stats.currentWeight} kg` : '-- kg';

        // Bars
        const updateBar = (bar, current, target) => {
            const pct = Math.min((current / target) * 100, 100);
            bar.style.width = `${pct}%`;
        };
        updateBar(progressKcal, stats.currentKcal, effectiveTargetKcal);
        updateBar(progressProtein, stats.currentProtein, settings.targetProtein);
        updateBar(progressFats, stats.currentFats, settings.targetFats);

        renderEntries();
    };

    const renderEntries = () => {
        entriesList.innerHTML = '';
        const today = new Date().toLocaleDateString();
        const todaysEntries = entries.filter(e => e.date === today).reverse();

        if (todaysEntries.length === 0) {
            entriesList.innerHTML = '<li class="empty-state">Noch keine Einträge heute.</li>';
            return;
        }

        todaysEntries.forEach(entry => {
            const li = document.createElement('li');
            li.classList.add('entry-item');

            li.innerHTML = `
                <div class="entry-info">
                    <div class="entry-time">${entry.timestamp}</div>
                    <div class="entry-macros">
                        <span><i class="fa-solid fa-fire" style="color:var(--accent-red)"></i> ${Math.round(entry.kcal)}</span>
                        <span><i class="fa-solid fa-drumstick-bite" style="color:var(--accent-yellow)"></i> ${Math.round(entry.protein)}</span>
                        <span><i class="fa-solid fa-droplet" style="color:var(--accent-orange)"></i> ${Math.round(entry.fats)}</span>
                         ${entry.weight ? `<span><i class="fa-solid fa-weight-scale" style="color:var(--accent-blue)"></i> ${entry.weight}</span>` : ''}
                    </div>
                </div>
                <button class="delete-btn" data-id="${entry.id}">
                    <i class="fa-solid fa-trash"></i>
                </button>
            `;
            entriesList.appendChild(li);
        });
    };

    // --- Navigation & Sidebar Logic ---

    const toggleSidebar = (show) => {
        if (show) {
            sidebar.classList.remove('hidden');
            setTimeout(() => sidebar.classList.add('active'), 10);
        } else {
            sidebar.classList.remove('active');
            setTimeout(() => sidebar.classList.add('hidden'), 300);
        }
    };

    if (menuBtn) {
        menuBtn.addEventListener('click', () => toggleSidebar(true));
    }
    closeSidebarBtn.addEventListener('click', () => toggleSidebar(false));
    sidebarOverlay.addEventListener('click', () => toggleSidebar(false));

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Update Active State
            navBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Show Section
            const targetId = btn.getAttribute('data-target');
            Object.values(sections).forEach(sec => sec.classList.add('hidden'));
            sections[targetId].classList.remove('hidden');

            toggleSidebar(false);
        });
    });

    // --- KFA Logic ---

    // Toggle Hip Input (Only for females)
    const toggleGenderInputs = () => {
        const isFemale = document.getElementById('gender-female').checked;
        if (isFemale) {
            hipGroup.style.display = 'flex';
        } else {
            hipGroup.style.display = 'none';
        }
    };

    Array.from(genderInputs).forEach(input => {
        input.addEventListener('change', toggleGenderInputs);
    });

    kfaForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const isMale = document.getElementById('gender-male').checked;
        const waist = parseFloat(document.getElementById('kfa-waist').value);
        const neck = parseFloat(document.getElementById('kfa-neck').value);
        const height = parseFloat(document.getElementById('kfa-height').value);
        const hip = isMale ? 0 : parseFloat(document.getElementById('kfa-hip').value);

        if (!waist || !neck || !height || (!isMale && !hip)) {
            alert("Bitte alle Felder ausfüllen.");
            return;
        }

        let kfa = 0;
        try {
            if (isMale) {
                kfa = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
            } else {
                kfa = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.22100 * Math.log10(height)) - 450;
            }
        } catch (err) {
            alert("Fehler bei der Berechnung.");
            return;
        }

        kfa = Math.round(kfa * 10) / 10;
        kfaValueDisplay.textContent = isNaN(kfa) ? "--" : kfa;
        kfaResult.classList.remove('hidden');

        let category = "";
        if (isMale) {
            if (kfa < 6) category = "Essential Fat";
            else if (kfa < 14) category = "Athletes";
            else if (kfa < 18) category = "Fitness";
            else if (kfa < 25) category = "Average";
            else category = "Obese";
        } else {
            if (kfa < 14) category = "Essential Fat";
            else if (kfa < 21) category = "Athletes";
            else if (kfa < 25) category = "Fitness";
            else if (kfa < 32) category = "Average";
            else category = "Obese";
        }
        kfaCategory.textContent = category;
    });

    // --- Modal Logic ---
    const openModal = () => {
        inputTargetKcal.value = settings.targetKcal;
        inputTargetProtein.value = settings.targetProtein;
        inputTargetFats.value = settings.targetFats;
        inputEnableRollover.checked = settings.rolloverEnabled;

        // Set Radio
        if (settings.inputMode === 'calculator') {
            document.getElementById('mode-calculator').checked = true;
        } else {
            document.getElementById('mode-standard').checked = true;
        }

        settingsModal.classList.remove('hidden');
        setTimeout(() => settingsModal.classList.add('active'), 10);
    };

    const closeModal = () => {
        settingsModal.classList.remove('active');
        setTimeout(() => settingsModal.classList.add('hidden'), 300);
    };

    // --- Theme Logic ---
    const initializeTheme = () => {
        document.body.setAttribute('data-theme', settings.theme);
        const icon = themeToggle.querySelector('i');
        if (settings.theme === 'light') {
            icon.classList.remove('fa-moon');
            icon.classList.add('fa-sun');
        } else {
            icon.classList.remove('fa-sun');
            icon.classList.add('fa-moon');
        }
    };

    const toggleTheme = () => {
        settings.theme = settings.theme === 'light' ? 'dark' : 'light';
        saveSettings();
    };

    // --- Event Listeners ---
    macroForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const kcalInput = document.getElementById('kcal');
        const proteinInput = document.getElementById('protein');
        const fatsInput = document.getElementById('fats');
        const weightInput = document.getElementById('weight');

        let kcal = 0, protein = 0, fats = 0, weight = 0;

        if (settings.inputMode === 'calculator') {
            // Calculator Mode: Evaluate all inputs safely
            kcal = evaluateExpression(kcalInput.value);
            protein = evaluateExpression(proteinInput.value);
            fats = evaluateExpression(fatsInput.value);
            weight = evaluateExpression(weightInput.value); // Even weight can use math if user wants
        } else {
            // Standard Mode: Use parseFloat to allow decimals and negatives
            // Previous code used parseInt which floors decimals and might behave oddly with negatives in some contexts.
            // parseFloat is safer for general number input.
            kcal = parseFloat(kcalInput.value) || 0;
            protein = parseFloat(proteinInput.value) || 0;
            fats = parseFloat(fatsInput.value) || 0;
            weight = parseFloat(weightInput.value) || 0;
        }

        // Validate: at least one entry must be non-zero (can be negative)
        if (kcal === 0 && protein === 0 && fats === 0 && weight === 0) {
            alert('Bitte gib mindestens einen Wert ein.');
            return;
        }

        const newEntry = {
            id: Date.now(),
            date: new Date().toLocaleDateString(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            kcal,
            protein,
            fats,
            weight: weight !== 0 ? weight : null
        };

        entries.push(newEntry);
        saveEntries();
        updateUI();
        activeInputId = null;
        macroForm.reset();
        closeCalculator();
    });

    settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        settings.targetKcal = parseInt(inputTargetKcal.value) || 2000;
        settings.targetProtein = parseInt(inputTargetProtein.value) || 150;
        settings.targetFats = parseInt(inputTargetFats.value) || 70;
        settings.rolloverEnabled = inputEnableRollover.checked;

        // Get Mode safely
        const modeInput = document.querySelector('input[name="input-mode"]:checked');
        if (modeInput) {
            settings.inputMode = modeInput.value;
        }

        saveSettings();
        closeModal();
    });

    settingsToggle.addEventListener('click', openModal);
    closeSettingsBtn.addEventListener('click', closeModal);
    themeToggle.addEventListener('click', toggleTheme);

    // --- Custom Confirmation Logic ---
    const showConfirm = (message, onConfirm) => {
        confirmMessageEl.textContent = message;
        confirmCallback = onConfirm;
        confirmationModal.classList.remove('hidden');
        setTimeout(() => confirmationModal.classList.add('active'), 10); // Fade in
    };

    const closeConfirm = () => {
        confirmationModal.classList.remove('active');
        setTimeout(() => {
            confirmationModal.classList.add('hidden');
            confirmCallback = null;
        }, 300);
    };

    confirmYesBtn.addEventListener('click', () => {
        if (confirmCallback) confirmCallback();
        closeConfirm();
    });

    confirmNoBtn.addEventListener('click', closeConfirm);

    clearBtn.addEventListener('click', () => {
        showConfirm('Wirklich alle Daten löschen?', () => {
            entries = [];
            saveEntries();
            updateUI();
        });
    });

    // Toggle Entries Logic
    if (toggleEntriesBtn) {
        toggleEntriesBtn.addEventListener('click', () => {
            entriesList.classList.toggle('collapsed');
            toggleEntriesBtn.classList.toggle('rotated');
        });
    }

    // Delete function
    // Ensure it is robust by logging if needed, but the Logic seems fine. 
    // The issue might be click targets. Currently using fa-icon inside button.
    // Let's ensure click hits button.
    // Event Delegation for Delete (Robustness)
    entriesList.addEventListener('click', (e) => {
        const btn = e.target.closest('.delete-btn');
        if (!btn) return;

        const id = parseInt(btn.getAttribute('data-id'));
        if (id) {
            // User requested immediate delete without confirmation
            entries = entries.filter(e => e.id !== id);
            saveEntries();
            updateUI();
        }
    });

    // Init
    initializeTheme();
    updateInputMode();
    updateUI();
});
