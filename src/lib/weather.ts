/** Wettervorhersage für die Morgenpost über Open-Meteo (kostenlos, ohne Schlüssel, keine Gästedaten).
 *  Liefert heute und die nächsten Tage; ältere oder zu ferne Daten gibt es nicht. */
import { useEffect, useState } from 'react';
import type { WeatherDay } from '../domain/morning';

const cache = new Map<string, Promise<WeatherDay[]>>();

export function loadForecast(lat: number, lon: number): Promise<WeatherDay[]> {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)},${new Date().toDateString()}`;
  if (!cache.has(key)) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FRome&forecast_days=16`;
    cache.set(key, fetch(url).then(r => { if (!r.ok) throw new Error('Wetter nicht erreichbar'); return r.json(); }).then(j =>
      (j.daily?.time ?? []).map((date: string, i: number) => ({ date, code: j.daily.weather_code[i], min: j.daily.temperature_2m_min[i], max: j.daily.temperature_2m_max[i] }))
    ).catch(e => { cache.delete(key); throw e; }));
  }
  return cache.get(key)!;
}

/** Vorhersage ab `date` (dieser Tag + 3 weitere); null = lädt, [] = nicht verfügbar */
export function useForecast(lat: number, lon: number, date: string): WeatherDay[] | null {
  const [days, setDays] = useState<WeatherDay[] | null>(null);
  useEffect(() => {
    let alive = true;
    setDays(null);
    loadForecast(lat, lon).then(all => { if (alive) setDays(all.filter(x => x.date >= date).slice(0, 4)); }).catch(() => { if (alive) setDays([]); });
    return () => { alive = false; };
  }, [lat, lon, date]);
  return days?.length && days[0].date === date ? days : days === null ? null : [];
}
