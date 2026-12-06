const API_BASE = "https://api.open-meteo.com/v1/forecast";
const GEO_BASE = "https://geocoding-api.open-meteo.com/v1/search";

const el = (id) => document.getElementById(id);
let currentUnit = "C";
let currentWeather = null;
let currentLocation = { latitude: 30.0444, longitude: 31.2357, name: "القاهرة", country: "مصر", timezone: "Africa/Cairo" };

const weatherCodes = {
  0: ["سماء صافية", "☀️", "clear"],
  1: ["غالباً صافٍ", "🌤️", "clear"],
  2: ["غائم جزئياً", "⛅", "cloud"],
  3: ["غائم", "☁️", "cloud"],
  45: ["ضباب", "🌫️", "cloud"],
  48: ["ضباب متجمد", "🌫️", "cloud"],
  51: ["رذاذ خفيف", "🌦️", "rain"],
  53: ["رذاذ متوسط", "🌦️", "rain"],
  55: ["رذاذ كثيف", "🌧️", "rain"],
  56: ["رذاذ متجمد خفيف", "🌧️", "snow"],
  57: ["رذاذ متجمد كثيف", "🌧️", "snow"],
  61: ["مطر خفيف", "🌦️", "rain"],
  63: ["مطر متوسط", "🌧️", "rain"],
  65: ["مطر غزير", "🌧️", "rain"],
  66: ["مطر متجمد خفيف", "🌧️", "snow"],
  67: ["مطر متجمد غزير", "🌧️", "snow"],
  71: ["ثلوج خفيفة", "🌨️", "snow"],
  73: ["ثلوج متوسطة", "❄️", "snow"],
  75: ["ثلوج كثيفة", "❄️", "snow"],
  77: ["حبيبات ثلجية", "❄️", "snow"],
  80: ["زخات مطر خفيفة", "🌦️", "rain"],
  81: ["زخات مطر متوسطة", "🌧️", "rain"],
  82: ["زخات مطر قوية", "⛈️", "rain"],
  85: ["زخات ثلجية", "🌨️", "snow"],
  86: ["زخات ثلجية قوية", "❄️", "snow"],
  95: ["عاصفة رعدية", "⛈️", "rain"],
  96: ["عاصفة رعدية وبَرَد", "⛈️", "rain"],
  99: ["عاصفة رعدية قوية", "⛈️", "rain"]
};

function weatherInfo(code) {
  return weatherCodes[code] || ["حالة جوية غير محددة", "🌤️", "clear"];
}

function toDisplayTemp(value) {
  return currentUnit === "C" ? Math.round(value) : Math.round((value * 9 / 5) + 32);
}

function formatTime(value) {
  if (!value) return "--:--";
  return value.slice(11, 16);
}

function setStatus(message, isError = false) {
  el("statusMessage").textContent = message;
  el("statusMessage").classList.toggle("error", isError);
}

function dayName(dateString, index) {
  if (index === 0) return "اليوم";
  if (index === 1) return "غداً";
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat("ar-EG", { weekday: "short" }).format(date);
}

async function loadWeather(location) {
  setStatus("جاري الاتصال بمصدر بيانات الطقس...");
  el("searchButton").disabled = true;
  try {
    const params = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m",
      hourly: "temperature_2m",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max",
      timezone: location.timezone || "auto",
      forecast_days: "7"
    });
    const response = await fetch(`${API_BASE}?${params}`);
    if (!response.ok) throw new Error("تعذر الحصول على بيانات الطقس.");
    const data = await response.json();
    currentWeather = data;
    currentLocation = location;
    renderWeather(data, location);
    setStatus(`تم تحديث البيانات الآن · ${location.country || "الموقع المحدد"}`);
  } catch (error) {
    setStatus("لم نتمكن من تحميل الطقس. تأكد من اتصال الإنترنت وحاول مرة أخرى.", true);
    el("forecastList").innerHTML = '<div class="forecast-loading">تعذر تحميل التوقعات حالياً.</div>';
  } finally {
    el("searchButton").disabled = false;
  }
}

