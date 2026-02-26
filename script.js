
// ===== STATE =====
let API_KEY = localStorage.getItem('skycast_key') || '';
let unit = localStorage.getItem('skycast_unit') || 'metric';
let theme = localStorage.getItem('skycast_theme') || 'dark';
let activeTab = 'hourly';
let currentCity = 'Lagos';
let forecastData = null;

// ===== DEMO DATA =====
const DEMO = {
    city: 'Lagos, Nigeria',
    temp: 32, feels: 36, condition: 'Partly Cloudy', icon: '02d',
    humidity: 78, wind: 14, visibility: 8, pressure: 1012, cloud: 40,
    sunrise: '06:12', sunset: '19:08',
    moonrise: '20:30', moonset: '07:15',
    hourly: [
        { time: 'Now', icon: '02d', cond: 'Partly Cloudy', temp: 32, wind: 14, humidity: 78 },
        { time: '1PM', icon: '01d', cond: 'Sunny', temp: 33, wind: 12, humidity: 72 },
        { time: '2PM', icon: '01d', cond: 'Sunny', temp: 34, wind: 11, humidity: 70 },
        { time: '3PM', icon: '02d', cond: 'Partly Cloudy', temp: 33, wind: 13, humidity: 74 },
        { time: '4PM', icon: '03d', cond: 'Cloudy', temp: 31, wind: 16, humidity: 80 },
        { time: '5PM', icon: '10d', cond: 'Light Rain', temp: 29, wind: 18, humidity: 85 },
        { time: '6PM', icon: '10d', cond: 'Rain', temp: 28, wind: 20, humidity: 88 },
        { time: '7PM', icon: '09d', cond: 'Showers', temp: 27, wind: 17, humidity: 90 },
        { time: '8PM', icon: '04n', cond: 'Overcast', temp: 26, wind: 14, humidity: 87 },
        { time: '9PM', icon: '03n', cond: 'Cloudy', temp: 25, wind: 12, humidity: 85 },
    ],
    daily: [
        { time: 'Today', icon: '02d', cond: 'Partly Cloudy', high: 34, low: 25, wind: 14, humidity: 78 },
        { time: 'Mon', icon: '10d', cond: 'Rain', high: 30, low: 24, wind: 20, humidity: 88 },
        { time: 'Tue', icon: '01d', cond: 'Sunny', high: 35, low: 26, wind: 10, humidity: 65 },
        { time: 'Wed', icon: '02d', cond: 'Partly Cloudy', high: 33, low: 25, wind: 13, humidity: 72 },
        { time: 'Thu', icon: '11d', cond: 'Thunderstorm', high: 28, low: 23, wind: 28, humidity: 92 },
        { time: 'Fri', icon: '01d', cond: 'Sunny', high: 36, low: 27, wind: 9, humidity: 60 },
        { time: 'Sat', icon: '03d', cond: 'Cloudy', high: 31, low: 24, wind: 15, humidity: 75 },
    ],
    cities: [
        { temp: 32, icon: '02d' }, { temp: 18, icon: '03d' }, { temp: 8, icon: '10d' }, { temp: 38, icon: '01d' }
    ]
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    applyTheme(theme);
    applyUnit(unit);
    startClock();
    if (API_KEY) {
        document.getElementById('apiBanner').classList.add('hidden');
        loadWeather(currentCity);
    } else {
        document.getElementById('loadingOverlay').classList.add('hidden');
    }
    setupListeners();
});

// ===== CLOCK =====
function startClock() {
    function tick() {
        const now = new Date();
        document.getElementById('navTime2').textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    tick(); setInterval(tick, 1000);
}

// ===== LISTENERS =====
function setupListeners() {
    // Search
    const si = document.getElementById('searchInput');
    si.addEventListener('keydown', e => { if (e.key === 'Enter' && si.value.trim()) { searchCity(si.value.trim()); si.value = ''; } });

    // Geo
    document.getElementById('geoBtn').addEventListener('click', () => {
        if (!navigator.geolocation) { showError('Geolocation not supported'); return; }
        navigator.geolocation.getCurrentPosition(pos => {
            const { latitude: lat, longitude: lon } = pos.coords;
            if (API_KEY) loadWeatherCoords(lat, lon);
            else { showError('Enter API key first'); }
        }, () => showError('Location access denied'));
    });

    // Theme
    document.getElementById('themeBtn').addEventListener('click', () => {
        theme = theme === 'dark' ? 'light' : 'dark';
        applyTheme(theme);
        localStorage.setItem('skycast_theme', theme);
    });

    // Units
    document.querySelectorAll('.unit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            unit = btn.dataset.unit;
            applyUnit(unit);
            localStorage.setItem('skycast_unit', unit);
            if (API_KEY) loadWeather(currentCity);
            else if (forecastData === 'demo') renderDemo();
        });
    });

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeTab = btn.dataset.tab;
            if (forecastData) renderForecast(forecastData);
        });
    });
}

