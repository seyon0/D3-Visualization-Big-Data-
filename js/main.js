/**
 * Customer Churn Analysis - Core Visualizations
 */

// ==========================================
// 1. Data Schema & Generation
// ==========================================

// Generate synthetic data
function generateData(count = 2000) {
    const data = [];
    const contracts = ["Month-to-month", "One year", "Two year"];
    const internets = ["DSL", "Fiber optic", "No Internet"];
    const churns = ["No", "Yes"];

    for (let i = 0; i < count; i++) {
        // Probabilistic generation to make it realistic
        const contract = Math.random() < 0.55 ? contracts[0] : (Math.random() < 0.5 ? contracts[1] : contracts[2]);

        let internet;
        if (contract === "Month-to-month") {
            internet = Math.random() < 0.6 ? internets[1] : (Math.random() < 0.7 ? internets[0] : internets[2]);
        } else {
            internet = Math.random() < 0.4 ? internets[0] : (Math.random() < 0.5 ? internets[1] : internets[2]);
        }

        // Tenure correlates with contract
        let tenure;
        if (contract === "Month-to-month") tenure = Math.floor(Math.random() * 24) + 1;
        else if (contract === "One year") tenure = Math.floor(Math.random() * 36) + 12;
        else tenure = Math.floor(Math.random() * 48) + 24;

        // Churn logic (higher for Fiber + Month-to-month)
        let churnProb = 0.1;
        if (contract === "Month-to-month") churnProb += 0.3;
        if (internet === "Fiber optic") churnProb += 0.1;
        if (tenure < 12) churnProb += 0.1;

        const churn = Math.random() < churnProb ? "Yes" : "No";

        // Monthly Charges logic
        let baseCharge = internet === "Fiber optic" ? 70 : (internet === "DSL" ? 45 : 20);
        const monthlyCharges = +(baseCharge + Math.random() * 30).toFixed(2);

        data.push({
            id: i,
            contract: contract,
            internet: internet,
            churn: churn,
            tenure: tenure,
            monthlyCharges: monthlyCharges
        });
    }
    return data;
}

const rawData = generateData(3000);
let activeBrushSelection = null; // null means all selected [min, max]

// ==========================================
// 2. Setup Dimensions & SVG
// ==========================================

// --- Sankey Setup ---
const sankeyContainer = document.getElementById('sankey-container');
const sWidth = sankeyContainer.clientWidth;
const sHeight = sankeyContainer.clientHeight;
const sMargin = { top: 20, right: 20, bottom: 20, left: 20 };

const svgSankey = d3.select("#sankey-container").append("svg")
    .attr("width", sWidth)
    .attr("height", sHeight)
    .attr("viewBox", [0, 0, sWidth, sHeight])
    .append("g");

// --- Histogram Setup ---
const filterContainer = document.getElementById('filter-container');
const fWidth = filterContainer.clientWidth;
const fHeight = filterContainer.clientHeight;
const fMargin = { top: 10, right: 30, bottom: 30, left: 40 };

const svgFilter = d3.select("#filter-container").append("svg")
    .attr("width", fWidth)
    .attr("height", fHeight)
    .attr("viewBox", [0, 0, fWidth, fHeight]);

// ==========================================
// 3. Logic & Rendering
// ==========================================

// -- Helpers --
const formatNumber = d3.format(",.0f");
const colorScale = d3.scaleOrdinal()
    .domain(["Month-to-month", "One year", "Two year",
        "DSL", "Fiber optic", "No Internet",
        "No", "Yes"])
    .range([
        "#6366f1", "#818cf8", "#a5b4fc", // Contracts (Indigos)
        "#8b5cf6", "#a78bfa", "#c4b5fd", // Internet (Violets)
        "#10b981", "#ef4444"             // Churn (Emerald, Red)
    ]);

