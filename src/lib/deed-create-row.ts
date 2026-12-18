import type { DeedCreateInput } from '@/lib/schemas/deed';
import type { DurationUnit } from '@/lib/duration-units';
import { deedFieldsFromDateAndTime } from '@/lib/utils';

export function rowDurationFromCreate(data: {
  pillar: string;
  durationSeconds?: number | null;
  durationUnit?: DurationUnit | null;
  duration?: number | null;
}): Record<string, unknown> {
  if (data.pillar === 'heartset') {
    return { duration: null, duration_seconds: null, duration_unit: null };
  }
  if (data.durationSeconds != null && data.durationSeconds > 0 && data.durationUnit) {
    return {
      duration_seconds: data.durationSeconds,
      duration_unit: data.durationUnit,
      duration: Math.max(0, Math.round(data.durationSeconds / 60)),
    };
  }
  if (data.duration != null && data.duration > 0) {
    return {
      duration_seconds: data.duration * 60,
      duration_unit: 'minutes',
      duration: data.duration,
    };
  }
  return {};
}

export function deedInsertRowFromCreateInput(userId: string, data: DeedCreateInput): Record<string, unknown> {
  const { dateStr, timeStr, pillar, actionName, feeling, thought } = data;
  const [y, mo, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  const [hh, mi] = timeStr.split(':').map((n) => parseInt(n, 10));
  const when = new Date(y, mo - 1, d, hh || 0, mi || 0, 0, 0);
  const meta = deedFieldsFromDateAndTime(dateStr, timeStr);

  const row: Record<string, unknown> = {
    user_id: userId,
    pillar,
    action_name: actionName.trim(),
    feeling: feeling.toLowerCase(),
    created_at: when.toISOString(),
    ...meta,
    ...rowDurationFromCreate(data),
  };
  if (thought != null && String(thought).trim()) row.thought = String(thought).trim();
  else row.thought = null;

  return row;
}