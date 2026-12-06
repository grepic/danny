import { z } from 'zod';

export const INQUIRY_TOPICS = ['rental', 'booking', 'arrival', 'accessibility', 'other'] as const;
export const INQUIRY_TOPIC_LABELS: Record<(typeof INQUIRY_TOPICS)[number], string> = {
  rental: 'Choosing a rental or activity',
  booking: 'Question about a booking',
  arrival: 'Arrival and parking',
  accessibility: 'Accessibility or special request',
  other: 'Other question',
};

/** Minimum time (ms) between rendering the form and submitting it; bots submit instantly. */
export const MIN_FORM_FILL_MS = 2500;

const trimmed = (max: number) => z.string().trim().max(max);

export const inquirySchema = z.object({
  name: trimmed(100).min(1, 'Enter your name.'),
  email: trimmed(200).pipe(z.email('Enter a valid email address.')),
  phone: trimmed(40)
    .regex(/^[+\d\s().-]*$/, 'Use digits, spaces and + ( ) - only.')
    .optional()
    .or(z.literal('')),
  topic: z.enum(INQUIRY_TOPICS, { error: 'Choose a topic.' }),
  serviceId: z.enum(['pontoon', 'double-decker', 'fishing', '']).optional(),
  preferredDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Use the date picker format YYYY-MM-DD.')
    .optional(),
  guests: z.union([z.literal(''), z.coerce.number().int('Whole number please.').min(1).max(99)]).optional(),
  message: trimmed(2000).min(10, 'Please write at least 10 characters.'),
  privacy: z.literal('yes', { error: 'Please confirm you have read the privacy notice.' }),
  /** Honeypot — must stay empty. */
  website: z.string().max(0).optional().or(z.literal('')),
  startedAt: z.coerce.number().int().positive(),
});

export type InquiryInput = z.infer<typeof inquirySchema>;

export function flattenZodErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
