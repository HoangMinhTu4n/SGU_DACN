import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { APP_LOCALE, messages } from "@/shared/lib/i18n"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const relativeFormatter = new Intl.RelativeTimeFormat(APP_LOCALE, {
  numeric: "auto",
  style: "narrow",
});

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

export const formatOnlineTime = (date: Date) => {
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);

  for (const [unit, secondsPerUnit] of RELATIVE_UNITS) {
    if (Math.abs(diffSeconds) >= secondsPerUnit) {
      return relativeFormatter.format(Math.round(diffSeconds / secondsPerUnit), unit);
    }
  }

  return relativeFormatter.format(0, "minute");
};

const timeFormatter = new Intl.DateTimeFormat(APP_LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export const formatMessageTime = (date: Date) => {
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  const timeStr = timeFormatter.format(date);

  if (isToday) {
    return timeStr;
  }

  if (isYesterday) {
    return `${messages.common.yesterday} ${timeStr}`;
  }

  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getDate()}/${date.getMonth() + 1} ${timeStr}`;
  }

  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()} ${timeStr}`;
};
