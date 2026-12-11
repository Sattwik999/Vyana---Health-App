// import { StyleSheet, View } from 'react-native';
// import { Card, Text } from 'react-native-paper';
// import { BlurView } from 'expo-blur';
// import Svg, { Circle } from 'react-native-svg';

// import { colors, radius, spacing } from '../constants/theme';

// type MetricCardProps = {
//   title: string;
//   value: string;
//   subtitle: string;
//   accent?: string;
//   footer?: string;
//   progress?: number; // 0..1
// };

// export function MetricCard({ title, value, subtitle, accent = colors.primary, footer, progress }: MetricCardProps) {
//   return (
//     <Card style={styles.card} mode="contained">
//       <BlurView intensity={14} tint="dark" style={styles.glass}>
//         <View style={styles.contentRow}>
//           <View style={styles.contentLeft}>
//             <Text variant="labelLarge" style={styles.title}>
//               {title}
//             </Text>
//             <Text variant="headlineMedium" style={styles.value}>
//               {value}
//             </Text>
//             <Text variant="bodySmall" style={styles.subtitle}>
//               {subtitle}
//             </Text>
//             {footer ? (
//               <View style={styles.footerWrap}>
//                 <Text variant="labelMedium" style={styles.footer}>
//                   {footer}
//                 </Text>
//               </View>
//             ) : null}
//           </View>
//           <View style={styles.chartWrap}>
//             <Svg width={48} height={48} viewBox="0 0 48 48">
//               <Circle cx="24" cy="24" r="18" stroke="rgba(255,255,255,0.06)" strokeWidth="6" fill="transparent" />
//               {typeof progress === 'number' ? (
//                 (() => {
//                   const radius = 18;
//                   const circumference = 2 * Math.PI * radius;
//                   const clamped = Math.max(0, Math.min(1, progress));
//                   const dash = `${circumference}`;
//                   const offset = `${circumference * (1 - clamped)}`;

//                   return (
//                     <Circle
//                       cx="24"
//                       cy="24"
//                       r={radius}
//                       stroke={accent}
//                       strokeWidth={6}
//                       strokeLinecap="round"
//                       fill="transparent"
//                       strokeDasharray={dash}
//                       strokeDashoffset={offset}
//                       transform="rotate(-90 24 24)"
//                     />
//                   );
//                 })()
//               ) : null}
//             </Svg>
//             {typeof progress === 'number' ? (
//               <View style={styles.chartLabelWrap} pointerEvents="none">
//                 <Text style={styles.chartLabel}>{Math.round((Math.max(0, Math.min(1, progress)) * 100))}%</Text>
//               </View>
//             ) : null}
//           </View>
//         </View>
//       </BlurView>
//     </Card>
//   );
// }

// const styles = StyleSheet.create({
//   card: {
//     flex: 1,
//     borderRadius: radius.lg,
//     overflow: 'hidden',
//     backgroundColor: 'rgba(12, 16, 22, 0.74)',
//     borderWidth: 1,
//     borderColor: 'rgba(255,255,255,0.06)',
//     shadowColor: '#000',
//     shadowOpacity: 0.14,
//     shadowRadius: 10,
//     elevation: 3,
//   },
//   glass: {
//     minHeight: 92,
//     paddingHorizontal: spacing.sm,
//     paddingVertical: spacing.xs,
//     justifyContent: 'space-between',
//     backgroundColor: 'rgba(255,255,255,0.02)',
//     flexDirection: 'row',
//     alignItems: 'center',
//   },
//   contentRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     width: '100%'
//   },
//   contentLeft: {
//     flex: 1,
//   },
//   chartWrap: {
//     width: 56,
//     height: 56,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
//   chartLabelWrap: {
//     position: 'absolute',
//     width: 48,
//     height: 48,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
//   chartLabel: {
//     color: colors.text,
//     fontSize: 11,
//     fontFamily: 'Poppins_600SemiBold',
//   },
//   title: {
//     color: colors.mutedText,
//     fontSize: 10,
//   },
//   value: {
//     color: colors.text,
//     fontWeight: '700',
//     fontSize: 21,
//   },
//   subtitle: {
//     color: colors.mutedText,
//     fontSize: 10,
//   },
//   footerWrap: {
//     alignSelf: 'flex-start',
//     marginTop: 2,
//     paddingHorizontal: 6,
//     paddingVertical: 2,
//     borderRadius: radius.sm,
//     backgroundColor: 'rgba(255,255,255,0.04)',
//   },
//   footer: {
//     color: colors.mutedText,
//     fontSize: 9,
//   },
// });

