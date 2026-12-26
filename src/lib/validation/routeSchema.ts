import { z } from "zod";
import { SUPPORTED_ROUTE_CURRENCIES } from "@/lib/regions";

export const addRouteSchema = z
  .object({
    origin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Enter a valid 3-letter airport code (e.g., DEL)"),
    destination: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Enter a valid 3-letter airport code (e.g., BOM)"),
    departDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid departure date")
      .refine((value) => {
        const selected = new Date(`${value}T23:59:59+05:30`);
        return !Number.isNaN(selected.getTime()) && selected.getTime() > Date.now();
      }, "Departure date must be in the future"),
    stopsBucket: z.enum(["ANY", "NONSTOP", "ONE_STOP"]),
    posCountry: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, "Invalid region code")
      .optional()
      .default("IN"),
    currency: z
      .enum(SUPPORTED_ROUTE_CURRENCIES)
      .optional()
      .default("INR"),
    targetPriceInr: z
      .preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return undefined;
          const num = Number(val);
          return Number.isNaN(num) ? val : num;
        },
        z
          .number({ invalid_type_error: "Enter a valid target amount" })
          .int("Target price must be a whole number")
          .min(1, "Enter a valid target price")
          .max(3000000, "Target price is too high")
          .optional()
      ),
    targetPriceLocal: z
      .preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return undefined;
          const num = Number(val);
          return Number.isNaN(num) ? val : num;
        },
        z
          .number({ invalid_type_error: "Enter a valid target amount" })
          .int("Target price must be a whole number")
          .min(1, "Enter a valid target price")
          .max(3000000, "Target price is too high")
          .optional()
      ),
  })
  .refine((data) => data.origin !== data.destination, {
    message: "Destination must differ from origin airport",
    path: ["destination"],
  })
  .transform((data) => ({
    ...data,
    routeKey: `${data.origin}-${data.destination}:${data.departDate}:${data.stopsBucket}:ECONOMY:${data.posCountry}:${data.currency}`,
  }));

export type AddRouteFormValues = z.input<typeof addRouteSchema>;
export type ValidatedAddRoute = z.output<typeof addRouteSchema>;
