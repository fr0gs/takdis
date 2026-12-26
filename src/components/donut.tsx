import { StyleSheet, View } from 'react-native';

import { formatPercent } from '@/portfolio/format';
import { useTheme } from '@/theme';

import { AppText } from './app-text';

const SIZE = 220;
const RADIUS = SIZE / 2;
const HOLE = 152;
/** Room around the ring for the percentages. */
const MARGIN = 36;
const LABEL_WIDTH = 48;
const LABEL_HEIGHT = 20;
/** The percentages of smaller slices would run into each other. */
const SMALLEST_LABEL = 0.04;

export interface DonutSlice {
  key: string;
  /** From 0 to 1. Together they are 1. */
  share: number;
  color: string;
}

const rotate = (degrees: number) => ({ transform: [{ rotate: `${degrees}deg` }] });

/** At most half a circle: a half disc, turned until only this part of it is inside the clip. */
function Wedge({ start, sweep, color }: { start: number; sweep: number; color: string }) {
  return (
    <View style={[styles.layer, rotate(start)]}>
      <View style={styles.clip}>
        <View style={[styles.turning, rotate(sweep - 180)]}>
          <View style={[styles.halfDisc, { backgroundColor: color }]} />
        </View>
      </View>
    </View>
  );
}

/**
 * A ring of slices, clockwise from the top. Made of plain views: a drawing library has native code,
 * which would need a new APK. It is only a picture, so the numbers also have to be written near it.
 */
export function Donut({ slices, center }: { slices: DonutSlice[]; center: string }) {
  const { colors } = useTheme();
  const visible = slices.filter(({ share }) => share > 0);
  const arcs = visible.map((slice, index) => ({
    ...slice,
    start: visible.slice(0, index).reduce((total, { share }) => total + share * 360, 0),
    sweep: slice.share * 360,
  }));
  return (
    <View
      style={styles.box}
      testID="donut"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.ring}>
        {arcs.length === 1 ? (
          <View style={[styles.layer, styles.disc, { backgroundColor: arcs[0]!.color }]} />
        ) : (
          arcs.map(({ key, start, sweep, color }) => (
            <View key={key} style={styles.layer} testID="donut-slice">
              <Wedge start={start} sweep={Math.min(sweep, 180)} color={color} />
              {/* The second half overlaps the first, so that there is no seam. */}
              {sweep > 180 ? <Wedge start={start + sweep - 180} sweep={180} color={color} /> : null}
            </View>
          ))
        )}
        {/* The gaps keep neighbouring colours apart for people who can't tell them from each other. */}
        {arcs.length > 1
          ? arcs.map(({ key, start }) => (
              <View key={key} style={[styles.layer, rotate(start)]}>
                <View style={[styles.gap, { backgroundColor: colors.background }]} />
              </View>
            ))
          : null}
        <View style={[styles.hole, { backgroundColor: colors.background }]}>
          <AppText variant="strong" numberOfLines={1} adjustsFontSizeToFit>
            {center}
          </AppText>
        </View>
      </View>
      {arcs
        .filter(({ share }) => share >= SMALLEST_LABEL)
        .map(({ key, share, start, sweep }) => {
          const angle = ((start + sweep / 2) * Math.PI) / 180;
          const distance = RADIUS + MARGIN / 2 + 2;
          return (
            <View
              key={key}
              style={[
                styles.label,
                {
                  left: MARGIN + RADIUS + Math.sin(angle) * distance - LABEL_WIDTH / 2,
                  top: MARGIN + RADIUS - Math.cos(angle) * distance - LABEL_HEIGHT / 2,
                },
              ]}
            >
              <AppText variant="caption" tone="mutedText" maxFontSizeMultiplier={1.2}>
                {formatPercent(share)}
              </AppText>
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE + MARGIN * 2, height: SIZE + MARGIN * 2, alignSelf: 'center' },
  ring: { position: 'absolute', left: MARGIN, top: MARGIN, width: SIZE, height: SIZE },
  layer: { position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE },
  disc: { borderRadius: RADIUS },
  clip: {
    position: 'absolute',
    left: RADIUS,
    top: 0,
    width: RADIUS,
    height: SIZE,
    overflow: 'hidden',
  },
  turning: { position: 'absolute', left: -RADIUS, top: 0, width: SIZE, height: SIZE },
  halfDisc: {
    position: 'absolute',
    left: RADIUS,
    top: 0,
    width: RADIUS,
    height: SIZE,
    borderTopRightRadius: RADIUS,
    borderBottomRightRadius: RADIUS,
  },
  gap: { position: 'absolute', left: RADIUS - 1, top: -1, width: 2, height: RADIUS + 1 },
  hole: {
    position: 'absolute',
    left: (SIZE - HOLE) / 2,
    top: (SIZE - HOLE) / 2,
    width: HOLE,
    height: HOLE,
    borderRadius: HOLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  label: {
    position: 'absolute',
    width: LABEL_WIDTH,
    height: LABEL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
