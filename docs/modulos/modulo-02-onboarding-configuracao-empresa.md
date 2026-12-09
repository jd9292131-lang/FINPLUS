# Módulo 02 — Onboarding e configuração da empresa

## Objectivo e âmbito

O fluxo configura a empresa já criada pelo registo inicial do Módulo 01. Não
cria uma segunda empresa, não cria colaboradores fictícios e não activa
automaticamente módulos funcionais. Apenas um OWNER com sessão e membership
ACTIVE pode consultar ou alterar estes dados.

O estado da empresa evolui durante a configuração até `CONFIGURADA` e, após
confirmação explícita, `AGUARDA_DADOS`. A decisão de a tornar `ACTIVA` depende
da suficiência de dados e pertence ao trabalho posterior do Módulo 03.

## Dados e persistência

Os modelos Prisma e a migration
`20261207000800_add_company_onboarding` acrescentam os dados de identificação,
actividades, localização, dimensão, configuração financeira, módulos, fontes e
disponibilidade de dados, metas e progresso retomável. Os dados são guardados
no PostgreSQL local. A migration foi criada, mas não aplicada.

O endereço legado em `Company.address` é copiado para `CompanyLocation` pela
migration; as alterações posteriores mantêm os dois campos sincronizados.
Campos dimensionais sem informação ficam nulos, nunca são convertidos em zero.
Metas são descrições de objectivos e não benchmarks ou KPIs com fórmulas
inventadas. As três situações `NA`, `SEM_DADOS` e `COM_DADOS` são persistidas
separadamente.

O progresso é actualizado no servidor na mesma transacção que grava cada etapa.
O passo de utilizadores mostra memberships existentes; a criação/convite
continua dependente dos fluxos do Módulo 01.
Depois do login, a página de resumo encaminha o OWNER para o onboarding enquanto
a empresa estiver em `DRAFT`, `ONBOARDING` ou `CONFIGURADA`.

## API e autorização

| Operação | Endpoint | Acesso |
|---|---|---|
| Consultar configuração e progresso | `GET /api/v1/empresa/onboarding` | OWNER com membership ACTIVE |
| Guardar passo actual | `PATCH /api/v1/empresa/onboarding` | OWNER com membership ACTIVE |
| Guardar dados de um passo | `PUT /api/v1/empresa/onboarding/{step}` | OWNER com membership ACTIVE |
| Confirmar revisão | `POST /api/v1/empresa/onboarding/confirmar` | OWNER com membership ACTIVE |

O tenant é obtido exclusivamente através da sessão e do contexto empresarial
validado no servidor. Nenhum endpoint usa `companyId` enviado pelo cliente.
As gravações, progresso e eventos de alteração são transaccionais. Erros de
validação são devolvidos como HTTP 400; uma configuração incompleta não pode
ser confirmada e recebe HTTP 409.
As transacções de leitura/escrita do onboarding usam o mesmo advisory lock
PostgreSQL para serializar alterações ao progresso. A navegação altera apenas
o passo actual; uma alteração efectiva dos dados obrigatórios invalida a
confirmação anterior e permite confirmar novamente. Os eventos de alteração e
confirmação são gravados na transacção correspondente.

## Interface

O wizard permite retomar passos, guardar e rever os dados reais consultados à
API. A revisão inclui identificação, actividade, dimensão, localização,
configuração financeira, módulos, fontes, disponibilidade, metas e utilizadores
já associados. Os valores vazios são apresentados como não informados. Os
campos com listas oficiais ainda não validadas são texto livre e estão
identificados como tal. Ao mudar de etapa com alterações por guardar, o OWNER
tem de confirmar explicitamente que pretende descartá-las; em falha de
persistência, os valores do formulário permanecem disponíveis. A página de
auditoria apresenta os detalhes/metadata dos últimos 100 eventos da empresa.

## Limitações e critérios pendentes

- Não existe catálogo oficial validado para tipo de entidade, classificação
  económica, classificação de dimensão ou localização administrativa; esses
  valores não são inferidos.
- A obrigatoriedade condicional de razão social e NIF ainda não está definida
  por natureza jurídica/modelo comercial, por isso não é aplicada uma regra
  fiscal presumida.
- Os módulos são guardados como selecção `enabled`; isto não implementa nem
  activa a funcionalidade operacional desses módulos. A migration não define
  `activatedAt`.
- As fontes de dados registam o método e a descrição, mas ainda não têm estado,
  período de origem ou validação por registo.
- O passo de utilizadores não convida nem cria membros; depende dos fluxos de
  convite do Módulo 01.
- Não são calculados Data Quality Score, benchmarks, diagnósticos ou estado
  `ACTIVA`; pertencem a módulos posteriores.
- Existem testes unitários de domínio, testes de rotas com mocks e testes da
  preservação do formulário. O teste concorrente simula o advisory lock; ainda
  não substitui testes de integração com PostgreSQL. Também não existem testes
  E2E do fluxo completo.
- O Módulo 01 continua uma dependência funcional aberta; a implementação do
  onboarding não declara o Módulo 01 nem o Módulo 02 concluídos.
