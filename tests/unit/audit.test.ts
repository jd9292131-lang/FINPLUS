import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSecurityEvent: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    securityEvent: {
      create: mocks.createSecurityEvent,
    },
  },
}));

import { recordSecurityEvent } from "@/core/audit";

describe("security audit", () => {
  it("persists event actor and context without adding credential fields", async () => {
    mocks.createSecurityEvent.mockResolvedValue({ id: "event_1" });

    await recordSecurityEvent({
      eventType: "LOGIN_SUCCESS",
      result: "SUCCESS",
      userId: "user_1",
      companyId: "company_1",
      userAgent: "FINPLUS test client",
    });

    expect(mocks.createSecurityEvent).toHaveBeenCalledWith({
      data: {
        eventType: "LOGIN_SUCCESS",
        result: "SUCCESS",
        userId: "user_1",
        companyId: "company_1",
        userAgent: "FINPLUS test client",
      },
    });
  });
});
