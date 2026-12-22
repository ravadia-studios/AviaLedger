import { z } from "zod";
import { normalizeRouteKey } from "@/lib/format";

export const addRouteSchema = z
  .object({
    origin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Enter a valid 3-letter IATA code (e.g., DEL)"),
    destination: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Enter a valid 3-letter IATA code (e.g., BOM)"),
    departDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid departure date")
      .refine((value) => {
        const selected = new Date(`${value}T23:59:59+05:30`);
        return !Number.isNaN(selected.getTime()) && selected.getTime() > Date.now();
      }, "Departure date must be in the future"),
    stopsBucket: z.enum(["ANY", "NONSTOP", "ONE_STOP"]),
    targetPriceInr: z
      .preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return undefined;
          const num = Number(val);
          return Number.isNaN(num) ? val : num;
        },
        z
          .number({ invalid_type_error: "Enter a numeric INR amount" })
          .int("Target price must be a whole rupee amount")
          .min(500, "Minimum target price is ₹500")
          .max(500000, "Maximum target price is ₹5,00,000")
          .optional()
      ),
  })
  .refine((data) => data.origin !== data.destination, {
    message: "Destination must differ from origin airport",
    path: ["destination"],
  })
  .transform((data) => ({
    ...data,
    routeKey: normalizeRouteKey(
      data.origin,
      data.destination,
      data.departDate,
      data.stopsBucket
    ),
  }));

export type AddRouteFormValues = z.input<typeof addRouteSchema>;
export type ValidatedAddRoute = z.output<typeof addRouteSchema>;
