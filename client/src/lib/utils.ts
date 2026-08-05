import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Sanitize error messages for user display.
 * Prevents raw SQL, stack traces, or internal details from showing.
 */
export function sanitizeError(err: unknown, fallback = "操作失敗，請稍後重試"): string {
  if (!err) return fallback;
  const msg = (err as any)?.message || String(err);
  // If message contains SQL keywords or internal details, replace with generic message
  if (/select|insert|update|delete|from\s+`|query:|ECONNREFUSED|ETIMEDOUT|ER_/i.test(msg)) {
    return fallback;
  }
  // If message is too long (likely a stack trace), truncate
  if (msg.length > 100) {
    return fallback;
  }
  return msg;
}