// ===== API KEY =====
function saveApiKey() {
    const k = document.getElementById('apiKeyInput').value.trim();
    if (!k) { showError('Please enter an API key'); return; }
    API_KEY = k;
    localStorage.setItem('skycast_key', k);
    document.getElementById('apiBanner').classList.add('hidden');
    loadWeather(currentCity);
}

function useDemo() {
    document.getElementById('apiBanner').classList.add('hidden');
    forecastData = 'demo';
    renderDemo();
}

// ===== WEATHER FETCH =====
async function loadWeather(city) {
    showLoading(true);
    try {
        const u = unit;
        const [cur, fore] = await Promise.all([
            fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=${u}&appid=${API_KEY}`),
            fetch(`https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=${u}&appid=${API_KEY}`)
        ]);
        if (!cur.ok) throw new Error('City not found or invalid API key');
        const cd = await cur.json();
        const fd = await fore.json();
        currentCity = city;
        forecastData = { cur: cd, fore: fd };
        renderCurrent(cd);
        renderForecast({ cur: cd, fore: fd });
        loadCities();
    } catch (e) {
        showError(e.message);
    } finally {
        showLoading(false);
    }
}

async function loadWeatherCoords(lat, lon) {
    showLoading(true);
    try {
        const u = unit;
        const [cur, fore] = await Promise.all([
            fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${u}&appid=${API_KEY}`),
            fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${u}&appid=${API_KEY}`)
        ]);
        if (!cur.ok) throw new Error('Could not get weather for location');
        const cd = await cur.json();
        const fd = await fore.json();
        currentCity = cd.name;
        forecastData = { cur: cd, fore: fd };
        renderCurrent(cd);
        renderForecast({ cur: cd, fore: fd });
        loadCities();
    } catch (e) { showError(e.message); } finally { showLoading(false); }
}

async function loadCities() {
    const cities = ['Lagos', 'London', 'New York', 'Dubai'];
    cities.forEach(async (c, i) => {
        try {
            const r = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(c)}&units=${unit}&appid=${API_KEY}`);
            if (!r.ok) return;
            const d = await r.json();
            const el = document.getElementById('city-temp-' + i);
            const ic = document.getElementById('city-icon-' + i);
            if (el) el.textContent = Math.round(d.main.temp) + '°';
            if (ic) { ic.src = `https://openweathermap.org/img/wn/${d.weather[0].icon}.png`; ic.style.opacity = 1; }
        } catch (e) { }
    });
}

function searchCity(city) {
    if (API_KEY) loadWeather(city);
    else if (forecastData === 'demo') { document.getElementById('navLocation').textContent = city + ' (Demo)'; }
    else showError('Enter API key or use Demo mode first');
}