import { ImageBackground, StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { BlurView } from 'expo-blur';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, radius, spacing } from '../constants/theme';

type MetricCardProps = {
  title: string;
  value: string;
  subtitle: string;
  accent?: string;
  footer?: string;
  progress?: number; // 0..1
  onPress?: () => void;
  onLongPress?: () => void;
  backgroundImage?: any;
  accessibilityLabel?: string;
};

export function MetricCard({ 
  title, 
  value, 
  subtitle, 
  accent = colors.primary, 
  footer, 
  progress,
  onPress,
  onLongPress,
  backgroundImage,
  accessibilityLabel,
}: MetricCardProps) {
  return (
    <Card style={styles.card} mode="contained" onPress={onPress} onLongPress={onLongPress} accessibilityLabel={accessibilityLabel}>
      {backgroundImage && (
        <ImageBackground
          source={backgroundImage}
          style={styles.bgImage}
          imageStyle={styles.bgImageStyle}
          resizeMode="cover"
        >
          <LinearGradient
            colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.6)', 'rgba(12,16,22,0.8)']}
            style={styles.bgVignette}
          />
        </ImageBackground>
      )}
      <BlurView intensity={14} tint="dark" style={styles.glass}>
        <View style={styles.contentRow}>
          <View style={styles.contentLeft}>
            <Text variant="labelLarge" style={styles.title}>
              {title}
            </Text>
            <Text variant="headlineMedium" style={styles.value}>
              {value}
            </Text>
            <Text variant="bodySmall" style={styles.subtitle}>
              {subtitle}
            </Text>
            {footer ? (
              <View style={styles.footerWrap}>
                <Text variant="labelMedium" style={styles.footer}>
                  {footer}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.chartWrap}>
            <Svg width={48} height={48} viewBox="0 0 48 48">
              <Circle cx="24" cy="24" r="18" stroke="rgba(255,255,255,0.06)" strokeWidth="6" fill="transparent" />
              {typeof progress === 'number' ? (
                (() => {
                  const radius = 18;
                  const circumference = 2 * Math.PI * radius;
                  const clamped = Math.max(0, Math.min(1, progress));
                  const dash = `${circumference}`;
                  const offset = `${circumference * (1 - clamped)}`;

                  return (
                    <Circle
                      cx="24"
                      cy="24"
                      r={radius}
                      stroke={accent}
                      strokeWidth={6}
                      strokeLinecap="round"
                      fill="transparent"
                      strokeDasharray={dash}
                      strokeDashoffset={offset}
                      transform="rotate(-90 24 24)"
                    />
                  );
                })()
              ) : null}
            </Svg>
            {typeof progress === 'number' ? (
              <View style={styles.chartLabelWrap} pointerEvents="none">
                <Text style={styles.chartLabel}>{Math.round((Math.max(0, Math.min(1, progress)) * 100))}%</Text>
              </View>
            ) : null}
          </View>
        </View>
      </BlurView>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: 'rgba(12, 16, 22, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3,
  },
  bgImage: {
    position: 'absolute',
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
  },
  bgImageStyle: {
    opacity: 0.55,
    resizeMode: 'cover',
  },
  bgVignette: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  glass: {
    minHeight: 92,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.02)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%'
  },
  contentLeft: {
    flex: 1,
  },
  chartWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartLabelWrap: {
    position: 'absolute',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartLabel: {
    color: colors.text,
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
  },
  title: {
    color: colors.mutedText,
    fontSize: 10,
  },
  value: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 21,
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 10,
  },
  footerWrap: {
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  footer: {
    color: colors.mutedText,
    fontSize: 9,
  },
});