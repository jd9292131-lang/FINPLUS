import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DataIntakeWorkspace } from "@/components/data-intake/data-intake-workspace";
import { getTenantContext } from "@/core/tenancy";

export default async function DataIntakePage() {
  const requestHeaders = await headers();
  const tenant = await getTenantContext(
    new Request("http://localhost:3000/dados", {
      headers: requestHeaders,
    }),
  );
  if (tenant.membership.role !== "OWNER") {
    redirect("/dashboard");
  }

  return <DataIntakeWorkspace />;
}
