import { Modal, Pressable, View, StyleSheet, Dimensions } from 'react-native';
import { GestureHandlerRootView, ScrollView } from 'react-native-gesture-handler';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { colors, radius, spacing } from '../../constants/theme';

const { width: screenWidth } = Dimensions.get('window');

type WeatherData = {
  locationName: string;
  temperature: number;
  rainProbability: number;
  aqi: number | null;
  condition: string;
};

type WeatherModalProps = {
  visible: boolean;
  onClose: () => void;
  weather: WeatherData | null;
};

function getWeatherIcon(condition: string): keyof typeof MaterialCommunityIcons.glyphMap {
  const lower = condition.toLowerCase();
  if (lower.includes('clear')) return 'weather-sunny';
  if (lower.includes('partly')) return 'weather-partly-cloudy';
  if (lower.includes('cloudy') || lower.includes('cloud')) return 'weather-cloudy';
  if (lower.includes('fog')) return 'weather-fog';
  if (lower.includes('drizzle')) return 'weather-rainy';
  if (lower.includes('rain') || lower.includes('shower')) return 'weather-pouring';
  if (lower.includes('snow')) return 'weather-snowy';
  if (lower.includes('thunder')) return 'weather-lightning-rainy';
  return 'weather-partly-cloudy';
}

function getAqiLabel(aqi: number | null): { label: string; color: string } {
  if (aqi === null) return { label: 'N/A', color: colors.mutedText };
  if (aqi <= 50) return { label: 'Good', color: colors.success };
  if (aqi <= 100) return { label: 'Moderate', color: colors.warning };
  if (aqi <= 150) return { label: 'Unhealthy (Sensitive)', color: '#FF8C00' };
  if (aqi <= 200) return { label: 'Unhealthy', color: colors.danger };
  return { label: 'Hazardous', color: '#8B0000' };
}

function getConditionGradient(condition: string): [string, string, string] {
  const lower = condition.toLowerCase();
  if (lower.includes('clear') || lower.includes('sunny'))
    return ['#1a237e', '#0d47a1', colors.background];
  if (lower.includes('cloud') || lower.includes('partly'))
    return ['#263238', '#37474f', colors.background];
  if (lower.includes('rain') || lower.includes('shower') || lower.includes('drizzle'))
    return ['#1a237e', '#1b3a5c', colors.background];
  if (lower.includes('snow'))
    return ['#37474f', '#546e7a', colors.background];
  if (lower.includes('thunder'))
    return ['#1a1a2e', '#16213e', colors.background];
  if (lower.includes('fog'))
    return ['#2c3e50', '#34495e', colors.background];
  return ['#1a237e', '#0d47a1', colors.background];
}

function ArcGauge({ value, max, size, color, label }: {
  value: number;
  max: number;
  size: number;
  color: string;
  label: string;
}) {
  const strokeWidth = 6;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const progress = Math.min(value / max, 1);
  const offset = circumference * (1 - progress);

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="transparent"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.gaugeLabel}>
        <Text style={[styles.gaugeValue, { color }]}>{value}</Text>
        <Text style={styles.gaugeUnit}>{label}</Text>
      </View>
    </View>
  );
}

