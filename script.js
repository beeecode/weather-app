/**
 * Sky Cast Weather App - Core Logic
 * Using Open-Meteo API for real-time weather data.
 */

const App = (() => {
    // State management
    const State = {
        city: 'Kyiv',
        coords: { lat: 50.4501, lon: 30.5234 },
        units: 'metric',
        theme: 'light',
        weatherData: null,
        forecastTab: 'today',
        utcOffset: 0 // Store UTC offset in seconds
    };

    // DOM Elements Cache
    const UI = {
        searchInput: document.getElementById('search-input'),
        locationDisplay: document.getElementById('location-display'),
        tempValue: document.getElementById('temp-value'),
        weatherCondition: document.getElementById('weather-condition'),
        feelsLike: document.getElementById('feels-like-value'),
        weatherSummary: document.getElementById('weather-summary'),
        currentTime: document.getElementById('current-time'),
        forecastList: document.getElementById('forecast-list'),
        themeToggle: document.getElementById('theme-toggle'),
        metrics: {
            wind: document.getElementById('wind-speed'),
            humidity: document.getElementById('humidity-val'),
            visibility: document.getElementById('visibility-val'),
            pressure: document.getElementById('pressure-val'),
            uv: document.getElementById('uv-index-val'),
            aqi: document.getElementById('air-quality-val'),
            astroSun: document.getElementById('astro-sun-val'),
            astroMoon: document.getElementById('astro-moon-val'),
            sunrise: document.getElementById('sunrise-time'),
            sunset: document.getElementById('sunset-time'),
            moonrise: document.getElementById('moonrise-time'),
            moonset: document.getElementById('moonset-time')
        },
        geoBtn: document.getElementById('geo-btn'),
        unitDropdown: document.querySelector('.unit-toggle .dropdown'),
        unitText: document.querySelector('.unit-toggle .dropdown span'),
        menuBtn: document.querySelector('.menu-btn')
    };

    /**
     * Fetch weather and air quality data
     */
    async function fetchWeather(lat, lon) {
        try {
            // Consolidated Fetch: Weather + Air Quality + Astronomy
            // Note: Open-Meteo provides sunrise/sunset in the main forecast API
            const response = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,pressure_msl,wind_speed_10m,visibility&hourly=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset&timezone=auto${State.units === 'imperial' ? '&temperature_unit=fahrenheit&wind_speed_unit=mph' : ''}`
            );
            const weatherData = await response.json();

            // Fetch Air Quality separately as it's on a different subdomain
            const aqResponse = await fetch(
                `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10&timezone=auto`
            );
            const aqData = await aqResponse.json();

            State.weatherData = {
                ...weatherData,
                air_quality: aqData.current,
                astronomy: {
                    sunrise: weatherData.daily.sunrise,
                    sunset: weatherData.daily.sunset,
                    // Note: Open-Meteo doesn't have moonrise in the main API yet, 
                    // we'll fallback or hide it if it's not critical, 
                    // but for now let's keep the structure consistent.
                    moonrise: weatherData.daily.sunrise.map(() => ""),
                    moonset: weatherData.daily.sunset.map(() => "")
                },
                utc_offset_seconds: weatherData.utc_offset_seconds
            };
            State.utcOffset = weatherData.utc_offset_seconds;

            updateUI();
        } catch (error) {
            console.error("Failed to fetch data:", error);
        }
    }

    /**
     * Search for a city name and get coordinates
     */
    async function searchCity(query) {
        try {
            const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=1&language=en&format=json`);
            const data = await response.json();
            if (data.results && data.results.length > 0) {
                const result = data.results[0];
                State.city = result.name;
                State.coords = { lat: result.latitude, lon: result.longitude };

                // Construct Display Name
                const locationText = result.admin1 ? `${result.name}, ${result.admin1}, ${result.country_code.toUpperCase()}` : `${result.name}, ${result.country}`;
                UI.locationDisplay.textContent = locationText;

                await fetchWeather(result.latitude, result.longitude);
            } else {
                alert("City not found");
            }
        } catch (error) {
            console.error("Geocoding failed:", error);
        }
    }

    /**
     * Map Weather Code to Human Readable Condition and Icon
     */
    /**
     * Helper to get current time at target location
     */
    function getTargetTime() {
        if (!State.weatherData) return new Date();
        const now = new Date();
        // Use getTime() which is UTC-based, add target offset in ms
        const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
        return new Date(utcMs + (State.utcOffset * 1000));
    }

    function getWeatherDesc(code) {
        const mapping = {
            0: { text: 'Clear Sky', icon: '01d' },
            1: { text: 'Mainly Clear', icon: '02d' },
            2: { text: 'Partly Cloudy', icon: '03d' },
            3: { text: 'Overcast', icon: '04d' },
            45: { text: 'Foggy', icon: '50d' },
            48: { text: 'Rime Fog', icon: '50d' },
            51: { text: 'Light Drizzle', icon: '09d' },
            53: { text: 'Drizzle', icon: '09d' },
            55: { text: 'Heavy Drizzle', icon: '09d' },
            61: { text: 'Light Rain', icon: '10d' },
            63: { text: 'Rainy', icon: '10d' },
            65: { text: 'Heavy Rain', icon: '10d' },
            71: { text: 'Light Snow', icon: '13d' },
            73: { text: 'Snowy', icon: '13d' },
            75: { text: 'Heavy Snow', icon: '13d' },
            77: { text: 'Snow Grains', icon: '13d' },
            80: { text: 'Showers', icon: '09d' },
            81: { text: 'Heavy Showers', icon: '09d' },
            82: { text: 'Violent Showers', icon: '09d' },
            85: { text: 'Snow Showers', icon: '13d' },
            86: { text: 'Heavy Snow Showers', icon: '13d' },
            95: { text: 'Thunderstorm', icon: '11d' },
            96: { text: 'Storm with Hail', icon: '11d' },
            99: { text: 'Severe Storm', icon: '11d' }
        };
        return mapping[code] || { text: 'Cloudy', icon: '03d' };
    }

    /**
     * Update Dashboard UI
     */
    function updateUI() {
        const { current, daily, air_quality } = State.weatherData;
        const condition = getWeatherDesc(current.weather_code);

        // Update Hero Card
        const unitLabel = State.units === 'metric' ? 'C' : 'F';
        UI.tempValue.textContent = Math.round(current.temperature_2m);
        UI.weatherCondition.textContent = condition.text;
        UI.feelsLike.textContent = Math.round(current.apparent_temperature);
        document.getElementById('main-weather-icon').src = `https://openweathermap.org/img/wn/${condition.icon}@4x.png`;
        UI.weatherSummary.textContent = `High today is ${Math.round(daily.temperature_2m_max?.[0] || 0)}°${unitLabel}. Low is ${Math.round(daily.temperature_2m_min?.[0] || 0)}°${unitLabel}.`;

        // Update Metrics
        // Update Metrics
        UI.metrics.wind.textContent = `${current.wind_speed_10m} ${State.units === 'metric' ? 'km/h' : 'mph'}`;
        UI.metrics.humidity.textContent = `${current.relative_humidity_2m}%`;
        UI.metrics.visibility.textContent = `${(current.visibility / 1000).toFixed(1)} ${State.units === 'metric' ? 'km' : 'mi'}`;
        UI.metrics.pressure.textContent = `${current.pressure_msl} hPa`;
        UI.metrics.uv.textContent = daily.uv_index_max?.[0] || 'N/A';

        // Update Air Quality & Astro Metrics
        if (air_quality) {
            UI.metrics.aqi.textContent = air_quality.us_aqi;
            UI.metrics.astroMoon.textContent = air_quality.us_aqi;
        }
        UI.metrics.astroSun.textContent = daily.uv_index_max?.[0] || 'N/A';

        // Update Sun & Moon Summary
        if (State.weatherData.astronomy) {
            updateAstroSection(State.weatherData.astronomy);
        }

        // Update Time
        const targetNow = getTargetTime();
        UI.currentTime.textContent = targetNow.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZone: 'UTC' // We've already manually applied the offset
        });

        renderForecast();
    }

    /**
     * Update Sun and Moon Visuals
     */
    function updateAstroSection(daily) {
        const now = new Date();

        // Helper to update individual arc
        const updateArc = (type, startStr, endStr) => {
            const start = new Date(startStr);
            const end = new Date(endStr);
            const arc = document.getElementById(`${type}-arc`);
            const dot = document.getElementById(`${type}-dot`);

            // Update time labels
            const formatTime = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'UTC' });

            if (type === 'sun') {
                UI.metrics.sunrise.textContent = formatTime(start);
                UI.metrics.sunset.textContent = formatTime(end);
            } else {
                UI.metrics.moonrise.textContent = formatTime(start);
                UI.metrics.moonset.textContent = formatTime(end);
            }

            // Calculate progress using target local time
            const targetNow = getTargetTime();
            // Since API returns times already adjusted for local timezone, we treat them as local
            // However, to compare "now" with these strings, we should consistently use timestamps

            const total = end.getTime() - start.getTime();
            const progress = (targetNow.getTime() - start.getTime()) / total;

            if (progress >= 0 && progress <= 1) {
                const dashOffset = 125 * (1 - progress);
                arc.style.strokeDashoffset = dashOffset;

                // Dot position (Angle from PI to 0)
                const angle = Math.PI - (progress * Math.PI);
                const x = 50 + 40 * Math.cos(angle);
                const y = 45 - 40 * Math.sin(angle);
                dot.setAttribute('cx', x);
                dot.setAttribute('cy', y);
            } else {
                arc.style.strokeDashoffset = 125;
                dot.setAttribute('cx', progress < 0 ? 10 : 90);
                dot.setAttribute('cy', 45);
            }
        };

        if (daily.sunrise?.[0] && daily.sunset?.[0]) {
            updateArc('sun', daily.sunrise[0], daily.sunset[0]);
        }
        if (daily.moonrise?.[0] && daily.moonset?.[0]) {
            updateArc('moon', daily.moonrise[0], daily.moonset[0]);
        }
    }

    /**
     * Render Hourly Forecast List
     */
    function renderForecast() {
        if (!State.weatherData) return;
        UI.forecastList.innerHTML = '';
        const { hourly, daily } = State.weatherData;

        if (State.forecastTab === '10days') {
            // Render 10-day forecast (using daily data)
            for (let i = 0; i < daily.time.length; i++) {
                const date = new Date(daily.time[i]);
                const dayName = date.toLocaleDateString([], { weekday: 'short' });
                const cond = getWeatherDesc(daily.weather_code[i]);

                const item = document.createElement('div');
                item.className = 'forecast-item';
                item.innerHTML = `
                    <div class="item-time-info">
                        <img src="https://openweathermap.org/img/wn/${cond.icon}.png" alt="icon" class="small-icon">
                        <div>
                            <span class="hour">${dayName}</span>
                            <span class="condition">${cond.text}</span>
                        </div>
                    </div>
                    <div class="divider"></div>
                    <div class="item-temp">
                        <span class="temp">${Math.round(daily.temperature_2m_max[i])}°</span>
                    </div>
                    <div class="item-stats">
                        <span>Low: ${Math.round(daily.temperature_2m_min[i])}°</span>
                        <span>UV: ${daily.uv_index_max[i]}</span>
                    </div>
                `;
                UI.forecastList.appendChild(item);
            }
        } else {
            // Render Hourly (Today or Tomorrow)
            const startIndex = State.forecastTab === 'tomorrow' ? 24 : 0;
            for (let i = startIndex; i < startIndex + 12; i++) {
                if (!hourly.time[i]) break;
                const timeStr = new Date(hourly.time[i]).toLocaleTimeString([], { hour: 'numeric' });
                const cond = getWeatherDesc(hourly.weather_code[i]);

                const item = document.createElement('div');
                item.className = 'forecast-item';
                item.innerHTML = `
                    <div class="item-time-info">
                        <img src="https://openweathermap.org/img/wn/${cond.icon}.png" alt="icon" class="small-icon">
                        <div>
                            <span class="hour">${timeStr}</span>
                            <span class="condition">${cond.text}</span>
                        </div>
                    </div>
                    <div class="divider"></div>
                    <div class="item-temp">
                        <span class="temp">${Math.round(hourly.temperature_2m[i])}°</span>
                    </div>
                    <div class="item-stats">
                        <span>Wind: ${Math.round(hourly.wind_speed_10m[i])}${State.units === 'metric' ? 'km' : 'm'}</span>
                        <span>Hum: ${hourly.relative_humidity_2m[i]}%</span>
                    </div>
                `;
                UI.forecastList.appendChild(item);
            }
        }
    }

    /**
     * Event Listeners
     */
    function initListeners() {
        UI.searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && UI.searchInput.value) {
                searchCity(UI.searchInput.value);
            }
        });

        UI.themeToggle.addEventListener('click', () => {
            State.theme = State.theme === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', State.theme);

            const icon = UI.themeToggle.querySelector('i');
            const text = UI.themeToggle.querySelector('.toggle-text');

            if (State.theme === 'dark') {
                icon.setAttribute('data-lucide', 'moon');
                text.textContent = 'Dark';
            } else {
                icon.setAttribute('data-lucide', 'sun');
                text.textContent = 'Light';
            }
            lucide.createIcons();
        });

        // Geolocation
        UI.geoBtn.addEventListener('click', () => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition((pos) => {
                    State.coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
                    UI.locationDisplay.textContent = "My Location";
                    fetchWeather(State.coords.lat, State.coords.lon);
                }, () => alert("Could not get your location"));
            } else {
                alert("Geolocation not supported");
            }
        });

        // Unit Toggle
        UI.unitDropdown.addEventListener('click', () => {
            State.units = State.units === 'metric' ? 'imperial' : 'metric';
            // Sync text immediately
            UI.unitText.textContent = State.units === 'metric' ? 'Celsius' : 'Fahrenheit';

            // Re-fetch or at least update UI if we have data
            if (State.coords) {
                fetchWeather(State.coords.lat, State.coords.lon);
            }
        });

        // Tab switches
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelector('.tab-btn.active').classList.remove('active');
                btn.classList.add('active');
                State.forecastTab = btn.dataset.tab;
                renderForecast();
            });
        });

        // Other interactive buttons (Alert placeholders)
        document.querySelectorAll('.icon-btn, .btn-secondary, .user-profile').forEach(btn => {
            btn.addEventListener('click', () => {
                alert("Feature coming soon!");
            });
        });

        // Menu Toggle
        UI.menuBtn.addEventListener('click', () => {
            alert("Menu clicked!");
        });
    }

    /**
     * Startup
     */
    function init() {
        initListeners();
        fetchWeather(State.coords.lat, State.coords.lon);
    }

    return { init };
})();

// Start the app
document.addEventListener('DOMContentLoaded', App.init);
