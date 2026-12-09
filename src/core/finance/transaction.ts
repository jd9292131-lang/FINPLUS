type AdvisoryLockClient = {
  $queryRaw: (
    query: TemplateStringsArray,
  ) => Promise<unknown>;
};

export async function withFinanceTransactionLock<T>(
  tx: AdvisoryLockClient,
  operation: () => Promise<T>,
) {
  await tx.$queryRaw`
    WITH lock_result AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(20261207, 4)
    )
    SELECT 1::int AS locked FROM lock_result
  `;

  return operation();
}

export async function withTreasuryTransactionLock<T>(
  tx: AdvisoryLockClient,
  operation: () => Promise<T>,
) {
  await tx.$queryRaw`
    WITH lock_result AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(20261207, 5)
    )
    SELECT 1::int AS locked FROM lock_result
  `;

  return operation();
}