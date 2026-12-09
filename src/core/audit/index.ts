import { prisma } from "@/lib/prisma";

export const SECURITY_EVENT_TYPES = [
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT",
  "PASSWORD_CHANGED",
  "PASSWORD_RESET",
  "EMAIL_CHANGED",
  "MFA_ENABLED",
  "MFA_DISABLED",
  "USER_CREATED",
  "USER_INVITED",
  "USER_SUSPENDED",
  "USER_DEACTIVATED",
  "USER_REACTIVATED",
  "ROLE_CHANGED",
  "PERMISSION_CHANGED",
  "SESSION_REVOKED",
  "COMPANY_CONFIGURATION_CHANGED",
  "DATA_IMPORT_CREATED",
  "DATA_IMPORT_REVIEWED",
  "DATA_IMPORT_CONFIRMED",
  "DATA_RECORD_CORRECTED",
  "FINANCIAL_ENTRY_CREATED",
  "FINANCIAL_ENTRY_UPDATED",
  "FINANCIAL_ENTRY_VOIDED",
  "TREASURY_ACCOUNT_CREATED",
  "TREASURY_ACCOUNT_UPDATED",
  "TREASURY_MOVEMENT_CREATED",
  "TREASURY_MOVEMENT_UPDATED",
  "TREASURY_MOVEMENT_VOIDED",
  "CUSTOMER_CREATED",
  "CUSTOMER_UPDATED",
  "CUSTOMER_DEACTIVATED",
  "SALE_CREATED",
  "SALE_UPDATED",
  "SALE_VOIDED",
  "DEPARTMENT_CREATED",
  "DEPARTMENT_UPDATED",
  "DEPARTMENT_INACTIVATED",
  "JOB_POSITION_CREATED",
  "JOB_POSITION_UPDATED",
  "JOB_POSITION_INACTIVATED",
  "EMPLOYEE_CREATED",
  "EMPLOYEE_UPDATED",
  "EMPLOYEE_INACTIVATED",
  "EMPLOYEE_REMUNERATION_RECORDED",
] as const;

export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];
export type SecurityEventResult = "SUCCESS" | "FAILURE";

export interface SecurityEventInput {
  eventType: SecurityEventType;
  result: SecurityEventResult;
  userId?: string;
  companyId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export async function recordSecurityEvent(
  event: SecurityEventInput,
  client: Pick<typeof prisma, "securityEvent"> = prisma,
) {
  const { metadata, ...data } = event;

  return client.securityEvent.create({
    data: {
      ...data,
      ...(metadata ? { metadata } : {}),
    },
  });
}