// ===== RENDER CURRENT =====
function renderCurrent(d) {
    const sym = unit === 'metric' ? '°C' : '°F';
    const temp = Math.round(d.main.temp);
    const feels = Math.round(d.main.feels_like);
    const cond = d.weather[0].description;
    const icon = d.weather[0].icon;

    document.getElementById('navLocation').textContent = d.name + ', ' + d.sys.country;
    document.getElementById('heroTemp').textContent = temp + '°';
    document.getElementById('heroCondition').textContent = capitalize(cond);
    document.getElementById('heroFeels').textContent = `Feels like ${feels}°`;
    document.getElementById('heroHumidity').textContent = d.main.humidity + '% humidity';
    document.getElementById('heroWind').textContent = Math.round(d.wind.speed) + (unit === 'metric' ? ' m/s' : ' mph') + ' wind';
    document.getElementById('heroDate').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    document.getElementById('heroSummary').textContent = `${capitalize(cond)} with ${d.main.humidity}% humidity. High of ${Math.round(d.main.temp_max)}°, low of ${Math.round(d.main.temp_min)}°.`;

    const img = document.getElementById('heroIcon');
    img.src = `https://openweathermap.org/img/wn/${icon}@4x.png`;
    img.style.opacity = 1;

    // bg
    setHeroBg(icon);

    // metrics
    document.getElementById('mHumidity').textContent = d.main.humidity + '%';
    document.getElementById('mHumidityBar').style.width = d.main.humidity + '%';
    const ws = Math.round(unit === 'metric' ? d.wind.speed * 3.6 : d.wind.speed);
    document.getElementById('mWind').textContent = ws + (unit === 'metric' ? ' km/h' : ' mph');
    document.getElementById('mWindBar').style.width = Math.min(ws / 100 * 100, 100) + '%';
    const vis = Math.round(d.visibility / 1000);
    document.getElementById('mVisibility').textContent = vis + ' km';
    document.getElementById('mVisibilityBar').style.width = Math.min(vis / 10 * 100, 100) + '%';
    document.getElementById('mPressure').textContent = d.main.pressure + ' hPa';
    document.getElementById('mPressureBar').style.width = Math.min((d.main.pressure - 980) / 60 * 100, 100) + '%';
    document.getElementById('mFeels').textContent = feels + '°';
    document.getElementById('mFeelsBar').style.width = Math.min((feels + 20) / 80 * 100, 100) + '%';
    document.getElementById('mCloud').textContent = d.clouds.all + '%';
    document.getElementById('mCloudBar').style.width = d.clouds.all + '%';

    // sun/moon
    const sr = new Date(d.sys.sunrise * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const ss = new Date(d.sys.sunset * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    document.getElementById('smSun').textContent = sr + ' / ' + ss;
    document.getElementById('sunriseTime').textContent = sr;
    document.getElementById('sunsetTime').textContent = ss;
    animateArc('sunArc', 'sunDot', d.sys.sunrise, d.sys.sunset, '#FBBF24');
    document.getElementById('smMoon').textContent = 'N/A';
    document.getElementById('moonriseTime').textContent = '--';
    document.getElementById('moonsetTime').textContent = '--';
}

// ===== RENDER FORECAST =====
function renderForecast(data) {
    const body = document.getElementById('forecastBody');
    body.innerHTML = '';
    if (data === 'demo') return;
    const { fore } = data;
    let items = [];

    if (activeTab === 'hourly') {
        items = fore.list.slice(0, 10).map(f => ({
            time: new Date(f.dt * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
            icon: f.weather[0].icon,
            cond: capitalize(f.weather[0].description),
            temp: Math.round(f.main.temp),
            wind: Math.round(f.wind.speed * (unit === 'metric' ? 3.6 : 1)),
            humidity: f.main.humidity,
            isDaily: false
        }));
    } else {
        // Group by day
        const days = {};
        fore.list.forEach(f => {
            const d = new Date(f.dt * 1000).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            if (!days[d]) days[d] = [];
            days[d].push(f);
        });
        items = Object.entries(days).slice(0, 7).map(([day, arr]) => ({
            time: day,
            icon: arr[Math.floor(arr.length / 2)].weather[0].icon,
            cond: capitalize(arr[Math.floor(arr.length / 2)].weather[0].description),
            high: Math.round(Math.max(...arr.map(a => a.main.temp_max))),
            low: Math.round(Math.min(...arr.map(a => a.main.temp_min))),
            wind: Math.round(arr.reduce((s, a) => s + a.wind.speed, 0) / arr.length * (unit === 'metric' ? 3.6 : 1)),
            humidity: Math.round(arr.reduce((s, a) => s + a.main.humidity, 0) / arr.length),
            isDaily: true
        }));
    }

    items.forEach(item => {
        const el = document.createElement('div');
        el.className = 'forecast-item';
        el.innerHTML = `
      <img src="https://openweathermap.org/img/wn/${item.icon}.png" class="f-icon" alt="">
      <div class="f-time">${item.time}</div>
      <div class="f-cond">${item.cond}</div>
      ${item.isDaily
                ? `<div class="f-temp">${item.high}°<span style="color:var(--muted);font-size:11px;margin-left:4px">${item.low}°</span></div>`
                : `<div class="f-temp">${item.temp}°</div>`
            }
      <div class="f-detail">${item.wind}${unit === 'metric' ? 'km/h' : 'mph'} · ${item.humidity}%</div>
    `;
        body.appendChild(el);
    });
}

// ===== DEMO RENDER =====
function renderDemo() {
    const d = DEMO;
    document.getElementById('navLocation').textContent = d.city + ' (Demo)';
    document.getElementById('heroTemp').textContent = d.temp + (unit === 'metric' ? '°C' : '°F');
    document.getElementById('heroCondition').textContent = d.condition;
    document.getElementById('heroFeels').textContent = `Feels like ${d.feels}°`;
    document.getElementById('heroHumidity').textContent = d.humidity + '% humidity';
    document.getElementById('heroWind').textContent = d.wind + ' km/h wind';
    document.getElementById('heroDate').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    document.getElementById('heroSummary').textContent = `${d.condition} skies with ${d.humidity}% humidity. High of ${d.temp + 2}°, low of 25°.`;
    const img = document.getElementById('heroIcon');
    img.src = `https://openweathermap.org/img/wn/${d.icon}@4x.png`;
    img.style.opacity = 1;
    setHeroBg(d.icon);

    document.getElementById('mHumidity').textContent = d.humidity + '%';
    document.getElementById('mHumidityBar').style.width = d.humidity + '%';
    document.getElementById('mWind').textContent = d.wind + ' km/h';
    document.getElementById('mWindBar').style.width = Math.min(d.wind, 100) + '%';
    document.getElementById('mVisibility').textContent = d.visibility + ' km';
    document.getElementById('mVisibilityBar').style.width = Math.min(d.visibility / 10 * 100, 100) + '%';
    document.getElementById('mPressure').textContent = d.pressure + ' hPa';
    document.getElementById('mPressureBar').style.width = '60%';
    document.getElementById('mFeels').textContent = d.feels + '°';
    document.getElementById('mFeelsBar').style.width = '70%';
    document.getElementById('mCloud').textContent = d.cloud + '%';
    document.getElementById('mCloudBar').style.width = d.cloud + '%';

    document.getElementById('smSun').textContent = d.sunrise + ' / ' + d.sunset;
    document.getElementById('sunriseTime').textContent = d.sunrise;
    document.getElementById('sunsetTime').textContent = d.sunset;
    document.getElementById('smMoon').textContent = d.moonrise + ' / ' + d.moonset;
    document.getElementById('moonriseTime').textContent = d.moonrise;
    document.getElementById('moonsetTime').textContent = d.moonset;

    // forecast
    const body = document.getElementById('forecastBody');
    body.innerHTML = '';
    const items = activeTab === 'hourly' ? d.hourly : d.daily;
    items.forEach(item => {
        const el = document.createElement('div');
        el.className = 'forecast-item';
        el.innerHTML = `
      <img src="https://openweathermap.org/img/wn/${item.icon}.png" class="f-icon" alt="">
      <div class="f-time">${item.time}</div>
      <div class="f-cond">${item.cond}</div>
      ${activeTab === 'daily'
                ? `<div class="f-temp">${item.high}°<span style="color:var(--muted);font-size:11px;margin-left:4px">${item.low}°</span></div>`
                : `<div class="f-temp">${item.temp}°</div>`
            }
      <div class="f-detail">${item.wind} km/h · ${item.humidity}%</div>
    `;
        body.appendChild(el);
    });

    // cities demo
    d.cities.forEach((c, i) => {
        const el = document.getElementById('city-temp-' + i);
        const ic = document.getElementById('city-icon-' + i);
        if (el) el.textContent = c.temp + '°';
        if (ic) { ic.src = `https://openweathermap.org/img/wn/${c.icon}.png`; ic.style.opacity = 1; }
    });

    showLoading(false);
}

// ===== HELPERS =====
function setHeroBg(icon) {
    const bg = document.getElementById('heroBg');
    const main = icon.slice(0, -1);
    const map = {
        '01': 'weather-bg-clear', '02': 'weather-bg-clear', '03': 'weather-bg-clouds',
        '04': 'weather-bg-clouds', '09': 'weather-bg-rain', '10': 'weather-bg-rain',
        '11': 'weather-bg-storm', '13': 'weather-bg-snow', '50': 'weather-bg-mist'
    };
    bg.className = 'hero-card-bg ' + (map[main] || 'weather-bg-clouds');
}

function animateArc(arcId, dotId, sunriseTs, sunsetTs, color) {
    const now = Date.now() / 1000;
    const total = sunsetTs - sunriseTs;
    const elapsed = Math.max(0, Math.min(now - sunriseTs, total));
    const progress = elapsed / total;
    const arcLen = 283;
    const offset = arcLen - (progress * arcLen);
    const arc = document.getElementById(arcId);
    const dot = document.getElementById(dotId);
    if (!arc || !dot) return;
    arc.style.strokeDashoffset = offset;
    // dot position on arc
    const angle = Math.PI * progress;
    const cx = 10 + 180 * Math.cos(Math.PI - angle);
    const cy = 90 - 80 * Math.sin(angle);
    dot.setAttribute('cx', cx);
    dot.setAttribute('cy', cy);
}

function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    const icon = document.getElementById('themeIcon');
    icon.innerHTML = t === 'dark'
        ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>'
        : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>';
}

function applyUnit(u) {
    document.querySelectorAll('.unit-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.unit === u);
    });
}

function showLoading(v) {
    document.getElementById('loadingOverlay').classList.toggle('hidden', !v);
}

function showError(msg) {
    const t = document.getElementById('errorToast');
    t.textContent = '⚠ ' + msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 4000);
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
