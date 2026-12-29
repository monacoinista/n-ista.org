/**
 * にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)
 * 太陽光採掘室テレメトリ取得スクリプト
 *
 * 使い方:
 *   node scripts/update-mining-status.js
 *
 * 任意の環境変数:
 *   VIPPOOL_API_KEY - 設定時のみ VIP Pool の getuserstatus から実測ハッシュレートを取得
 *                     (APIキー自体は絶対にJSONやログへ出力しません)
 */

const fs = require("fs");
const path = require("path");

const SITE_ROOT = path.resolve(__dirname, "..");
const OUT_PATH = path.join(SITE_ROOT, "data", "mining-status.json");

const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=35.4437&longitude=139.6380&current=is_day,shortwave_radiation,weather_code&daily=weather_code,sunshine_duration&forecast_days=1&timezone=Asia%2FTokyo";
const VIPPOOL_PUBLIC_URL = "https://vippool.net/index.php?page=api&action=public";

function weatherLabelFromCode(code) {
  const c = Number(code);
  if (c === 0) return "快晴";
  if (c === 1) return "晴れ";
  if (c === 2) return "薄曇り";
  if (c === 3) return "曇り";
  if (c === 45 || c === 48) return "霧";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "雨";
  if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return "雪";
  if (c >= 95 && c <= 99) return "雷雨";
  return "晴れ";
}

function getJstParts(date) {
  const jst = new Date(date.getTime() + 9 * 3600 * 1000);
  const yyyy = jst.getUTCFullYear();
  const mm = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(jst.getUTCDate()).padStart(2, "0");
  const hh = String(jst.getUTCHours()).padStart(2, "0");
  const mi = String(jst.getUTCMinutes()).padStart(2, "0");
  const ss = String(jst.getUTCSeconds()).padStart(2, "0");
  return {
    iso: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+09:00`,
    minutes: jst.getUTCHours() * 60 + jst.getUTCMinutes(),
  };
}

async function fetchJson(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const text = await res.text();
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const now = new Date();
  const jst = getJstParts(now);
  const apiKey = String(process.env.VIPPOOL_API_KEY || "").trim();

  const tasks = [
    fetchJson(OPEN_METEO_URL).catch((err) => {
      console.warn(`Open-Meteo fetch failed: ${err.message}`);
      return null;
    }),
    fetchJson(VIPPOOL_PUBLIC_URL).catch((err) => {
      console.warn(`VIP Pool public fetch failed: ${err.message}`);
      return null;
    }),
  ];

  if (apiKey) {
    const userUrl = `https://vippool.net/index.php?page=api&action=getuserstatus&api_key=${encodeURIComponent(apiKey)}`;
    tasks.push(
      fetchJson(userUrl).catch(() => {
        // Avoid logging URL or anything that could expose credentials
        console.warn("VIP Pool user status fetch failed.");
        return null;
      })
    );
  }

  const [meteo, poolPublic, userStatus] = await Promise.all(tasks);

  let weather = {
    label: "取得中",
    radiationWm2: null,
    isDay: jst.minutes >= 360 && jst.minutes <= 1050,
  };
  let dailyCode = 0;
  let sunshineHours = 0;
  let currentCode = 0;

  if (meteo && meteo.current) {
    currentCode = Number(meteo.current.weather_code ?? 0);
    const rad = Number(meteo.current.shortwave_radiation ?? 0);
    const isDay = Number(meteo.current.is_day ?? 0) === 1;
    dailyCode = Number(meteo.daily?.weather_code?.[0] ?? currentCode);
    const sunSec = Number(meteo.daily?.sunshine_duration?.[0] ?? 0);
    sunshineHours = sunSec / 3600;
    weather = {
      label: weatherLabelFromCode(currentCode),
      radiationWm2: Number.isFinite(rad) ? Math.round(rad) : null,
      isDay,
    };
  }

  const pool = poolPublic
    ? {
        name: String(poolPublic.pool_name || "VIP Pool"),
        hashrateGhs: Number.isFinite(Number(poolPublic.hashrate))
          ? Math.round((Number(poolPublic.hashrate) / 1e6) * 100) / 100
          : null,
        workers: Number.isFinite(Number(poolPublic.workers)) ? Number(poolPublic.workers) : null,
        networkHashrateGhs: Number.isFinite(Number(poolPublic.network_hashrate))
          ? Math.round((Number(poolPublic.network_hashrate) / 1e9) * 100) / 100
          : null,
        lastBlock: Number.isFinite(Number(poolPublic.last_block)) ? Number(poolPublic.last_block) : null,
      }
    : null;

  const userData = userStatus && userStatus.getuserstatus ? userStatus.getuserstatus.data : userStatus?.data;
  const rawHashrateKh = userData && userData.hashrate !== undefined ? Number(userData.hashrate) : NaN;

  let mode = "weather-fallback";
  let state = "standby";
  let active = false;
  let hashrateMhs = null;

  const inSolarWindow = jst.minutes >= 360 && jst.minutes <= 930; // 06:00 - 15:30 JST

  if (Number.isFinite(rawHashrateKh) && rawHashrateKh >= 0) {
    mode = "worker";
    hashrateMhs = Math.round((rawHashrateKh / 1000) * 10) / 10;
    if (hashrateMhs > 0) {
      state = "online";
      active = true;
    } else if (!inSolarWindow || !weather.isDay) {
      state = "night";
      active = false;
    } else {
      state = "standby";
      active = false;
    }
  } else {
    const rad = Number(weather.radiationWm2 ?? 0);
    if (!inSolarWindow) {
      state = "night";
      active = false;
    } else if (jst.minutes < 540) {
      // 06:00 - 08:59 JST: sunny forecast check
      const isSunnyMorning = meteo && dailyCode <= 2 && sunshineHours >= 5.0 && currentCode <= 2;
      state = isSunnyMorning ? "online" : "standby";
      active = isSunnyMorning;
    } else {
      // 09:00 - 15:30 JST: live radiation check
      const clearEnough = currentCode <= 2 || rad >= 350;
      const isSolarOnline = meteo && weather.isDay && clearEnough && rad >= 200;
      state = isSolarOnline ? "online" : "standby";
      active = isSolarOnline;
    }
  }

  const payload = {
    updatedAt: jst.iso,
    state,
    mode,
    worker: {
      active,
      hashrateMhs,
    },
    weather,
    pool,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(
    `Updated data/mining-status.json: state=${state}, mode=${mode}, hashrateMhs=${hashrateMhs}, weather=${weather.label} (${weather.radiationWm2}W/m2)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