// Main update function
function updateCharts() {
    // 1. Filter Data
    let filteredData = rawData;
    if (activeBrushSelection) {
        filteredData = rawData.filter(d => d.tenure >= activeBrushSelection[0] && d.tenure <= activeBrushSelection[1]);
    }

    // 2. Aggregate for Sankey
    const nodesMap = new Map();
    const linksMap = new Map();

    function getNode(name, type) {
        const id = `${name}-${type}`;
        if (!nodesMap.has(id)) {
            nodesMap.set(id, { name: name, type: type, id: id });
        }
        return nodesMap.get(id);
    }

    // Flow: Contract -> Internet -> Churn
    filteredData.forEach(d => {
        const src1 = getNode(d.contract, "Contract");
        const tgt1 = getNode(d.internet, "Internet");
        const linkKey1 = `${src1.id}|${tgt1.id}`;

        if (!linksMap.has(linkKey1)) linksMap.set(linkKey1, { source: src1.id, target: tgt1.id, value: 0 });
        linksMap.get(linkKey1).value += 1;

        const churnLabel = d.churn === "Yes" ? "Churned" : "Retained";
        const tgt2 = getNode(churnLabel, "Status");
        const linkKey2 = `${tgt1.id}|${tgt2.id}`;

        if (!linksMap.has(linkKey2)) linksMap.set(linkKey2, { source: tgt1.id, target: tgt2.id, value: 0 });
        linksMap.get(linkKey2).value += 1;
    });

    const nodes = Array.from(nodesMap.values());
    const links = Array.from(linksMap.values()).map(l => ({ ...l }));

    const sankeyData = { nodes, links };

    renderSankey(sankeyData);
    renderHistogram(filteredData);
    renderContractChart(filteredData);
    renderScatterPlot(filteredData);
    updateStats(filteredData);
}

function updateStats(data) {
    const total = data.length;
    const churned = data.filter(d => d.churn === "Yes").length;
    const churnRate = total > 0 ? ((churned / total) * 100).toFixed(1) : 0;
    const avgTenure = total > 0 ? d3.mean(data, d => d.tenure).toFixed(1) : 0;
    const avgCharges = total > 0 ? d3.mean(data, d => d.monthlyCharges).toFixed(2) : 0;

    d3.select("#stat-total").text(formatNumber(total));
    d3.select("#stat-churn-rate").text(`${churnRate}%`);
    d3.select("#stat-avg-tenure").text(`${avgTenure} mo`);
    d3.select("#stat-avg-charges").text(`$${avgCharges}`);
}

// --- Render Sankey ---
const sankey = d3.sankey()
    .nodeId(d => d.id)
    .nodeWidth(25)
    .nodePadding(20)
    .extent([[sMargin.left, sMargin.top], [sWidth - sMargin.right, sHeight - sMargin.bottom]]);

