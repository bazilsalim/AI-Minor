document.addEventListener('DOMContentLoaded', () => {
    // --- State & Constants ---
    let currentView = 'landing-page';
    let isDarkMode = false;
    let energyChart = null;

    // --- DOM Elements ---
    const views = {
        landing: document.getElementById('landing-page'),
        sim: document.getElementById('simulation-page')
    };

    const buttons = {
        start: document.getElementById('start-btn'),
        back: document.getElementById('back-to-landing'),
        run: document.getElementById('run-btn'),
        reset: document.getElementById('reset-btn'),
        theme: document.getElementById('theme-toggle')
    };

    const inputs = {
        startTemp: document.getElementById('current-temp'),
        targetTemp: document.getElementById('target-temp'),
        energyCost: document.getElementById('energy-cost'),
        useHeuristic: document.getElementById('use-heuristic')
    };

    const display = {
        costVal: document.getElementById('cost-value'),
        nodesCount: document.getElementById('nodes-count'),
        pathCost: document.getElementById('path-cost'),
        visContainer: document.getElementById('nodes-vis'),
        algoDesc: document.getElementById('algo-desc'),
        comparisonTable: document.querySelector('#comparison-table tbody')
    };

    // --- Navigation ---
    const navigate = (view) => {
        Object.values(views).forEach(v => v.classList.add('hidden'));
        views[view].classList.remove('hidden');
        currentView = view;
    };

    buttons.start.addEventListener('click', () => navigate('sim'));
    buttons.back.addEventListener('click', () => navigate('landing'));

    // --- UI Interactions ---
    inputs.energyCost.addEventListener('input', (e) => {
        display.costVal.textContent = e.target.value;
    });

    buttons.theme.addEventListener('click', () => {
        isDarkMode = !isDarkMode;
        document.body.className = isDarkMode ? 'dark-theme' : 'light-theme';
        buttons.theme.innerHTML = isDarkMode ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        if (energyChart) updateChartTheme();
    });

    // --- Search Logic ---
    const getHeuristic = (current, target) => Math.abs(target - current);

    async function runSimulation() {
        const start = parseInt(inputs.startTemp.value);
        const target = parseInt(inputs.targetTemp.value);
        const costPerDegree = parseFloat(inputs.energyCost.value);
        const useH = inputs.useHeuristic.checked;

        display.visContainer.innerHTML = ''; // Clear visualization
        display.nodesCount.textContent = '0';
        display.pathCost.textContent = '0';

        const startTime = performance.now();

        // Execute A* Search
        const result = await solveAStar(start, target, costPerDegree, useH);

        const endTime = performance.now();
        const duration = (endTime - startTime).toFixed(2);

        if (result) {
            renderPath(result.path);
            display.nodesCount.textContent = result.nodesExplored;
            display.pathCost.textContent = result.totalCost.toFixed(2);
            addToComparison("A*", result.nodesExplored, result.totalCost, duration);
            updateEnergyChart(result.path, costPerDegree);
        }
    }

    // --- A* Algorithm Implementation ---

    async function solveAStar(start, target, cost, useH) {
        let pq = [{
            temp: start,
            path: [start],
            g: 0,
            h: useH ? getHeuristic(start, target) : 0,
            f: useH ? getHeuristic(start, target) : 0
        }];
        let visited = new Set([start]);
        let nodesExplored = 0;

        while (pq.length > 0) {
            pq.sort((a, b) => a.f - b.f);
            let current = pq.shift();
            nodesExplored++;

            await createNodeElement(current.temp, 'explored', nodesExplored);

            if (current.temp === target) {
                return { path: current.path, totalCost: current.g, nodesExplored };
            }

            for (let move of [-1, 1]) {
                let nextTemp = current.temp + move;
                if (!visited.has(nextTemp) && nextTemp >= 0 && nextTemp <= 50) {
                    visited.add(nextTemp);
                    let g = current.g + cost;
                    let h = useH ? getHeuristic(nextTemp, target) : 0;
                    pq.push({
                        temp: nextTemp,
                        path: [...current.path, nextTemp],
                        g: g,
                        h: h,
                        f: g + h
                    });
                }
            }
        }
    }

    // --- Visualization Helpers ---

    function createNodeElement(temp, status, index) {
        return new Promise(resolve => {
            const node = document.createElement('div');
            node.className = `node ${status}`;
            node.id = `node-${temp}-${index}`;
            node.innerHTML = `<span>${temp}°</span><small>#${index}</small>`;

            display.visContainer.appendChild(node);

            // Artificial delay for animation effect
            setTimeout(() => {
                node.style.opacity = '1';
                resolve();
            }, 100);
        });
    }

    function renderPath(path) {
        // Highlight the path nodes
        const nodes = display.visContainer.querySelectorAll('.node');
        // This is tricky because multiple nodes might have same temp
        // We actually want to show the specific sequence.
        // Let's clear and re-render the path clearly
        display.visContainer.innerHTML += '<div style="width:100%; margin: 1rem 0; font-weight: bold;">Optimal Path Found:</div>';

        path.forEach((temp, i) => {
            const node = document.createElement('div');
            node.className = 'node path' + (i === path.length - 1 ? ' target' : '');
            node.innerHTML = `<span>${temp}°</span>`;
            display.visContainer.appendChild(node);
        });
    }

    function addToComparison(algoName, nodes, cost, time) {
        const row = document.createElement('tr');
        const isOptimal = 'Yes';

        row.innerHTML = `
            <td><strong>${algoName}</strong></td>
            <td>${nodes}</td>
            <td>${cost.toFixed(2)}</td>
            <td>${time}</td>
            <td><span class="badge" style="margin:0; background: ${isOptimal === 'Yes' ? '#dcfce7' : '#fef9c3'}; color: ${isOptimal === 'Yes' ? '#166534' : '#854d0e'}">${isOptimal}</span></td>
        `;
        display.comparisonTable.prepend(row);
    }

    // --- Charting ---
    function initChart() {
        const ctx = document.getElementById('energyLogChart').getContext('2d');
        energyChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Cumulative Energy Cost',
                    data: [],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    title: { display: true, text: 'Energy Consumption Trend' }
                },
                scales: {
                    y: { beginAtZero: true }
                }
            }
        });
    }

    function updateEnergyChart(path, costPerDegree) {
        const labels = path.map((_, i) => `Step ${i}`);
        const data = path.map((_, i) => i * costPerDegree);

        energyChart.data.labels = labels;
        energyChart.data.datasets[0].data = data;
        energyChart.update();
    }

    function updateChartTheme() {
        const color = isDarkMode ? '#f1f5f9' : '#1e293b';
        energyChart.options.plugins.title.color = color;
        energyChart.options.scales.x.ticks.color = color;
        energyChart.options.scales.y.ticks.color = color;
        energyChart.update();
    }

    // --- Event Listeners ---
    buttons.run.addEventListener('click', runSimulation);
    buttons.reset.addEventListener('click', () => {
        display.visContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-wind"></i>
                <p>Configure settings and run optimization to visualize the search path.</p>
            </div>`;
        display.nodesCount.textContent = '0';
        display.pathCost.textContent = '0';
        if (energyChart) {
            energyChart.data.labels = [];
            energyChart.data.datasets[0].data = [];
            energyChart.update();
        }
    });

    // Initialize
    initChart();
});