export function WeatherModal({ visible, onClose, weather }: WeatherModalProps) {
  if (!weather) return null;

  const aqiInfo = getAqiLabel(weather.aqi);
  const gradientColors = getConditionGradient(weather.condition);
  const iconName = getWeatherIcon(weather.condition);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
            {/* Background gradient based on condition */}
            <LinearGradient
              colors={gradientColors}
              locations={[0, 0.4, 1]}
              style={styles.bgGradient}
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.headerLeft}>
                  <MaterialCommunityIcons name="map-marker" size={14} color={colors.primary} />
                  <Text style={styles.locationText} numberOfLines={1}>
                    {weather.locationName}
                  </Text>
                </View>
                <Pressable onPress={onClose} style={styles.closeBtn}>
                  <MaterialCommunityIcons name="close" size={22} color={colors.text} />
                </Pressable>
              </View>

              {/* Main Temperature Display */}
              <View style={styles.tempSection}>
                <MaterialCommunityIcons
                  name={iconName}
                  size={64}
                  color={colors.primary}
                  style={styles.weatherIcon}
                />
                <Text style={styles.tempText}>{Math.round(weather.temperature)}°</Text>
                <Text style={styles.conditionText}>{weather.condition}</Text>
                <Text style={styles.celsiusLabel}>Celsius</Text>
              </View>

              {/* Gauge Cards Row */}
              <View style={styles.gaugesRow}>
                <View style={styles.gaugeCard}>
                  <ArcGauge
                    value={Math.round(weather.rainProbability)}
                    max={100}
                    size={72}
                    color={colors.secondary}
                    label="%"
                  />
                  <Text style={styles.gaugeCardLabel}>Rain Chance</Text>
                </View>

                <View style={styles.gaugeCard}>
                  <ArcGauge
                    value={weather.aqi ?? 0}
                    max={300}
                    size={72}
                    color={aqiInfo.color}
                    label="AQI"
                  />
                  <Text style={styles.gaugeCardLabel}>Air Quality</Text>
                </View>
              </View>

              {/* Detail Cards */}
              <View style={styles.detailsGrid}>
                <View style={styles.detailCard}>
                  <View style={styles.detailCardHeader}>
                    <MaterialCommunityIcons name="water-percent" size={18} color={colors.secondary} />
                    <Text style={styles.detailCardTitle}>Precipitation</Text>
                  </View>
                  <Text style={styles.detailCardValue}>
                    {Math.round(weather.rainProbability)}%
                  </Text>
                  <Text style={styles.detailCardDesc}>
                    {weather.rainProbability > 60
                      ? 'High chance — carry an umbrella'
                      : weather.rainProbability > 30
                      ? 'Moderate chance of rain'
                      : 'Low chance of rain today'}
                  </Text>
                </View>

                <View style={styles.detailCard}>
                  <View style={styles.detailCardHeader}>
                    <MaterialCommunityIcons name="leaf" size={18} color={aqiInfo.color} />
                    <Text style={styles.detailCardTitle}>Air Quality</Text>
                  </View>
                  <Text style={[styles.detailCardValue, { color: aqiInfo.color }]}>
                    {weather.aqi ?? '--'}
                  </Text>
                  <Text style={styles.detailCardDesc}>{aqiInfo.label}</Text>
                </View>
              </View>

              {/* Recommendation Card */}
              <View style={styles.recommendationCard}>
                <MaterialCommunityIcons
                  name="lightbulb-outline"
                  size={20}
                  color={colors.warning}
                />
                <Text style={styles.recommendationText}>
                  {getRecommendation(weather)}
                </Text>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

function getRecommendation(weather: WeatherData): string {
  if (weather.aqi !== null && weather.aqi > 150)
    return 'Air quality is poor. Consider indoor workouts today.';
  if (weather.rainProbability > 60)
    return 'Rain expected — great day for an indoor session or carry rain gear.';
  if (weather.temperature > 35)
    return 'It\'s hot outside. Stay hydrated and avoid midday sun.';
  if (weather.temperature < 5)
    return 'Cold weather — warm up well before outdoor activity.';
  if (weather.condition.toLowerCase().includes('clear'))
    return 'Perfect conditions for an outdoor workout or walk!';
  return 'Decent weather — a good day to move and stay active.';
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '88%',
    minHeight: '60%',
    overflow: 'hidden',
  },
  bgGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 260,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl + 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  locationText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
    flex: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tempSection: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: 4,
  },
  weatherIcon: {
    marginBottom: spacing.sm,
    opacity: 0.9,
  },
  tempText: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 72,
    lineHeight: 80,
    includeFontPadding: false,
  },
  conditionText: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 18,
    opacity: 0.9,
  },
  celsiusLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    marginTop: 2,
  },
  gaugesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: spacing.lg,
    gap: spacing.md,
  },
  gaugeCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  gaugeLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeValue: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 20,
  },
  gaugeUnit: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 9,
    color: colors.mutedText,
  },
  gaugeCardLabel: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
    marginTop: spacing.sm,
  },
  detailsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  detailCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 6,
  },
  detailCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailCardTitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
  },
  detailCardValue: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
  },
  detailCardDesc: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
    lineHeight: 15,
  },
  recommendationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.15)',
  },
  recommendationText: {
    flex: 1,
    color: colors.text,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    lineHeight: 18,
    opacity: 0.9,
  },
});
