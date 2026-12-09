type AdvisoryLockClient = {
  $queryRaw: (
    query: TemplateStringsArray,
  ) => Promise<unknown>;
};

export async function withCommercialTransactionLock<T>(
  tx: AdvisoryLockClient,
  operation: () => Promise<T>,
) {
  await tx.$queryRaw`
    WITH lock_result AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(20261207, 6)
    )
    SELECT 1::int AS locked FROM lock_result
  `;

  return operation();
}