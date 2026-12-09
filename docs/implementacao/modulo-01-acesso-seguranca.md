# Módulo 01 — Estado da implementação

Este registo complementa o ADR-005 sem alterar as decisões aprovadas. O Módulo
01 continua em implementação e não deve ser considerado concluído.

## Implementado nesta etapa

- Registo inicial atómico da empresa, utilizador OWNER, membership ACTIVE e
  `CompanySettings` no modo `SIMPLE`.
- Resolução do contexto empresarial a partir da sessão Better Auth e da
  membership ACTIVE; memberships ambíguas não seleccionam uma empresa
  arbitrariamente.
- Avaliação central de autorização no servidor, incluindo as regras especiais
  do OWNER em SIMPLE e ADVANCED.
- Registo de eventos de segurança para autenticação e alterações de acesso,
  com persistência na base de dados.
- Gestão de settings, memberships existentes, sessões próprias, grants e
  overrides, sujeita à autorização server-side. A interface de permissões só
  usa entradas existentes no catálogo.
- Interfaces web para autenticação, inicialização, área privada, utilizadores,
  sessões, auditoria, settings de acesso e configuração de permissões.
- Testes unitários de setup, tenancy, autorização server-side e auditoria.

## Pendências e limitações conhecidas

- Não existe um catálogo canónico/semeado nem uma matriz detalhada aprovada por
  módulo e operação. A interface não inventa códigos nem permissões; sem
  entradas no catálogo não há grants configuráveis.
- A autorização ainda não foi ligada a todas as operações funcionais da
  aplicação. A interface e as rotas de gestão não substituem a protecção de
  cada operação empresarial.
- Não estão implementados os modelos opcionais de perfis funcionais
  predefinidos (Financeiro, Comercial, Operacional, Consultor e Visualizador).
- Convites e activação de colaboradores aguardam um protocolo compatível com a
  operação local/offline.
- A recuperação de palavra-passe aguarda um fluxo offline seguro aprovado,
  incluindo entrega e validação de tokens de utilização única.
- A integração das interfaces na aplicação Electron não está implementada.
- A auditoria cobre eventos de segurança e alterações de acesso, mas ainda não
  todas as actividades empresariais. A preservação da auditoria em cópias de
  segurança também precisa de validação.
- A migration de eventos de segurança tem de ser aplicada à base de dados antes
  de as rotas de auditoria funcionarem nesse ambiente.
- A validação efectuada é composta por testes unitários, build e verificações
  estáticas; faltam testes funcionais/end-to-end e testes de segurança para os
  fluxos ainda não implementados.

## Verificações efectuadas

- `npm test`
- `npm run typecheck`
- `npm run lint`
- `npx prisma validate`
- `npm run build`
- `git diff --check`

Todas as verificações acima passaram nesta etapa. A validação do schema não
aplica a migration à base de dados.
