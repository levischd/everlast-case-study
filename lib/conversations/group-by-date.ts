export type ConversationDateGroupLabel =
  | "Today"
  | "Yesterday"
  | "Previous 7 days"
  | "Older";

export interface ConversationWithUpdatedAt {
  updatedAt: number;
}

export interface ConversationDateGroup<T extends ConversationWithUpdatedAt> {
  label: ConversationDateGroupLabel;
  conversations: T[];
}

function startOfLocalDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function groupConversationsByDate<T extends ConversationWithUpdatedAt>(
  conversations: T[],
  now: number = Date.now()
): ConversationDateGroup<T>[] {
  const startOfToday = startOfLocalDay(now);
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfPrevious7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const today: T[] = [];
  const yesterday: T[] = [];
  const previous7Days: T[] = [];
  const older: T[] = [];

  for (const conversation of conversations) {
    const { updatedAt } = conversation;

    if (updatedAt >= startOfToday) {
      today.push(conversation);
    } else if (updatedAt >= startOfYesterday) {
      yesterday.push(conversation);
    } else if (updatedAt >= startOfPrevious7Days) {
      previous7Days.push(conversation);
    } else {
      older.push(conversation);
    }
  }

  const groups: ConversationDateGroup<T>[] = [];

  if (today.length > 0) {
    groups.push({ conversations: today, label: "Today" });
  }
  if (yesterday.length > 0) {
    groups.push({ conversations: yesterday, label: "Yesterday" });
  }
  if (previous7Days.length > 0) {
    groups.push({
      conversations: previous7Days,
      label: "Previous 7 days",
    });
  }
  if (older.length > 0) {
    groups.push({ conversations: older, label: "Older" });
  }

  return groups;
}
