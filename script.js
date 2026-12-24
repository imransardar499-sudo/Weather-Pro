let weatherRows = [];

let tempChart = null;
let rainChart = null;


// Weather Description

function weatherText(code) {

    if (code === 0) return "☀️ Clear";
    if (code <= 2) return "🌤️ Partly Cloudy";
    if (code === 3) return "☁️ Cloudy";
    if (code <= 48) return "🌫️ Fog";
    if (code <= 67) return "🌧️ Rain";
    if (code <= 77) return "❄️ Snow";
    if (code <= 82) return "🌦️ Showers";
    if (code <= 99) return "⛈️ Thunderstorm";

    return "Unknown";
}


// Date Formatter

function formatDate(date) {

    return new Date(date + "T12:00:00")
    .toLocaleDateString("en-GB");

}


// Main Weather Function

async function getWeather() {

    const city = document.getElementById("city").value.trim();

    const status = document.getElementById("status");

    if (!city) {
        status.innerText = "Enter a city name.";
        return;
    }

    status.innerText = "Collecting Weather Data...";

    document.getElementById("forecast").innerHTML = "";

    try {

        // Geocoding API

        const geoURL =
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const geoResponse = await fetch(geoURL);

        if (!geoResponse.ok) throw new Error("Location service unavailable");

        const geoData = await geoResponse.json();

        if (!geoData.results || !geoData.results.length) {
            throw new Error("City not found");
        }

        const place = geoData.results[0];

        const lat = place.latitude;
        const lon = place.longitude;

        document.getElementById("location").innerText =
        place.name + ", " + (place.country || "");


        // Open-Meteo Forecast API

        const weatherURL =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max&forecast_days=16&timezone=auto`;

        const response = await fetch(weatherURL);

        if (!response.ok) throw new Error("Weather service unavailable");

        const data = await response.json();

        const current = data.current;

        // Current Weather Cards

        document.getElementById("currentWeather").innerHTML = `

            <div class="card">
                <h3>🌡️ Temperature</h3>
                <h2>${current.temperature_2m}°C</h2>
            </div>

            <div class="card">
                <h3>💧 Humidity</h3>
                <h2>${current.relative_humidity_2m}%</h2>
            </div>

            <div class="card">
                <h3>💨 Wind Speed</h3>
                <h2>${current.wind_speed_10m} km/h</h2>
            </div>

        `;


        // First 16 Days

        weatherRows = [];

        const daily = data.daily;

        for (let i = 0; i < daily.time.length; i++) {

            weatherRows.push({

                date: daily.time[i],

                condition: weatherText(daily.weather_code[i]),

                max: daily.temperature_2m_max[i],

                min: daily.temperature_2m_min[i],

                rain: daily.precipitation_probability_max[i],

                rainfall: daily.precipitation_sum[i],

                wind: daily.wind_speed_10m_max[i],

                type: "Forecast"

            });

        }


        // Next 14 Days: Historical Climate Average

        await loadClimateTrend(lat, lon);


        // Display

        showForecast();

        showCharts();

        status.innerText =
        "Weather data updated: " + new Date().toLocaleString();

    }

    catch(error) {

        status.innerText = "Error: " + error.message;

    }

}


// Historical Climate Data

async function loadClimateTrend(lat, lon) {

    const today = new Date();

    const start = new Date(today);

    start.setDate(start.getDate() + 16);

    const end = new Date(today);

    end.setDate(end.getDate() + 29);


    const historical = [];

    // Previous 5 years

    for (let year = 1; year <= 5; year++) {

        const s = new Date(start);
        const e = new Date(end);

        s.setFullYear(s.getFullYear() - year);
        e.setFullYear(e.getFullYear() - year);

        const startDate = s.toISOString().slice(0,10);
        const endDate = e.toISOString().slice(0,10);

        const url =
        `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${startDate}&end_date=${endDate}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=auto`;

        try {

            const response = await fetch(url);

            if (!response.ok) continue;

            const data = await response.json();

            historical.push(data.daily);

        }

        catch(error) {

            console.log("Historical data unavailable:", error);

        }

    }


    // Calculate historical average

    for (let day = 0; day < 14; day++) {

        let maxValues = [];
        let minValues = [];
        let rainValues = [];
        let windValues = [];

        historical.forEach(record => {

            if (record.time[day] !== undefined) {

                if (record.temperature_2m_max[day] != null)
                    maxValues.push(record.temperature_2m_max[day]);

                if (record.temperature_2m_min[day] != null)
                    minValues.push(record.temperature_2m_min[day]);

                if (record.precipitation_sum[day] != null)
                    rainValues.push(record.precipitation_sum[day]);

                if (record.wind_speed_10m_max[day] != null)
                    windValues.push(record.wind_speed_10m_max[day]);

            }

        });


        function average(arr) {

            if (!arr.length) return null;

            return Number(
                (arr.reduce((a,b) => a+b,0) / arr.length).toFixed(1)
            );

        }


        const targetDate = new Date(today);

        targetDate.setDate(targetDate.getDate() + 16 + day);

        const dateString =
        targetDate.getFullYear() + "-" +
        String(targetDate.getMonth()+1).padStart(2,"0") + "-" +
        String(targetDate.getDate()).padStart(2,"0");


        weatherRows.push({

            date: dateString,

            condition: "📊 Climate Average",

            max: average(maxValues),

            min: average(minValues),

            rain: null,

            rainfall: average(rainValues),

            wind: average(windValues),

            type: historical.length
            ? "Historical Average"
            : "Data Unavailable"

        });

    }

}


// Display Table

function showForecast() {

    const table = document.getElementById("forecast");

    table.innerHTML = "";

    weatherRows.forEach(row => {

        const tr = document.createElement("tr");

        const values = [

            formatDate(row.date),

            row.condition,

            row.max == null ? "N/A" : row.max + "°C",

            row.min == null ? "N/A" : row.min + "°C",

            row.rain == null ? "N/A" : row.rain + "%",

            row.wind == null ? "N/A" : row.wind,

            row.type

        ];

        values.forEach(value => {

            const td = document.createElement("td");

            td.textContent = value;

            tr.appendChild(td);

        });

        table.appendChild(tr);

    });

}


// Charts

function showCharts() {

    const labels = weatherRows.map(r => formatDate(r.date));

    const maxTemp = weatherRows.map(r => r.max);

    const minTemp = weatherRows.map(r => r.min);

    const rainfall = weatherRows.map(r => r.rainfall);


    if (tempChart) tempChart.destroy();

    if (rainChart) rainChart.destroy();


    tempChart = new Chart(
        document.getElementById("tempChart"),
        {
            type: "line",

            data: {

                labels: labels,

                datasets: [

                    {
                        label: "Maximum Temperature",
                        data: maxTemp,
                        tension: 0.3
                    },

                    {
                        label: "Minimum Temperature",
                        data: minTemp,
                        tension: 0.3
                    }

                ]

            },

            options: {

                responsive: true,

                maintainAspectRatio: false

            }

        }
    );


    rainChart = new Chart(
        document.getElementById("rainChart"),
        {

            type: "bar",

            data: {

                labels: labels,

                datasets: [

                    {

                        label: "Rainfall (mm)",

                        data: rainfall

                    }

                ]

            },

            options: {

                responsive: true,

                maintainAspectRatio: false

            }

        }
    );

}


// PDF Report

function downloadPDF() {

    if (!weatherRows.length) {

        alert("No weather data available.");

        return;

    }

    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF("l","mm","a4");

    pdf.setFontSize(18);

    pdf.text("Weather Pro - 30 Days Report", 15, 15);

    pdf.setFontSize(10);

    pdf.text(
        "Location: " + document.getElementById("location").innerText,
        15, 23
    );

    pdf.text(
        "Generated: " + new Date().toLocaleString(),
        15, 29
    );

    const headers = [[
        "Date",
        "Condition",
        "Max C",
        "Min C",
        "Rain %",
        "Rain mm",
        "Wind km/h",
        "Data Type"
    ]];

    const rows = weatherRows.map(r => [

        r.date,
        r.condition.replace(/[^\x20-\x7E]/g, ""),
        r.max ?? "N/A",
        r.min ?? "N/A",
        r.rain ?? "N/A",
        r.rainfall ?? "N/A",
        r.wind ?? "N/A",
        r.type

    ]);

    let y = 38;

    pdf.setFontSize(8);

    pdf.text(headers[0].join(" | "), 10, y);

    y += 7;

    rows.forEach(row => {

        if (y > 190) {

            pdf.addPage();

            y = 15;

        }

        pdf.text(
            row.map(String).join(" | ").substring(0,150),
            10,
            y
        );

        y += 7;

    });

    pdf.save("Weather-30-Days-Report.pdf");

}


// Start Application

getWeather();