function renderSankey(data) {
    const { nodes, links } = sankey({
        nodes: data.nodes.map(d => Object.assign({}, d)),
        links: data.links.map(d => Object.assign({}, d))
    });

    const t = svgSankey.transition().duration(750).ease(d3.easeCubicInOut);

    // --- LINKS ---
    const link = svgSankey.selectAll(".link")
        .data(links, d => `${d.source.id}-${d.target.id}`);

    link.exit()
        .transition(t)
        .style("stroke-opacity", 0)
        .remove();

    const linkEnter = link.enter().append("path")
        .attr("class", "link")
        .attr("d", d3.sankeyLinkHorizontal())
        .style("stroke-opacity", 0)
        .style("stroke-width", d => Math.max(1, d.width));

    linkEnter.style("stroke", d => {
        if (d.target.name === "Churned") return "var(--node-churn-yes)";
        if (d.target.name === "Retained") return "var(--node-churn-no)";
        return colorScale(d.source.name);
    });

    link.merge(linkEnter)
        .transition(t)
        .attr("d", d3.sankeyLinkHorizontal())
        .style("stroke-width", d => Math.max(1, d.width))
        .style("stroke-opacity", 0.4);

    svgSankey.selectAll(".link")
        .on("mousemove", (event, d) => {
            const total = d.source.value;
            const percent = ((d.value / total) * 100).toFixed(1);

            showTooltip(event, `
                <div class="tooltip-header">${d.source.name} → ${d.target.name}</div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Customers</span>
                    <span class="tooltip-value">${formatNumber(d.value)}</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Source Share</span>
                    <span class="tooltip-value">${percent}%</span>
                </div>
            `);

            d3.selectAll(".link").style("stroke-opacity", 0.1);
            d3.select(event.currentTarget).style("stroke-opacity", 0.8);
        })
        .on("mouseout", () => {
            hideTooltip();
            d3.selectAll(".link").style("stroke-opacity", 0.4);
        });


    // --- NODES ---
    const node = svgSankey.selectAll(".node")
        .data(nodes, d => d.id);

    node.exit()
        .transition(t)
        .attr("opacity", 0)
        .remove();

    const nodeEnter = node.enter().append("g")
        .attr("class", "node")
        .attr("opacity", 0);

    nodeEnter.append("rect")
        .attr("rx", 4)
        .attr("ry", 4);

    nodeEnter.append("text")
        .attr("dy", "0.35em")
        .attr("x", d => d.x0 < sWidth / 2 ? 6 + (d.x1 - d.x0) : -6)
        .attr("text-anchor", d => d.x0 < sWidth / 2 ? "start" : "end");

    const nodeUpdate = node.merge(nodeEnter);

    nodeUpdate.transition(t)
        .attr("opacity", 1)
        .attr("transform", d => `translate(${d.x0},${d.y0})`);

    nodeUpdate.select("rect")
        .attr("height", d => d.y1 - d.y0)
        .attr("width", d => d.x1 - d.x0)
        .attr("fill", d => {
            if (d.name === "Churned") return "#ef4444";
            if (d.name === "Retained") return "#10b981";
            return colorScale(d.name);
        });

    nodeUpdate.select("text")
        .attr("x", d => d.x0 < sWidth / 2 ? 6 + (d.x1 - d.x0) : -6)
        .attr("text-anchor", d => d.x0 < sWidth / 2 ? "start" : "end")
        .attr("y", d => (d.y1 - d.y0) / 2)
        .text(d => `${d.name} (${formatNumber(d.value)})`);

    nodeUpdate.select("rect")
        .on("mousemove", (event, d) => {
            showTooltip(event, `
                 <div class="tooltip-header">${d.name}</div>
                 <div class="tooltip-row">
                    <span class="tooltip-label">Category</span>
                    <span class="tooltip-value">${d.type}</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Total Customers</span>
                    <span class="tooltip-value">${formatNumber(d.value)}</span>
                </div>
            `);

            d3.selectAll(".link").style("stroke-opacity", 0.1);
            d3.selectAll(".link")
                .filter(l => l.source.id === d.id || l.target.id === d.id)
                .style("stroke-opacity", 0.8);
        })
        .on("mouseout", () => {
            hideTooltip();
            d3.selectAll(".link").style("stroke-opacity", 0.4);
        });
}

// --- Render Histogram (Brush Control) ---
let brushGroup;

function initHistogram() {
    const x = d3.scaleLinear()
        .domain([0, 75])
        .range([fMargin.left, fWidth - fMargin.right]);

    const xAxis = g => g
        .attr("transform", `translate(0,${fHeight - fMargin.bottom})`)
        .call(d3.axisBottom(x).ticks(fWidth / 80).tickSizeOuter(0))
        .call(g => g.select(".domain").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll(".tick line").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll(".tick text").attr("fill", "var(--text-secondary)"));

    svgFilter.append("g").call(xAxis);

    const brush = d3.brushX()
        .extent([[fMargin.left, 0.5], [fWidth - fMargin.right, fHeight - fMargin.bottom + 0.5]])
        .on("end", brushed);

    brushGroup = svgFilter.append("g")
        .attr("class", "brush")
        .call(brush);

    svgFilter.append("text")
        .attr("x", fMargin.left)
        .attr("y", 15)
        .attr("fill", "var(--text-secondary)")
        .style("font-size", "12px")
        .text("Number of Customers");

    svgFilter.data_x = x;
}

