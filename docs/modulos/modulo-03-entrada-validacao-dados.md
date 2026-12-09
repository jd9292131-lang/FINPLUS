# Módulo 03 — Entrada, importação, validação e gestão de dados

## Objectivo e âmbito

Esta entrega acrescenta uma área de staging para preparar dados da empresa já
existente. Não cria outra empresa ou OWNER, não executa transacções
operacionais de vendas, compras, stock, tesouraria ou RH e não altera as regras
de autorização dos Módulos 01 e 02. Os registos confirmados ficam associados à
empresa da sessão autenticada e à respectiva importação.

Como a documentação técnica disponível não define contratos canónicos para os
campos de cada tipo de dados, os nomes dos campos e os mapeamentos são
configuráveis pelo OWNER. Esta flexibilidade não deve ser interpretada como
aprovação de um modelo contabilístico ou operacional.

## Funcionalidades implementadas

- Registo manual e preparação de ficheiros CSV UTF-8 e Excel `.xlsx`.
- Pré-visualização, associação configurável de colunas e edição paginada das
  linhas antes da confirmação.
- Limites de 10 MB, 5.000 registos e 50 colunas; livros Excel com mais de uma
  folha com dados e células com fórmulas são rejeitados.
- Validação configurável de texto, datas ISO, números e valores monetários
  nas moedas definidas em `CompanySettings`. Zero é aceite como valor e não é
  tratado como ausência.
- Estados de validação `VALID`, `WARNING` e `INVALID`; avisos, incluindo
  duplicados exactos, requerem confirmação explícita. Os duplicados não são
  eliminados automaticamente.
- Revisões versionadas do mapeamento e das linhas. Alterações concorrentes
  usam um advisory lock transaccional e controlo optimista de versão.
- Confirmação transaccional dos registos, do estado da importação e do evento
  de auditoria.
- Correcções com motivo, validação, versão e histórico. A origem original,
  incluindo os dados da linha e os metadados/hash do ficheiro, é preservada.
- Consulta de importações, proveniência e histórico limitada à empresa do
  contexto autenticado.

## API e autorização

Todas as operações são reservadas ao OWNER com sessão e membership ACTIVE.
O backend obtém a empresa exclusivamente do contexto de tenancy; `companyId`
enviado pelo cliente não determina nem altera o tenant.

| Operação | Endpoint |
|---|---|
| Consultar disponibilidade declarada, importações e registos | `GET /api/v1/dados` |
| Preparar um registo manual | `POST /api/v1/dados` |
| Preparar CSV ou `.xlsx` | `POST /api/v1/dados/importacoes` |
| Consultar/retomar uma importação | `GET /api/v1/dados/importacoes/{batchId}` |
| Guardar mapeamento e revisão | `PATCH /api/v1/dados/importacoes/{batchId}/revisao` |
| Confirmar registos válidos | `POST /api/v1/dados/importacoes/{batchId}/confirmacao` |
| Consultar proveniência e histórico de um registo | `GET /api/v1/dados/registos/{recordId}` |
| Corrigir um registo | `PATCH /api/v1/dados/registos/{recordId}` |

As alterações de importação, os snapshots de revisão, o histórico de correcções
e os eventos de auditoria são gravados nas transacções correspondentes. Falhas
de persistência ou de auditoria revertem a operação.

## Persistência e disponibilidade

Os metadados, as linhas de origem/revisão, os registos confirmados e o
histórico são guardados no PostgreSQL local da empresa. O ficheiro binário
original não é arquivado; conservam-se o nome sanitizado, formato, hash,
folha, cabeçalhos, linhas de origem e mapeamento.

O Módulo 03 não actualiza automaticamente os estados `N/A`, `SEM_DADOS` ou
`COM_DADOS` e não altera o estado da empresa para `ACTIVA`. A importação não
calcula indicadores ou alertas operacionais.

## Limitações e dependências pendentes

- A especificação disponível não define campos obrigatórios, formatos
  operacionais ou regras de consistência próprias para cada tipo de dados.
  Actualmente, a obrigatoriedade é configurada pelo OWNER no mapeamento.
- A fórmula e os critérios do Data Quality Score não estão definidos; não é
  calculada pontuação.
- Não há critérios aprovados para inferir a disponibilidade de dados ou
  activar módulos/empresa. Os estados são preservados sem inferência.
- A identificação de duplicados limita-se a correspondências exactas de tipo,
  período e valores normalizados. Semelhanças que exijam regras de negócio
  ficam para revisão futura.
- A aplicação da migration e os testes de integração PostgreSQL ficam
  pendentes de um ambiente de desenvolvimento explicitamente autorizado.
  Os testes unitários não substituem a validação de concorrência e rollback
  contra PostgreSQL real.
- Não existem ainda contratos operacionais para converter estes registos em
  movimentos contabilísticos, vendas, compras, inventário, caixa, bancos ou
  processamento de colaboradores.
- A documentação original e o dossier técnico divergem na denominação do
  Módulo 03; esta implementação segue o âmbito de entrada/importação/validação
  de dados descrito no dossier técnico, sem alterar a documentação aprovada.

Esta entrega não declara concluídos os Módulos 01, 02 ou 03.
