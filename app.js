
const API = "http://localhost:5000/api";

async function request(url, options = {}) {
    const response = await fetch(API + url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Request failed");
    }

    return data;
}

function trafficClass(level) {
    return String(level || "").toLowerCase();
}

function displayTime(value) {
    return value ? new Date(value).toLocaleString() : "No data";
}

async function loadDashboard() {
    try {
        const [junctions, summary, history] = await Promise.all([
            request("/junctions"),
            request("/summary"),
            request("/traffic/history?limit=15")
        ]);

        document.getElementById("connection").textContent =
            "Backend connected";

        document.getElementById("totalJunctions").textContent =
            summary.total_junctions;

        document.getElementById("onlineJunctions").textContent =
            summary.online_junctions;

        document.getElementById("offlineJunctions").textContent =
            summary.offline_junctions;

        document.getElementById("heavyJunctions").textContent =
            summary.heavy_traffic_junctions;

        displayJunctions(junctions);
        displayHistory(history);
        displayChart(history);

    } catch (error) {
        document.getElementById("connection").textContent =
            "Backend unavailable";

        console.error(error);
    }
}

function displayJunctions(junctions) {
    const grid = document.getElementById("junctionGrid");

    grid.replaceChildren();

    junctions.forEach(junction => {
        const card = document.createElement("div");
        card.className = "junction-card";

        const title = document.createElement("h3");
        title.textContent = junction.name;

        const location = document.createElement("p");
        location.textContent = junction.location;

        const vehicles = document.createElement("p");
        vehicles.textContent =
            "Vehicles: " +
            (junction.vehicle_count ?? "No data");

        const status = document.createElement("p");
        status.className = "status " +
            junction.status.toLowerCase();
        status.textContent = "Node: " + junction.status;

        const traffic = document.createElement("p");
        traffic.className = trafficClass(junction.congestion_level);
        traffic.textContent =
            "Traffic: " + (junction.congestion_level || "No data");

        card.append(title, location, vehicles, status, traffic);
        grid.appendChild(card);
    });
}

function displayHistory(records) {
    const body = document.getElementById("historyBody");
    body.replaceChildren();

    if (records.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 4;
        cell.textContent = "No traffic records yet";
        row.appendChild(cell);
        body.appendChild(row);
        return;
    }

    records.forEach(record => {
        const row = document.createElement("tr");

        [
            record.junction_name,
            record.vehicle_count,
            record.congestion_level,
            displayTime(record.recorded_at)
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        body.appendChild(row);
    });
}

let chartInstance;

function displayChart(records) {
    const sorted = [...records].reverse();

    const labels = sorted.map(record =>
        record.junction_name + " " +
        new Date(record.recorded_at).toLocaleTimeString()
    );

    const counts = sorted.map(record =>
        Number(record.vehicle_count)
    );

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(
        document.getElementById("trafficChart"),
        {
            type: "line",
            data: {
                labels,
                datasets: [{
                    label: "Number of vehicles",
                    data: counts,
                    borderWidth: 2,
                    tension: 0.25
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        }
    );
}

document.getElementById("trafficForm")
    .addEventListener("submit", async event => {
        event.preventDefault();

        const message = document.getElementById("formMessage");
        message.textContent = "Submitting...";

        try {
            const result = await request("/traffic", {
                method: "POST",
                body: JSON.stringify({
                    junction_id: Number(
                        document.getElementById("junctionSelect").value
                    ),
                    vehicle_count: Number(
                        document.getElementById("vehicleCount").value
                    )
                })
            });

            message.textContent =
                "Data saved! Traffic level: " +
                result.congestion_level;

            await loadDashboard();

        } catch (error) {
            message.textContent = error.message;
        }
    });

document.getElementById("vehicleCount")
    .addEventListener("change", event => {
        const value = Number(event.target.value);

        if (!Number.isInteger(value) || value < 0 || value > 100000) {
            event.target.setCustomValidity(
                "Enter a whole number from 0 to 100000."
            );
        } else {
            event.target.setCustomValidity("");
        }
    });

loadDashboard();
setInterval(loadDashboard, 5000);