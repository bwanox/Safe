import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../constants/theme';
import { getMoodEntries, MoodEntry, MoodLevel } from '../services/storage';

const MOOD_COLORS: Record<MoodLevel, string> = {
  good: COLORS.success,
  heavy: COLORS.warning,
  not_okay: COLORS.danger,
};

export default function MoodCalendar() {
  const [entries, setEntries] = useState<MoodEntry[]>([]);

  useEffect(() => {
    getMoodEntries().then(setEntries);
  }, []);

  // Generate last 28 days
  const days: { date: string; mood?: MoodLevel }[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const entry = entries.find((e) => e.date === dateStr);
    days.push({ date: dateStr, mood: entry?.mood });
  }

  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  if (entries.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No mood entries yet.</Text>
        <Text style={styles.emptySubtext}>Check in at 6pm to see your history here.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {days.map((day, idx) => (
          <View key={day.date} style={styles.dayCell}>
            {idx < 7 && (
              <Text style={styles.dayLabel}>{dayLabels[idx]}</Text>
            )}
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: day.mood
                    ? MOOD_COLORS[day.mood]
                    : COLORS.surfaceLight,
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
          <Text style={styles.legendText}>Mzyan</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.warning }]} />
          <Text style={styles.legendText}>Thqila</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
          <Text style={styles.legendText}>Machi Mzyan</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    padding: 16,
  },
  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    marginBottom: 4,
  },
  emptySubtext: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  dayCell: {
    alignItems: 'center',
    width: 32,
  },
  dayLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    marginBottom: 4,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
  },
});
