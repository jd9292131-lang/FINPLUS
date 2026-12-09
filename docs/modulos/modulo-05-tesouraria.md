# Módulo 05 — Tesouraria e Bancos

## Âmbito implementado

Esta primeira implementação permite ao OWNER ACTIVE registar contas próprias do tipo caixa ou banco, com nome, instituição opcional e moeda configurada. As contas não recebem saldo inicial automático. É possível desactivar ou reactivar uma conta sem eliminar o histórico.

Movimentos manuais registam entradas ou saídas efectivas, conta, data, descrição, origem dos dados, montante não negativo, moeda e referência externa opcional. A moeda tem de corresponder à conta. Os valores usam `DECIMAL(24,8)`. Correcções e anulações preservam snapshots, autor, motivo, versão, momento e evento de auditoria na mesma transacção da alteração.

O resumo apresenta entradas, saídas e movimento líquido do período, por moeda. Estes totais são apenas agregações dos movimentos registados e não são apresentados como saldo disponível.

## Limites e dependências documentais

- Não há saldo inicial, previsão de caixa, reconciliação bancária, transferências entre contas, ligação a bancos, liquidação de contas a pagar/receber nem cálculo de disponibilidade.
- Não existe importação automática dos registos do Módulo 03 nem ligação automática entre movimentos de tesouraria e registos financeiros do Módulo 04.
- A disponibilidade `NA`, `SEM_DADOS` ou `COM_DADOS` não é alterada automaticamente por movimentos: falta um mapeamento funcional aprovado entre movimentos e dados declarados no Módulo 02.
- A assinatura exacta dos campos do movimento bloqueia duplicações idênticas; não é uma regra de reconciliação nem prova de que movimentos semelhantes são duplicados.
- A migration `20261207050000_add_finance_treasury` foi criada, mas não aplicada.

## Referência

A especificação funcional identifica caixa, bancos, recebimentos, pagamentos e fluxo de caixa como escopo do módulo. As regras detalhadas de saldo inicial, liquidação, transferência e reconciliação não estão fechadas na documentação consultada e permanecem por implementar.
