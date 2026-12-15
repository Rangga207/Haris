import { z } from "zod";
import { Channel, Priority, Role } from "@prisma/client";

export const loginSchema = z.object({
  email: z.string().email("Please provide a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name must be at most 100 characters"),
    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .max(150, "Email must be at most 150 characters")
      .transform((v) => v.toLowerCase()),
    phone: z
      .string()
      .trim()
      .max(30, "Phone number must be at most 30 characters")
      .refine((v) => !v || v.length >= 6, {
        message: "Phone number must be at least 6 characters",
      })
      .optional()
      .nullable(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100, "Password must be at most 100 characters")
      .regex(/[A-Z]/, "Password must include at least one uppercase letter")
      .regex(/[a-z]/, "Password must include at least one lowercase letter")
      .regex(/[0-9]/, "Password must include at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const createTicketSchema = z.object({
  buildingId: z.string().uuid("Invalid building selection"),
  roomId: z.string().uuid("Invalid room selection"),
  categoryId: z.string().uuid("Invalid category selection"),
  description: z
    .string()
    .min(5, "Please provide a detailed description (at least 5 characters)"),
  isSafetyHazard: z.boolean().default(false),
  channel: z.nativeEnum(Channel).default(Channel.WEB),
  // Optional admin-on-behalf fields
  reporterId: z.string().uuid().optional(),
  reporterName: z.string().min(2).optional(),
  reporterPhone: z.string().min(6).optional(),
});

export const updatePrioritySchema = z.object({
  priority: z.nativeEnum(Priority),
  reason: z.string().optional(),
});

export const assignTechnicianSchema = z.object({
  technicianId: z.string().uuid("Invalid technician ID"),
  targetDate: z.string().datetime("Target date must be a valid ISO date string"),
  note: z.string().optional(),
});

export const updateStatusSchema = z.object({
  status: z.string(),
  note: z.string().optional(),
  reason: z.string().optional(),
});

// Master Data & User Management Schemas (US-14)
export const createBuildingSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Building code must be at least 2 characters")
    .max(20, "Building code must be at most 20 characters")
    .transform((v) => v.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, "Building name must be at least 2 characters")
    .max(100, "Building name must be at most 100 characters"),
  isActive: z.boolean().optional().default(true),
});

export const updateBuildingSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Building code must be at least 2 characters")
      .max(20, "Building code must be at most 20 characters")
      .transform((v) => v.toUpperCase())
      .optional(),
    name: z
      .string()
      .trim()
      .min(2, "Building name must be at least 2 characters")
      .max(100, "Building name must be at most 100 characters")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const createRoomSchema = z.object({
  buildingId: z.string().uuid("Invalid building ID").optional(),
  name: z
    .string()
    .trim()
    .min(1, "Room name is required")
    .max(100, "Room name must be at most 100 characters"),
  floor: z
    .string()
    .trim()
    .max(20, "Floor must be at most 20 characters")
    .optional()
    .nullable(),
});

export const updateRoomSchema = z
  .object({
    buildingId: z.string().uuid("Invalid building ID").optional(),
    name: z
      .string()
      .trim()
      .min(1, "Room name is required")
      .max(100, "Room name must be at most 100 characters")
      .optional(),
    floor: z
      .string()
      .trim()
      .max(20, "Floor must be at most 20 characters")
      .optional()
      .nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(80, "Category name must be at most 80 characters"),
  defaultPriority: z.nativeEnum(Priority),
  isActive: z.boolean().optional().default(true),
});

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Category name must be at least 2 characters")
      .max(80, "Category name must be at most 80 characters")
      .optional(),
    defaultPriority: z.nativeEnum(Priority).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must be at most 100 characters"),
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address")
    .max(150, "Email must be at most 150 characters")
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password must be at most 100 characters"),
  role: z.nativeEnum(Role),
  phone: z.string().trim().max(30).optional().nullable(),
  specialization: z.string().trim().max(50).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name must be at most 100 characters")
      .optional(),
    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .max(150, "Email must be at most 150 characters")
      .transform((v) => v.toLowerCase())
      .optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100, "Password must be at most 100 characters")
      .optional(),
    role: z.nativeEnum(Role).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    specialization: z.string().trim().max(50).optional().nullable(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export interface ApiErrorResponse {
  code: string;
  message: string;
  details?: unknown;
}

export function createErrorResponse(
  code: string,
  message: string,
  details?: unknown
): ApiErrorResponse {
  return { code, message, details };
}