function renderWeather(data, location) {
  const current = data.current;
  const info = weatherInfo(current.weather_code);
  const dayIndex = data.daily.time.indexOf(current.time.slice(0, 10));
  const sunrise = dayIndex >= 0 ? data.daily.sunrise[dayIndex] : data.daily.sunrise[0];
  const sunset = dayIndex >= 0 ? data.daily.sunset[dayIndex] : data.daily.sunset[0];

  el("cityName").textContent = location.name;
  el("dateText").textContent = new Intl.DateTimeFormat("ar-EG", {
    weekday: "long", day: "numeric", month: "long"
  }).format(new Date(`${current.time.slice(0,10)}T12:00:00`));
  el("weatherIcon").textContent = info[1];
  el("temperature").textContent = toDisplayTemp(current.temperature_2m);
  el("degree").textContent = currentUnit === "C" ? "°" : "°";
  el("condition").textContent = info[0];
  el("feelsLike").textContent = `${toDisplayTemp(current.apparent_temperature)}°${currentUnit}`;
  el("humidity").textContent = `${current.relative_humidity_2m}%`;
  el("wind").textContent = `${Math.round(current.wind_speed_10m)} كم/س`;
  el("pressure").textContent = `${Math.round(current.surface_pressure)} hPa`;
  const uv = dayIndex >= 0 ? data.daily.uv_index_max[dayIndex] : data.daily.uv_index_max[0];
  el("uv").textContent = uv == null ? "--" : uv.toFixed(1);
  el("sunrise").textContent = formatTime(sunrise);
  el("sunset").textContent = formatTime(sunset);

  document.body.classList.remove("theme-clear", "theme-rain", "theme-cloud", "theme-snow", "theme-night");
  const theme = current.is_day === 0 ? "night" : info[2];
  document.body.classList.add(`theme-${theme}`);
  renderForecast(data.daily);
}

function renderForecast(daily) {
  el("forecastList").innerHTML = daily.time.map((date, index) => {
    const info = weatherInfo(daily.weather_code[index]);
    const max = toDisplayTemp(daily.temperature_2m_max[index]);
    const min = toDisplayTemp(daily.temperature_2m_min[index]);
    return `<div class="forecast-day">
      <span class="day-name">${dayName(date, index)}</span>
      <span class="day-icon" aria-hidden="true">${info[1]}</span>
      <span class="max">${max}°</span><span class="min">${min}°</span>
    </div>`;
  }).join("");
}

async function searchCity(city) {
  if (!city.trim()) {
    setStatus("اكتب اسم مدينة للبحث عنها.", true);
    return;
  }
  setStatus("جاري البحث عن المدينة...");
  try {
    const params = new URLSearchParams({ name: city.trim(), count: "1", language: "ar", format: "json" });
    const response = await fetch(`${GEO_BASE}?${params}`);
    if (!response.ok) throw new Error("فشل البحث عن المدينة.");
    const result = await response.json();
    if (!result.results || result.results.length === 0) {
      setStatus("لم نعثر على هذه المدينة. جرّب كتابتها بالإنجليزية.", true);
      return;
    }
    const place = result.results[0];
    await loadWeather({
      latitude: place.latitude,
      longitude: place.longitude,
      name: place.name,
      country: place.country,
      timezone: place.timezone
    });
  } catch (error) {
    setStatus("حدث خطأ أثناء البحث. حاول مرة أخرى.", true);
  }
}

el("searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  searchCity(el("cityInput").value);
});

el("locationButton").addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("المتصفح لا يدعم تحديد الموقع. استخدم البحث عن المدينة.", true);
    return;
  }
  setStatus("ننتظر موافقتك على تحديد الموقع...");
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      await loadWeather({ latitude, longitude, name: "موقعي الحالي", country: "موقعك", timezone: "auto" });
    },
    () => setStatus("لم نتمكن من تحديد موقعك. يمكنك البحث عن المدينة يدوياً.", true),
    { timeout: 10000 }
  );
});

el("unitToggle").addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  el("unitToggle").innerHTML = currentUnit === "C" ? '°C <span>／ °F</span>' : '°F <span>／ °C</span>';
  if (currentWeather) renderWeather(currentWeather, currentLocation);
});

loadWeather(currentLocation);