function renderHistogram(data) {
    const x = svgFilter.data_x;
    const histogram = d3.bin()
        .domain(x.domain())
        .thresholds(x.ticks(40))
        .value(d => d.tenure);

    const bins = histogram(rawData);
    const y = d3.scaleLinear()
        .domain([0, d3.max(bins, d => d.length)]).nice()
        .range([fHeight - fMargin.bottom, fMargin.top + 20]);

    svgFilter.selectAll(".context-bar")
        .data(bins)
        .join("rect")
        .attr("class", "context-bar")
        .attr("x", d => x(d.x0) + 1)
        .attr("width", d => Math.max(0, x(d.x1) - x(d.x0) - 1))
        .attr("y", d => y(d.length))
        .attr("height", d => y(0) - y(d.length))
        .attr("fill", "var(--card-bg)")
        .attr("stroke", "var(--border-color)");

    svgFilter.selectAll(".bar")
        .data(bins)
        .join("rect")
        .attr("class", "bar")
        .attr("x", d => x(d.x0) + 1)
        .attr("width", d => Math.max(0, x(d.x1) - x(d.x0) - 1))
        .attr("y", d => y(d.length))
        .attr("height", d => y(0) - y(d.length));
}

function brushed({ selection }) {
    if (selection) {
        const x = svgFilter.data_x;
        const [x0, x1] = selection.map(x.invert);
        activeBrushSelection = [x0, x1];

        svgFilter.selectAll(".bar")
            .style("fill", d => (d.x0 >= x0 && d.x1 <= x1) || (d.x0 <= x1 && d.x1 >= x0)
                ? "var(--accent-color)"
                : "var(--border-color)");

    } else {
        activeBrushSelection = null;
        svgFilter.selectAll(".bar").style("fill", "var(--border-color)");
    }
    updateCharts();
}

// --- Tooltip Utils ---
const tooltip = document.getElementById('tooltip');

function showTooltip(event, html) {
    tooltip.innerHTML = html;
    tooltip.style.opacity = 1;
    const tooltipWidth = tooltip.offsetWidth;
    const tooltipHeight = tooltip.offsetHeight;

    let left = event.pageX + 15;
    let top = event.pageY + 15;

    if (left + tooltipWidth > window.innerWidth) left = event.pageX - tooltipWidth - 15;
    if (top + tooltipHeight > window.innerHeight) top = event.pageY - tooltipHeight - 15;

    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
}

function hideTooltip() {
    tooltip.style.opacity = 0;
}

function resetAll() {
    const brush = d3.brushX();
    brushGroup.call(brush.move, null);
    activeBrushSelection = null;
    updateCharts();
}

// --- Render Contract Chart ---
const cContainer = document.getElementById('contract-chart-container');
const cWidth = cContainer.clientWidth;
const cHeight = cContainer.clientHeight;
const cMargin = { top: 20, right: 20, bottom: 40, left: 50 };

const svgContract = d3.select("#contract-chart-container").append("svg")
    .attr("width", cWidth)
    .attr("height", cHeight)
    .attr("viewBox", [0, 0, cWidth, cHeight]);

