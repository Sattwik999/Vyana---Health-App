import * as Location from 'expo-location';

type WeatherSummary = {
  locationName: string;
  temperature: number;
  rainProbability: number;
  aqi: number | null;
  condition: string;
};

type OpenMeteoWeatherResponse = {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
  hourly?: {
    time: string[];
    precipitation_probability?: number[];
  };
};

type OpenMeteoAirQualityResponse = {
  current?: {
    us_aqi?: number;
  };
};

type OpenMeteoReverseGeocodeResponse = {
  results?: Array<{
    name?: string;
    admin1?: string;
    country?: string;
  }>;
};

const weatherConditionByCode: Record<number, string> = {
  0: 'Clear',
  1: 'Mostly clear',
  2: 'Partly cloudy',
  3: 'Cloudy',
  45: 'Fog',
  48: 'Fog',
  51: 'Drizzle',
  53: 'Drizzle',
  55: 'Drizzle',
  61: 'Rain',
  63: 'Rain',
  65: 'Heavy rain',
  71: 'Snow',
  73: 'Snow',
  75: 'Heavy snow',
  80: 'Showers',
  81: 'Showers',
  82: 'Heavy showers',
  95: 'Thunderstorm',
};

export async function getDashboardWeather(): Promise<WeatherSummary | null> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      return null;
    }

    const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
    const { latitude, longitude } = location.coords;

    const [weatherResponse, airQualityResponse, reverseResponse] = await Promise.all([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&hourly=precipitation_probability&timezone=auto`,
      ),
      fetch(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=us_aqi&timezone=auto`,
      ),
      fetch(
        `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&count=1&language=en&format=json`,
      ),
    ]);

    const weatherJson = (await weatherResponse.json()) as OpenMeteoWeatherResponse;
    const airQualityJson = (await airQualityResponse.json()) as OpenMeteoAirQualityResponse;
    const reverseJson = (await reverseResponse.json()) as OpenMeteoReverseGeocodeResponse;

    const city = reverseJson.results?.[0];
    const locationName = [city?.name, city?.admin1].filter(Boolean).join(', ') || city?.country || 'Local Area';

    const currentTimeKey = weatherJson.hourly?.time?.[0];
    const rainProbability = weatherJson.hourly?.precipitation_probability?.[0] ?? 0;

    return {
      locationName,
      temperature: weatherJson.current?.temperature_2m ?? 0,
      rainProbability: currentTimeKey ? rainProbability : 0,
      aqi: airQualityJson.current?.us_aqi ?? null,
      condition: weatherConditionByCode[weatherJson.current?.weather_code ?? -1] ?? 'Weather',
    };
  } catch {
    return null;
  }
}
