"use strict";

const API_KEY = "0e3097119054e69766620ba0c8bc14aa";
const WEATHER_BASE = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_BASE = "https://api.openweathermap.org/data/2.5/forecast";
const ICON_BASE = "https://openweathermap.org/img/wn";

const el = {
  body: document.body,
  searchForm: document.getElementById("searchForm"),
  cityInput: document.getElementById("cityInput"),
  locationBtn: document.getElementById("locationBtn"),
  themeToggle: document.getElementById("themeToggle"),
  loader: document.getElementById("loader"),
  errorMessage: document.getElementById("errorMessage"),
  cityName: document.getElementById("cityName"),
  dateTime: document.getElementById("dateTime"),
  weatherDescription: document.getElementById("weatherDescription"),
  weatherIcon: document.getElementById("weatherIcon"),
  temperature: document.getElementById("temperature"),
  feelsLike: document.getElementById("feelsLike"),
  humidity: document.getElementById("humidity"),
  windSpeed: document.getElementById("windSpeed"),
  visibility: document.getElementById("visibility"),
  pressure: document.getElementById("pressure"),
  forecastGrid: document.getElementById("forecastGrid")
};

let currentTimezoneOffset = 0;
let timeTicker = null;

function setLoading(isLoading) {
  el.loader.classList.toggle("hidden", !isLoading);
}

function setError(message = "") {
  if (!message) {
    el.errorMessage.textContent = "";
    el.errorMessage.classList.add("hidden");
    return;
  }

  el.errorMessage.textContent = message;
  el.errorMessage.classList.remove("hidden");
}

function isApiKeyConfigured() {
  return API_KEY && API_KEY !== "YOUR_OPENWEATHERMAP_API_KEY";
}

function toLocalDate(timestampSec, timezoneOffsetSec) {
  return new Date((timestampSec + timezoneOffsetSec) * 1000);
}

function formatFullDateTime(timestampSec, timezoneOffsetSec) {
  const date = toLocalDate(timestampSec, timezoneOffsetSec);
  const datePart = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(date);

  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);

  return `${datePart} • ${timePart}`;
}

function conditionToClass(condition = "") {
  const key = condition.toLowerCase();
  if (["clear"].includes(key)) return "weather-clear";
  if (["clouds"].includes(key)) return "weather-clouds";
  if (["rain"].includes(key)) return "weather-rain";
  if (["drizzle"].includes(key)) return "weather-drizzle";
  if (["thunderstorm"].includes(key)) return "weather-thunderstorm";
  if (["snow"].includes(key)) return "weather-snow";
  if (["mist", "haze", "fog", "smoke"].includes(key)) return "weather-mist";
  return "weather-default";
}

function updateBackground(condition) {
  el.body.classList.remove(
    "weather-default",
    "weather-clear",
    "weather-clouds",
    "weather-rain",
    "weather-drizzle",
    "weather-thunderstorm",
    "weather-snow",
    "weather-mist"
  );
  el.body.classList.add(conditionToClass(condition));
}

function renderCurrentWeather(data) {
  const weather = data.weather?.[0] || {};
  currentTimezoneOffset = data.timezone || 0;

  el.cityName.textContent = `${data.name}, ${data.sys?.country || ""}`;
  el.weatherDescription.textContent = weather.description || "--";
  el.temperature.textContent = `${Math.round(data.main?.temp ?? 0)}°C`;
  el.feelsLike.textContent = `Feels like ${Math.round(data.main?.feels_like ?? 0)}°C`;
  el.humidity.textContent = `${data.main?.humidity ?? "--"}%`;
  el.windSpeed.textContent = `${(data.wind?.speed ?? 0).toFixed(1)} m/s`;
  el.visibility.textContent = `${((data.visibility ?? 0) / 1000).toFixed(1)} km`;
  el.pressure.textContent = `${data.main?.pressure ?? "--"} hPa`;

  if (weather.icon) {
    el.weatherIcon.src = `${ICON_BASE}/${weather.icon}@2x.png`;
    el.weatherIcon.alt = weather.main ? `${weather.main} icon` : "Weather icon";
    el.weatherIcon.classList.remove("hidden");
  }

  const nowUnix = Math.floor(Date.now() / 1000);
  el.dateTime.textContent = formatFullDateTime(nowUnix, currentTimezoneOffset);

  if (timeTicker) {
    clearInterval(timeTicker);
  }
  timeTicker = setInterval(() => {
    const liveUnix = Math.floor(Date.now() / 1000);
    el.dateTime.textContent = formatFullDateTime(liveUnix, currentTimezoneOffset);
  }, 60000);

  updateBackground(weather.main || "default");
}

