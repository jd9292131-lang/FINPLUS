type AdvisoryLockClient = {
  $queryRaw: (
    query: TemplateStringsArray,
  ) => Promise<unknown>;
};

export async function withOnboardingTransactionLock<T>(
  tx: AdvisoryLockClient,
  operation: () => Promise<T>,
) {
  await tx.$queryRaw`
    WITH lock_result AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(20261207, 2)
    )
    SELECT 1::int AS locked FROM lock_result
  `;

  return operation();
}