# Módulo 06 — Vendas

## Implementação

O módulo permite ao OWNER ACTIVE, quando o módulo Vendas está seleccionado, criar, consultar, corrigir e anular vendas persistidas. Uma venda pode ser associada a um cliente activo ou não possuir cliente.

A venda é composta por linhas com descrição, quantidade, preço unitário e desconto. `Decimal(24,8)` preserva precisão monetária. Subtotal, desconto total e total são calculados no servidor. Campos de total enviados pelo cliente são ignorados ou rejeitados pela validação.

Correcções e anulações criam revisões e eventos de auditoria na mesma transacção. Não são criados automaticamente registos financeiros, movimentos de tesouraria, recebimentos ou facturas.

## Limites documentais

Não foram implementados impostos, notas fiscais, emissão de factura/recibo, regras de crédito, reconhecimento de receita, estados comerciais oficiais ou relocalização automática de stock. Essas regras não estão fechadas ou não existem em contrato aprovado.
