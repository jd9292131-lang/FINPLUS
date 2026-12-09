import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireCompanyOwner: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/core/auth", () => ({
  authErrorResponse: () => null,
  requireCompanyOwner: mocks.requireCompanyOwner,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { securityEvent: { findMany: mocks.findMany } },
}));

import { GET } from "@/app/api/v1/auditoria/route";

describe("GET /api/v1/auditoria", () => {
  beforeEach(() => {
    mocks.requireCompanyOwner.mockReset().mockResolvedValue({
      userId: "owner_1",
      companyId: "company_authenticated",
      membership: { id: "membership_1", role: "OWNER", status: "ACTIVE" },
    });
    mocks.findMany.mockReset().mockResolvedValue([
      {
        id: "event_1",
        eventType: "COMPANY_CONFIGURATION_CHANGED",
        result: "SUCCESS",
        metadata: { operation: "ONBOARDING_CONFIRMED", snapshot: "{}" },
        user: { id: "owner_1", name: "Owner", email: "owner@example.com" },
      },
    ]);
  });

  it("isolates event queries to the authenticated company and returns metadata", async () => {
    const request = new Request(
      "http://localhost:3000/api/v1/auditoria?companyId=company_spoofed",
      { headers: { "x-company-id": "company_spoofed" } },
    );

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId: "company_authenticated" },
        take: 100,
      }),
    );
    expect(body.events[0].metadata).toEqual({
      operation: "ONBOARDING_CONFIRMED",
      snapshot: "{}",
    });
  });
});
