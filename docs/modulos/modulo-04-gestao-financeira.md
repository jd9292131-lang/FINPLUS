# Módulo 04 — Gestão Financeira

## Âmbito implementado

Esta primeira implementação permite ao OWNER ACTIVE registar manualmente receitas, custos e despesas da empresa autenticada. Cada registo conserva descrição, tipo, valor exacto, moeda configurada, data, origem dos dados, classificação livre, contraparte opcional e referência externa opcional. As origens disponíveis reutilizam as opções documentadas no Módulo 02. O valor é persistido como `DECIMAL(24,8)`, sem conversão para ponto flutuante.

Os registos podem ser corrigidos ou anulados. As correcções e anulações conservam snapshots anterior/seguinte, autor, motivo, versão e momento; a escrita do registo, do histórico e do evento de auditoria é transaccional. Os filtros usam o exercício fiscal configurado como período inicial quando este está completo, mas permitem consultar outros intervalos.

Uma assinatura exacta dos campos do registo impede duplicações idênticas. Não classifica registos semelhantes como duplicados nem elimina dados automaticamente.

## Limites e dependências documentais

- As fórmulas do dossier técnico são fórmulas-base sujeitas a validação metodológica; não são calculados margens, rácios, resultados, saldos ou KPIs.
- A implementação não interpreta automaticamente os payloads genéricos do Módulo 03. Falta um contrato documentado de campos e mapeamentos financeiros.
- Contas a pagar/receber, compromissos, activos, passivos, demonstrações financeiras e respectivas liquidações dependem de estados e regras funcionais ainda não fechados.
- As classificações são texto livre e não representam um catálogo oficial.
- A configuração de disponibilidade (`NA`, `SEM_DADOS`, `COM_DADOS`) não é alterada automaticamente: ainda falta um mapeamento aprovado entre cada registo financeiro e os tipos de dados declarados no Módulo 02.
- A migration `20261207050000_add_finance_treasury` foi criada, mas não aplicada.

## Referência

O escopo e as limitações seguem a especificação funcional e o dossier técnico. O dossier identifica os Módulos 03–04 como em consolidação e proíbe preencher lacunas documentais com regras ou fórmulas presumidas.
