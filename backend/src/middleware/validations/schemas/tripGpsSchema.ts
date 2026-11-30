import { z } from "zod";

export const tripGpsPositionSchema = z
  .object({
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    accuracy_m: z.number().finite().min(0).max(10000),
    heading_deg: z.number().finite().min(0).max(360).nullable().optional(),
    speed_mps: z.number().finite().min(0).max(100).nullable().optional(),
    captured_at: z.string().datetime({ offset: true }),
  })
  .strict();

export type TripGpsPosition = z.infer<typeof tripGpsPositionSchema>;