function renderForecast(data) {
  const list = Array.isArray(data.list) ? data.list : [];
  const dailyMap = new Map();

  for (const item of list) {
    const itemDate = toLocalDate(item.dt, data.city?.timezone || 0);
    const hour = itemDate.getUTCHours();
    const dayKey = itemDate.toISOString().slice(0, 10);

    if (!dailyMap.has(dayKey) && hour >= 11 && hour <= 14) {
      dailyMap.set(dayKey, item);
    }

    if (dailyMap.size >= 5) {
      break;
    }
  }

  if (dailyMap.size < 5) {
    for (const item of list) {
      const itemDate = toLocalDate(item.dt, data.city?.timezone || 0);
      const dayKey = itemDate.toISOString().slice(0, 10);
      if (!dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, item);
      }
      if (dailyMap.size >= 5) {
        break;
      }
    }
  }

  el.forecastGrid.innerHTML = "";

  for (const item of Array.from(dailyMap.values()).slice(0, 5)) {
    const date = toLocalDate(item.dt, data.city?.timezone || 0);
    const day = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
    const icon = item.weather?.[0]?.icon || "01d";
    const desc = item.weather?.[0]?.main || "Weather";
    const temp = Math.round(item.main?.temp ?? 0);

    const card = document.createElement("article");
    card.className = "forecast-card";
    card.innerHTML = `
      <p class="forecast-day">${day}</p>
      <img src="${ICON_BASE}/${icon}.png" alt="${desc}" />
      <p>${temp}°C</p>
      <p class="muted small">${desc}</p>
    `;
    el.forecastGrid.appendChild(card);
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error("City not found. Try another location.");
    }
    throw new Error("Unable to fetch weather right now.");
  }
  return res.json();
}

async function loadWeatherByCity(city) {
  const safeCity = city.trim();
  if (!safeCity) return;

  if (!isApiKeyConfigured()) {
    setError("Set a valid OpenWeatherMap API key in app.js first.");
    return;
  }

  setError("");
  setLoading(true);

  try {
    const currentUrl = `${WEATHER_BASE}?q=${encodeURIComponent(safeCity)}&appid=${API_KEY}&units=metric`;
    const current = await fetchJson(currentUrl);

    const forecastUrl = `${FORECAST_BASE}?lat=${current.coord.lat}&lon=${current.coord.lon}&appid=${API_KEY}&units=metric`;
    const forecast = await fetchJson(forecastUrl);

    renderCurrentWeather(current);
    renderForecast(forecast);
  } catch (error) {
    setError(error.message || "Unexpected error occurred.");
  } finally {
    setLoading(false);
  }
}

async function loadWeatherByCoords(lat, lon) {
  if (!isApiKeyConfigured()) {
    setError("Set a valid OpenWeatherMap API key in app.js first.");
    return;
  }

  setError("");
  setLoading(true);

  try {
    const currentUrl = `${WEATHER_BASE}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
    const current = await fetchJson(currentUrl);

    const forecastUrl = `${FORECAST_BASE}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
    const forecast = await fetchJson(forecastUrl);

    renderCurrentWeather(current);
    renderForecast(forecast);
    el.cityInput.value = current.name || "";
  } catch (error) {
    setError(error.message || "Unable to fetch your location weather.");
  } finally {
    setLoading(false);
  }
}

function requestLocationWeather() {
  if (!navigator.geolocation) {
    setError("Geolocation is not supported in this browser.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      loadWeatherByCoords(position.coords.latitude, position.coords.longitude);
    },
    () => {
      setError("Location access denied. Search for a city instead.");
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 600000
    }
  );
}

function applySavedTheme() {
  const saved = localStorage.getItem("weather-theme");
  if (saved === "dark") {
    document.body.classList.add("theme-dark");
    el.themeToggle.innerHTML = '<i class="ri-moon-clear-line"></i>';
  }
}

function toggleTheme() {
  document.body.classList.toggle("theme-dark");
  const darkOn = document.body.classList.contains("theme-dark");
  localStorage.setItem("weather-theme", darkOn ? "dark" : "light");
  el.themeToggle.innerHTML = darkOn
    ? '<i class="ri-moon-clear-line"></i>'
    : '<i class="ri-sun-line"></i>';
}

function bindEvents() {
  el.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadWeatherByCity(el.cityInput.value);
  });

  el.locationBtn.addEventListener("click", requestLocationWeather);
  el.themeToggle.addEventListener("click", toggleTheme);
}

function init() {
  applySavedTheme();
  bindEvents();

  if (isApiKeyConfigured()) {
    loadWeatherByCity("New York");
  } else {
    setError("Set a valid OpenWeatherMap API key in app.js first.");
  }
}

init();
