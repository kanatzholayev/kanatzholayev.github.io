// Where the sun or the moon stands over Astana.

const LATITUDE = 51.17, LONGITUDE = 71.45;
// Kazakhstan has kept UTC+5 all year since March 2024. Older browsers still believe in +6, so no Intl here.
const OFFSET = 5 * 60;
const DAY = 1440;
const sin = degrees => Math.sin(degrees * Math.PI / 180);
const cos = degrees => Math.cos(degrees * Math.PI / 180);

// Minutes after local midnight. See https://en.wikipedia.org/wiki/Sunrise_equation
function sunTimes(date) {
  const day = Math.floor((date.getTime() / 60000 + OFFSET) / DAY) - 10957;
  const noon = day - LONGITUDE / 360;
  const anomaly = 357.5291 + 0.98560028 * noon;
  const center = 1.9148 * sin(anomaly) + 0.02 * sin(2 * anomaly) + 0.0003 * sin(3 * anomaly);
  const longitude = anomaly + center + 180 + 102.9372;
  const transit = DAY / 2 - LONGITUDE * 4 + OFFSET + DAY * (0.0053 * sin(anomaly) - 0.0069 * sin(2 * longitude));
  const tilt = sin(longitude) * sin(23.4397);
  const angle = Math.acos((sin(-0.833) - sin(LATITUDE) * tilt) / (cos(LATITUDE) * Math.sqrt(1 - tilt * tilt)));
  const half = angle * 180 / Math.PI * 4;
  return { sunrise: transit - half, sunset: transit + half };
}

// `progress` runs from 0 to 1 between rising and setting, for the sun by day and for the moon by night.
export function skyAt(date) {
  const now = (date.getTime() / 60000 + OFFSET) % DAY;
  const { sunrise, sunset } = sunTimes(date);
  const day = now >= sunrise && now < sunset;
  const progress = day
    ? (now - sunrise) / (sunset - sunrise)
    : ((now - sunset + DAY) % DAY) / (DAY - sunset + sunrise);
  return { now, day, progress };
}

export function clock(minutes) {
  const whole = Math.floor(minutes);
  return [whole / 60, whole % 60].map(part => String(Math.floor(part)).padStart(2, "0")).join(":");
}
