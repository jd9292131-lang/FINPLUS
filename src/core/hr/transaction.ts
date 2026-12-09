type AdvisoryLockClient = {
  $queryRaw: (query: TemplateStringsArray) => Promise<unknown>;
};

export async function withHrTransactionLock<T>(
  tx: AdvisoryLockClient,
  operation: () => Promise<T>,
) {
  await tx.$queryRaw`
    WITH lock_result AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(20261209, 1)
    )
    SELECT 1::int AS locked FROM lock_result
  `;

  return operation();
}
