import { randomUUID } from "node:crypto";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const setupSchema = z.object({
  companyName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email().max(254),
  ownerPassword: z.string().min(8).max(128),
});

class SetupAlreadyInitializedError extends Error {
  constructor() {
    super("SETUP_ALREADY_INITIALIZED");
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return Response.json(
      { error: "Cabeçalho de origem obrigatório." },
      { status: 403 },
    );
  }

  try {
    if (new URL(origin).origin !== new URL(request.url).origin) {
      return Response.json(
        { error: "Origem da solicitação não permitida." },
        { status: 403 },
      );
    }
  } catch {
    return Response.json(
      { error: "Origem da solicitação inválida." },
      { status: 403 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "O corpo da solicitação não contém JSON válido." },
      { status: 400 },
    );
  }

  const validation = setupSchema.safeParse(body);

  if (!validation.success) {
    return Response.json(
      {
        error: "Os dados fornecidos são inválidos.",
        details: validation.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { companyName, ownerName, ownerEmail, ownerPassword } =
    validation.data;

  const email = ownerEmail.toLowerCase();

  try {
    const context = await auth.$context;
    const passwordHash = await context.password.hash(ownerPassword);

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT CASE
          WHEN pg_advisory_xact_lock(20261206, 1) IS NULL THEN 1
          ELSE 1
        END AS locked
      `;
      const [userCount, companyCount, membershipCount] =
        await Promise.all([
          tx.user.count(),
          tx.company.count(),
          tx.companyMembership.count(),
        ]);

      if (userCount > 0 || companyCount > 0 || membershipCount > 0) {
        throw new SetupAlreadyInitializedError();
      }

      const userId = randomUUID();

      const user = await tx.user.create({
        data: {
          id: userId,
          name: ownerName,
          email,
          emailVerified: false,
        },
      });

      await tx.account.create({
        data: {
          id: randomUUID(),
          accountId: user.id,
          providerId: "credential",
          userId: user.id,
          password: passwordHash,
        },
      });

      const company = await tx.company.create({
        data: {
          name: companyName,
        },
      });

      await tx.companySettings.create({
        data: {
          companyId: company.id,
          permissionMode: "SIMPLE",
        },
      });

      await tx.companyMembership.create({
        data: {
          userId: user.id,
          companyId: company.id,
          role: "OWNER",
          status: "ACTIVE",
        },
      });
    });

    return Response.json(
      {
        success: true,
        message: "FINPLUS foi inicializado com sucesso.",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SetupAlreadyInitializedError) {
      return Response.json(
        { error: "O FINPLUS já foi inicializado." },
        { status: 409 },
      );
    }

    console.error("[FINPLUS SETUP]", error);

    return Response.json(
      { error: "Não foi possível inicializar o FINPLUS." },
      { status: 500 },
    );
  }
}
