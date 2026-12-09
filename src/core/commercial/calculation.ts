import { Prisma } from "@/generated/prisma/client";

export interface SaleLineInput {
  description: string;
  quantity: string;
  unitPrice: string;
  discount?: string;
}

export function calculateSaleLines(items: SaleLineInput[]) {
  let subtotal = new Prisma.Decimal(0);
  let discountTotal = new Prisma.Decimal(0);
  const lines = items.map((item, sortOrder) => {
    const quantity = new Prisma.Decimal(item.quantity);
    const unitPrice = new Prisma.Decimal(item.unitPrice);
    const discount = new Prisma.Decimal(item.discount ?? "0");
    const gross = quantity.mul(unitPrice);
    if (discount.greaterThan(gross)) {
      throw new CommercialCalculationError(
        `O desconto da linha "${item.description}" não pode exceder o valor bruto.`,
      );
    }
    const lineTotal = gross.minus(discount);
    subtotal = subtotal.plus(gross);
    discountTotal = discountTotal.plus(discount);
    return {
      description: item.description,
      quantity,
      unitPrice,
      discount,
      lineTotal,
      sortOrder,
    };
  });
  return {
    subtotal,
    discountTotal,
    totalAmount: subtotal.minus(discountTotal),
    lines,
  };
}

export class CommercialCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommercialCalculationError";
  }
}