function renderContractChart(data) {
    const contracts = ["Month-to-month", "One year", "Two year"];
    const grouped = contracts.map(c => {
        const subset = data.filter(d => d.contract === c);
        const churned = subset.filter(d => d.churn === "Yes").length;
        const total = subset.length;
        return {
            contract: c,
            churnRate: total > 0 ? (churned / total) * 100 : 0,
            total: total
        };
    });

    const x = d3.scaleBand()
        .domain(contracts)
        .range([cMargin.left, cWidth - cMargin.right])
        .padding(0.3);

    const y = d3.scaleLinear()
        .domain([0, 100])
        .range([cHeight - cMargin.bottom, cMargin.top]);

    svgContract.selectAll(".axis").remove();

    svgContract.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${cHeight - cMargin.bottom})`)
        .call(d3.axisBottom(x))
        .call(g => g.select(".domain").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll(".tick line").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll("text").attr("fill", "var(--text-secondary)"));

    svgContract.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${cMargin.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickFormat(d => d + "%"))
        .call(g => g.select(".domain").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll(".tick line").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll("text").attr("fill", "var(--text-secondary)"));

    svgContract.selectAll(".bar")
        .data(grouped)
        .join("rect")
        .attr("class", "bar")
        .attr("x", d => x(d.contract))
        .attr("width", x.bandwidth())
        .attr("y", d => y(d.churnRate))
        .attr("height", d => y(0) - y(d.churnRate))
        .attr("fill", d => colorScale(d.contract))
        .attr("rx", 4)
        .on("mousemove", (event, d) => {
            showTooltip(event, `
                <div class="tooltip-header">${d.contract}</div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Churn Rate</span>
                    <span class="tooltip-value">${d.churnRate.toFixed(1)}%</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Sample Size</span>
                    <span class="tooltip-value">${formatNumber(d.total)}</span>
                </div>
            `);
        })
        .on("mouseout", hideTooltip);
}

// --- Render Scatter Plot ---
const sContainer = document.getElementById('scatter-container');
const scWidth = sContainer.clientWidth;
const scHeight = sContainer.clientHeight;
const scMargin = { top: 20, right: 20, bottom: 40, left: 50 };

const svgScatter = d3.select("#scatter-container").append("svg")
    .attr("width", scWidth)
    .attr("height", scHeight)
    .attr("viewBox", [0, 0, scWidth, scHeight]);

function renderScatterPlot(data) {
    const sampled = data.length > 500 ? data.slice(0, 500) : data;

    const x = d3.scaleLinear()
        .domain([0, 75])
        .range([scMargin.left, scWidth - scMargin.right]);

    const y = d3.scaleLinear()
        .domain([0, 120])
        .range([scHeight - scMargin.bottom, scMargin.top]);

    svgScatter.selectAll(".axis").remove();

    svgScatter.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${scHeight - scMargin.bottom})`)
        .call(d3.axisBottom(x).ticks(5))
        .call(g => g.select(".domain").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll("text").attr("fill", "var(--text-secondary)"));

    svgScatter.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${scMargin.left},0)`)
        .call(d3.axisLeft(y).ticks(5).tickFormat(d => "$" + d))
        .call(g => g.select(".domain").attr("stroke", "var(--border-color)"))
        .call(g => g.selectAll("text").attr("fill", "var(--text-secondary)"));

    svgScatter.selectAll(".dot")
        .data(sampled, d => d.id)
        .join("circle")
        .attr("class", "dot")
        .attr("cx", d => x(d.tenure))
        .attr("cy", d => y(d.monthlyCharges))
        .attr("r", 4)
        .attr("fill", d => d.churn === "Yes" ? "var(--node-churn-yes)" : "var(--node-churn-no)")
        .attr("fill-opacity", 0.6)
        .on("mousemove", (event, d) => {
            showTooltip(event, `
                <div class="tooltip-header">Customer #${d.id}</div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Tenure</span>
                    <span class="tooltip-value">${d.tenure} mo</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Monthly</span>
                    <span class="tooltip-value">$${d.monthlyCharges}</span>
                </div>
                <div class="tooltip-row">
                    <span class="tooltip-label">Status</span>
                    <span class="tooltip-value">${d.churn === "Yes" ? 'Churned' : 'Retained'}</span>
                </div>
            `);
        })
        .on("mouseout", hideTooltip);
}

// Initialize
window.onload = () => {
    initHistogram();
    updateCharts();
};

window.addEventListener('resize', () => {
    // Redraw or reload can be implemented here if needed.
});
