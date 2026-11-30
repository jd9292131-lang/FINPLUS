# FINPLUS — Dossier Técnico de Consolidação para Desenvolvimento V1.0

> Transcrição de consulta do PDF original: `FINPLUS_Dossier_Tecnico_Programador_V1_0(1).pdf`  
> Páginas no original: **76**.  
> **Fonte oficial:** o PDF original. Esta versão Markdown facilita pesquisa e consulta; tabelas, diagramas, elementos gráficos, cabeçalhos e disposição visual devem ser conferidos no PDF quando a apresentação visual for relevante.

---

## Página 1

FINPLUS
 DOSSIER TÉCNICO DE CONSOLIDAÇÃO
 PARA DESENVOLVIMENTO
 Plataforma de Diagnóstico Económico-Financeiro para Micro e PME em Angola
 Versão documental: V1.0 — consolidação para entrega ao programador
 Data: 30 de Novembro de 2026
Finalidade
Reunir a visão do produto, arquitectura conceptual, estrutura funcional, Master KPI Dictionary, biblioteca de fórmulas,
regras de integridade, scoring, auditoria e estado real de especificação. Este dossier serve como base de trabalho para
estimativa, desenho técnico e implementação controlada do MVP.
Regra de integridade documental
As decisões aprovadas são preservadas. Os pontos ainda em consolidação ou por especificar estão identificados como
tal. O programador não deve preencher lacunas com fórmulas, benchmarks, regras de scoring ou tecnologias presumidas
sem validação formal.

---

## Página 2

1. Estado do projecto e instruções ao programador
A FINPLUS já possui uma base conceptual e funcional estruturada. O objectivo do presente dossier não é reiniciar o
projecto, mas permitir que a equipa técnica compreenda o produto, estime o trabalho e implemente o que está
especificado, mantendo explícitas as matérias que exigem decisão.
Estado documental recuperado
Componente
Estado consolidado
Visão, objectivo e princípios
Definidos
Arquitectura funcional e fluxo central
Estruturados conceptualmente
MVP e módulos 01–02
Especificados como núcleo inicial
Módulos 03–04
Em consolidação técnica
Modelo conceptual de dados
Definido; modelo físico ainda por fechar
Master KPI Dictionary 001–100
Catálogo preservado; reconciliação e validação final em evolução
Auditoria dos 100 KPIs
Auditoria por blocos concluída; alterações/substituições registadas
Scoring global
Pesos/dimensões previamente aprovados; rastreabilidade ainda em consolidação
Rastreabilidade
001–010 concluída; bloco 011–020 identificado como ponto de continuidade em documento anterior
Stack, base de dados física, UX/UI e requisitos não funcionais
Por especificar com a equipa técnica
Testes, piloto e produção
Por executar
Orientação: distinguir sempre requisito aprovado, fórmula-base, hipótese técnica e matéria pendente. Não declarar o
sistema concluído apenas porque a arquitectura conceptual está documentada.

---

## Página 3

2. Identidade, objectivo e experiência do produto
Objectivo central do MVP: permitir que o empresário compreenda como está a sua empresa e o que deve fazer para
melhorar, sem precisar dominar contabilidade, finanças ou tecnologia.
Princípio de produto: complexidade por trás; simplicidade à frente. A plataforma deve ser utilizável por micro e PME em
Angola, incluindo utilizadores sem formação contabilística avançada. Não deve obrigar o utilizador a operar directamente
numa estrutura PGC/PGCA complexa.
Fluxo principal de valor
DADOS → KPIs → ANÁLISE → DIAGNÓSTICO → RECOMENDAÇÃO → PLANO DE ACÇÃO → EXECUÇÃO →
RESULTADO → NOVA ANÁLISE
A plataforma deve transformar dados empresariais em indicadores calculáveis, explicar resultados em linguagem simples,
evidenciar riscos e oportunidades e propor acções práticas. A IA apoia a explicação e a interacção, mas não substitui o
motor determinístico de cálculo.
3. Arquitectura e modo de aplicação
Modelo aprovado: arquitectura híbrida, com MVP Web/Cloud como base e opção de operação local/offline, com
sincronização quando existir conectividade. Esta é uma orientação de arquitectura; não significa que a sincronização
offline já esteja implementada.
Camadas funcionais previstas
 Interface do utilizador: cadastro, introdução/importação de dados, painel, diagnóstico e plano de acção.
 Gestão de empresas e utilizadores: multiempresa, perfis, permissões e isolamento de dados.
 Entrada e qualidade de dados: recolha, importação, validação, origem, período e estado dos dados.
 Motor de KPIs: cálculo determinístico das fórmulas aprovadas, controlo de dependências e estados de cálculo.
 Motor de diagnóstico e scoring: consolidação por dimensões, alertas e classificação, apenas quando existirem regras
aprovadas.
 Camada de IA: explicação, assistência conversacional e apoio às recomendações, sem inventar valores nem alterar
cálculos.
 Auditoria e histórico: registo de entradas, alterações, versões de fórmulas, execuções e resultados.
 Persistência e sincronização: armazenamento Cloud e mecanismo local/offline a especificar.
Regras essenciais de funcionamento
1. Dados obrigatórios em falta devem bloquear o cálculo dependente e gerar estado de ausência de dados (NODATA).
2. Zero informado é diferente de dado ausente; zero não pode ser convertido automaticamente em nulo.
3. Divisão por zero nunca deve ocorrer. O indicador deve seguir a regra específica do KPI: BLOCK, NODATA ou
CALCULATE.
4. Não gerar diagnóstico com indicadores inválidos, incompletos ou não calculáveis.
5. Guardar origem, período, versão e histórico dos dados e dos cálculos.
6. Reprocessamentos devem ser rastreáveis e reproduzíveis.

---

## Página 4

4. Master KPI Dictionary — estrutura obrigatória
O catálogo mantém exactamente 100 códigos, organizados em dez blocos de dez. É proibido renumerar, duplicar ou
acrescentar KPIs ao Master sem aprovação formal. A ficha técnica de cada KPI deve conter:
 Código único e nome oficial.
 Categoria e subcategoria.
 Definição funcional e definição técnica.
 Fórmula objectiva e variáveis utilizadas.
 Unidade de medida e periodicidade.
 Campos de entrada e origem dos dados.
 Validações e dependências.
 Tratamento de ZERO, N/A, NODATA e dados insuficientes.
 Estado de cálculo: CALCULATE, BLOCK ou NODATA, conforme regra aprovada.
 Regra de interpretação, scoring e benchmark contextual, quando validados.
 Dimensão de diagnóstico alimentada.
 Mensagem de alerta/recomendação.
 Versão, auditoria e critérios de aceitação.
Âncoras e decisões específicas recuperadas
 KPI 001: Receita.
 KPI 002: Crescimento.
 KPI 003: Ticket Médio (substitui Margem Bruta no código 003). Regra validada: NV=0 → BLOCK; dados obrigatórios
ausentes → NODATA; RL=0 com vendas informadas → CALCULATE, resultado 0 Kz.
 KPI 011: Giro de Activos. Activo médio igual a zero → bloquear e apresentar “Indicador não calculável — activo médio
igual a zero”.
 KPI 012: Autonomia. Activo Total igual a zero → bloquear; dados em falta → NODATA; Capital Próprio negativo deve ser
calculado.
 KPI 013: Endividamento. Activo Total igual a zero → bloquear; dados em falta → NODATA; Passivo Total zero deve ser
calculado segundo a fórmula validada.
 KPI 028: Saldo de Caixa.
 KPI 029: Fluxo de Caixa Líquido.
 KPI 035: Inadimplência.
 KPI 071: Score de Risco.
 KPI 100: Cross-sell/Upsell.
A lista acima é uma selecção de âncoras recuperadas, não substitui a tabela completa 001–100 que consta dos documentos históricos
anexados. Fórmulas ou regras não confirmadas não devem ser inferidas a partir apenas do nome do indicador.

---

## Página 5

5. Fórmulas, scoring e dimensões
A biblioteca Master Formulas anexada contém fórmulas-base organizadas por áreas. A própria documentação
classifica-as como fórmulas de referência sujeitas a validação metodológica antes da implementação definitiva. Cada
fórmula deve ser verificada quanto a definição, período, unidade, fonte, tratamento de zero/nulo, dependências, scoring e
benchmark.
Dimensões de scoring
A documentação do projecto regista pesos globais para dimensões D01–D12 e uma matriz de pesos por áreas. A matriz
integral e a sua correspondência KPI→dimensão devem ser transcritas da versão mais recente validada, evitando somar
pesos de matrizes diferentes ou assumir equivalências não documentadas.
Pesos por áreas recuperados no histórico
Rentabilidade 12; Liquidez 10; Tesouraria/Caixa 12; Endividamento 10; Eficiência 8; Vendas 8; Clientes 8; Stock 7;
Compras/Fornecedores 5. Estes valores são mantidos como registo histórico e não devem ser normalizados ou
redistribuídos sem confirmação da matriz oficial.
Regras de implementação
 Não calcular score quando faltarem indicadores obrigatórios para a dimensão.
 Evitar dupla contagem de fenómenos económicos entre KPIs.
 Separar valor calculado, classificação, benchmark e recomendação.
 Benchmarks devem ser contextualizados por sector, dimensão e modelo de negócio; não criar valores genéricos sem
fonte/validação.
 O score de risco deve ser explicável e rastreável até aos indicadores de origem.
6. IA, segurança e auditoria
A IA deve actuar como camada de assistência e explicação: traduzir resultados, responder a dúvidas sobre os dados da
própria empresa e apoiar a construção de recomendações. Não pode fabricar dados, alterar fórmulas, ultrapassar
bloqueios, apresentar estimativas como factos ou emitir conclusões quando a base de cálculo é inválida.
A solução deve prever autenticação, autorização por perfil, segregação multiempresa, confidencialidade, registo de
operações, histórico de versões, cópias de segurança e protecção dos dados. A implementação concreta dos controlos,
tecnologia e requisitos de desempenho/disponibilidade deve ser detalhada na especificação técnica.

---

## Página 6

7. Plano de desenvolvimento e critérios de passagem
Sequência de trabalho recomendada, respeitando as decisões existentes:
1. Fechar reconciliação final do Master 001–100 e as fichas ainda pendentes.
2. Completar matriz de dependências e rastreabilidade por blocos.
3. Validar fórmulas, unidades, periodicidade, fontes e regras ZERO/NODATA/BLOCK.
4. Fechar scoring, benchmarks e prevenção de dupla contagem.
5. Especificar os módulos de entrada/importação/validação e consolidar os módulos 03/04.
6. Converter modelo conceptual em modelo lógico/físico de base de dados.
7. Definir stack, integrações, sincronização e requisitos não funcionais.
8. Desenhar UX/UI e protótipos do fluxo Dashboard → Diagnóstico → Acção.
9. Implementar MVP e executar testes com dados controlados.
10. Realizar piloto com empresas seleccionadas antes de produção.
Critérios mínimos de aceitação
 Nenhum KPI pode ser calculado com campos obrigatórios em falta.
 Zero informado é preservado como valor válido quando a regra do KPI o permite.
 Divisões por zero são tratadas pela regra específica e nunca geram erro silencioso.
 Cada resultado apresenta período, origem e versão de cálculo.
 Alterações de dados e reprocessamentos ficam registados.
 A IA não contorna bloqueios nem inventa indicadores.
 Utilizadores de uma empresa não acedem aos dados de outra.
 Os resultados podem ser reproduzidos com os mesmos dados e a mesma versão de fórmula.
8. Limites desta consolidação
Este dossier reúne os documentos históricos recuperados e acrescenta uma orientação de entrega ao programador. Não
certifica que todos os 100 KPIs estejam fechados ao nível de fórmula, scoring, benchmark e mensagem. Permanecem por
concluir/confirmar: reconciliação final 001–100; fichas técnicas de todos os indicadores; dependências completas;
especificação integral dos módulos 03/04; modelo físico da base de dados; stack tecnológica; requisitos não funcionais;
UX/UI; plano de testes e piloto.
Documentos incorporados a seguir
A. Consolidação geral actualizada de 28/09/2026 (21 páginas).
B. Documento Mestre / MVP V1.0 e consolidação histórica (44 páginas).
C. Master Formulas — biblioteca de fórmulas-base (5 páginas).
Nota final ao programador: utilizar os anexos como fonte documental, respeitar as versões e estados indicados e
submeter qualquer lacuna técnica ou metodológica para decisão antes de codificar comportamentos que afectem os
resultados financeiros.

---

## Página 7

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 1
 PLATAFORMA INTELIGENTE DE
DIAGNÓSTICO ECONÓMICO-FINANCEIRO
 PARA MICRO E PME EM ANGOLA
 CONSOLIDAÇÃO GERAL ATUALIZADA
 Versão documental: Consolidação de trabalho — 28 de Setembro de 2026
Finalidade deste documento
Preservar numa única base documental o que já foi construído, aprovado ou fechado na plataforma, incorporando
as decisões posteriores ao último PDF consolidado e indicando claramente onde o desenvolvimento parou.
Regra de integridade: não repetir trabalho já concluído, não inventar lacunas históricas, não renumerar os 100 KPIs e
não alterar decisões fechadas sem registo.
 Documento de controlo do projeto

---

## Página 8

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 2
1. ESTADO ATUAL DO PROJETO
A plataforma já ultrapassou a fase de conceito. Existe uma base funcional e metodológica estruturada: visão do
produto, arquitetura funcional, MVP, módulos iniciais, modelo conceptual de dados, regras de qualidade e
rastreabilidade, Master KPI Dictionary, auditoria dos 100 KPIs, matriz de dependências/rastreabilidade e Scoring
V1.0.
Componente
Estado em 28/09/2026
Visão e objetivo
Definidos
Princípios de construção
Fechados como regras de projeto
Arquitetura funcional
Estruturada como base do produto
Ecossistema / fluxo central
Estruturado conceptualmente
MVP V1.0
Especificado como núcleo funcional
Módulos iniciais
Módulos 01–02 especificados; 03/04 em consolidação técnica
Modelo conceptual de dados
Definido
Master KPI Dictionary
Catálogo 001–100 preservado; validação/reconciliação em evolução
Auditoria dos 100 KPIs
Concluída por blocos; alterações e substituições registadas
Scoring V1.0
Pesos globais D01–D12 aprovados; rastreabilidade em construção
Rastreabilidade KPI
001–010 concluída; próximo bloco 011–020
Próximo ponto de trabalho
Rastreabilidade KPI-011–020, sem repetir 001–010
Conclusão de estado: o trabalho não deve regressar à arquitetura inicial nem reabrir material já concluído. A próxima
camada deve partir diretamente da matriz de rastreabilidade 011–020.

---

## Página 9

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 3
2. PRINCÍPIOS QUE FICAM PRESERVADOS
●
A plataforma deve ser simples para o empresário e tecnicamente rigorosa por trás.
●
A experiência não deve exigir conhecimento contabilístico avançado nem obrigar o utilizador a operar
diretamente segundo uma estrutura PGC/PGCA complexa.
●
Complexidade por trás; simplicidade à frente.
●
Não inventar lacunas históricas: quando uma decisão não estiver recuperada ou validada, deve ser marcada
como pendente.
●
Não criar KPI 101: o Master contém exatamente 100 posições, 001–100.
●
Códigos e decisões fechadas não devem ser renumerados ou substituídos sem registo.
●
Separar fórmula objetiva, regra técnica, regra de scoring e benchmark contextual.
●
Separar SEM DADOS, N/A e ZERO.
●
Manter a cadeia dado → validação → cálculo → KPI → score → diagnóstico → alerta/recomendação → plano de
ação.
●
Evitar dupla contagem no scoring através da matriz de dependências.
●
Cálculos críticos devem ser determinísticos e auditáveis; a IA funciona como camada de apoio à interpretação,
explicação e recomendação.
●
Permitir reprocessamento seletivo quando dados ou inputs forem corrigidos, recalculando apenas os KPIs
afetados e as respetivas dependências.
Fluxo central do produto
DADOS → QUALIDADE → KPIs → ANÁLISE → DIAGNÓSTICO → RECOMENDAÇÃO → PLANO DE AÇÃO → MONITORIZAÇÃO →
NOVO DIAGNÓSTICO

---

## Página 10

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 4
3. ARQUITETURA FUNCIONAL E ECOSSISTEMA
A arquitetura foi concebida em camadas para separar dados operacionais, processamento analítico, resultados e
experiência do utilizador.
Camada
Função
Experiência / Frontend
Onboarding, formulários, indicadores, diagnóstico, alertas, recomendações e acompanhamento.
Backend / API
Regras de negócio, autenticação, permissões, orquestração e serviços.
Dados
Empresas, períodos, contas, transações, clientes, fornecedores, ativos, passivos, financiamentos, capital
próprio e histórico.
Qualidade e validação
Validação estrutural/semântica, duplicados, dados em falta, consistência, origem e versionamento.
Motor de KPIs
Cálculos determinísticos, dependências, normalização, histórico e reprocessamento.
Scoring
Scores por KPI/dimensão e Score Global com pesos aprovados.
Diagnóstico
Transformação dos resultados em estados, alertas, prioridades e recomendações.
IA
Explicação contextual, apoio à interpretação e recomendação; não substitui cálculos determinísticos.
Auditoria
Rastreabilidade, alterações, versões, origem dos dados e resultados.
Fluxo funcional principal
Empresa → configuração → entrada/importação de dados → validação → cálculo dos KPIs → scoring → diagnóstico
→ recomendações → plano de ação → monitorização → novo diagnóstico.
Princípio de dependência: Arquitetura → Dados → KPIs → Diagnóstico → Recomendações → Dashboard inteligente.

---

## Página 11

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 5
4. MÓDULOS E ESPECIFICAÇÕES JÁ CONSTRUÍDAS
A base documental já estruturou o MVP e os módulos iniciais. O Módulo 03 é a próxima camada crítica porque
garante que os dados que alimentam os KPIs sejam confiáveis.
Módulo
Conteúdo consolidado
Estado
01 — Autenticação e gestão de
acesso
Utilizadores, autenticação, perfis/permissões e controlo de acesso.
Especificado
02 — Gestão da empresa /
configuração
Empresa, atividade, localização, dimensão, moeda, exercício, timezone, módulos e
estados de onboarding.
Especificado
03 — Entrada, importação e
qualidade de dados
Manual, Excel/CSV, templates, mapeamento, validação estrutural/semântica,
duplicados, dados em falta, correção, reprocessamento, origem, rastreabilidade,
versionamento e Data Quality Score.
Próximo núcleo
técnico
04 — Gestão e recolha de dados
financeiros
Dados financeiros e operacionais necessários ao motor analítico, com regras de
origem, período, validação e histórico.
Consolidar com
M03/modelo de dados
Estados da empresa já definidos conceptualmente: DRAFT, ONBOARDING, CONFIGURADA, AGUARDA DADOS e
ACTIVA.

---

## Página 12

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 6
5. MODELO CONCEPTUAL DE DADOS
O modelo foi desenhado para permitir que a plataforma esconda a complexidade contabilística sem perder rigor
técnico.
Entidade
Papel no sistema
Empresa
Unidade empresarial e contexto do diagnóstico.
Período
Janela temporal do dado e do cálculo.
Conta
Estrutura interna para classificação e agregação.
Transação
Movimento económico/financeiro de origem.
Receita
Entradas económicas associadas a vendas/serviços.
Custo
Custos associados à atividade.
Despesa
Despesas operacionais e outras despesas.
Cliente
Entidade compradora / devedora.
Fornecedor
Entidade fornecedora / credora.
Contas a Receber
Valores devidos por clientes.
Contas a Pagar
Valores devidos a fornecedores/outros.
Ativo
Recursos económicos controlados pela empresa.
Passivo
Obrigações da empresa.
Financiamento
Empréstimos e outras dívidas financeiras.
Capital Próprio
Recursos próprios e resultado acumulado.
KPI
Definição do indicador.
Resultado do KPI
Valor calculado para empresa/período.
Score
Normalização/pontuação do indicador.
Diagnóstico
Interpretação do conjunto de resultados.
Recomendação
Ação sugerida com base no diagnóstico.
Plano de Ação
Ações, responsáveis, prazos e acompanhamento.
Histórico/Auditoria
Rastreabilidade das alterações e versões.
Regras de integridade já estabelecidas: PK/FK, UNIQUE, NULL/NOT NULL, DEFAULT, índices, versionamento, origem do
dado, período, validação, histórico e reprocessamento.

---

## Página 13

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 7
6. MASTER KPI DICTIONARY — ESTRUTURA E GOVERNAÇÃO
O Master KPI Dictionary é o componente central da plataforma. A regra de projeto é manter exatamente 100 KPIs,
com códigos permanentes 001–100.
Estrutura obrigatória por KPI
●
Código único e permanente.
●
Nome oficial.
●
Categoria/subcategoria.
●
Objetivo/finalidade.
●
Definição técnica.
●
Fórmula objetiva.
●
Dados de entrada/origem.
●
Unidade.
●
Periodicidade.
●
Dependências.
●
Tratamento de zero, N/A, SEM DADOS e dados insuficientes.
●
Regra técnica.
●
Regra de scoring.
●
Benchmark contextual.
●
Diagnóstico/alerta.
●
Ação/recomendação.
●
Indicadores relacionados.
●
Validação e versão.
Critérios de validação adotados
Para cada KPI, a validação deve considerar: código/nome; objetivo; definição técnica; fórmula objetiva; dados de
entrada; regra técnica; regra de scoring; benchmark contextual; periodicidade; dependências; KPIs/dimensões
alimentados; duplicações/sobreposições.
Regra adicional: o score nunca substitui o valor bruto do KPI. KPI e score são armazenados separadamente.

---

## Página 14

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 8
7. CATÁLOGO MASTER KPI 001–100
Lista consolidada do catálogo, preservando as posições. As posições explicitamente marcadas como
validação/em aberto não devem ser preenchidas por suposição.
Código
Nome / estado
001
Receita Total
002
Crescimento da Receita
003
Margem Bruta
004
Margem Operacional
005
Margem Líquida
006
EBITDA
007
Margem EBITDA
008
ROA
009
ROE
010
Ponto de Equilíbrio
011
Giro dos Activos
012
Autonomia Financeira
013
Endividamento Total
014
Dívida Financeira / Activo
015
Dívida Financeira / EBITDA
016
Cobertura de Juros
017
Dívida Líquida / EBITDA
018
Posição histórica — validação
019
Posição histórica — validação
020
Posição histórica — validação
021
Endividamento Geral
022
Posição conforme reconciliação — validar
023
Posição conforme reconciliação — validar
024
Posição conforme reconciliação — validar
025
Posição conforme reconciliação — validar
Código
Nome / estado
026
Posição conforme reconciliação — validar
027
Liquidez Imediata
028
Saldo de Caixa
029
Fluxo de Caixa Líquido
030
Geração de Caixa Operacional
031
Cobertura do CAPEX por FCO
032
Taxa de Retenção de Resultados
033
Imobilização do Capital Próprio
034
Intensidade do Activo Fixo
035
Conversão de EBITDA em FCO
036
Peso do Passivo Corrente
037
Em aberto
038
Cobertura por Caixa e Equivalentes
039
Em aberto
040
Fluxo de Caixa Livre
041
Concentração de Fornecedores
042
Giro de Stock

---

## Página 15

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 9
Código
Nome / estado
043
Stock Médio
044
Cobertura de Stock
045
Stock Mínimo
046
Nível de Serviço
047
Stock Excedente
048
Taxa de Ruptura de Stock
049
Taxa de Perdas de Stock por quantidade
050
Follow-up por Clientes
Código
Nome / estado
051
Lucro Líquido por Funcionário
052
Facturamento Total
053
Margem de FCO sobre Receita
054
Despesas Operacionais %
055
Ciclo de Vendas
056
Dívida do Património Líquido
057
Metas de Vendas de Negócios Fechados
058
Receita Recorrente Mensal
059
Ciclo Operacional (dias)
060
Crescimento do Lucro %
061
Crescimento EBITDA %
062
Crescimento Clientes %
063
Crescimento Ticket Médio
064
Execução Orçamental
065
CAC
066
LTV
067
LTV/CAC
068
Conversão de Leads
069
Custo por Lead
070
Receita por Canal
071
Score de Risco Financeiro
072
Índice de Sustentabilidade Financeira
073
Multiplicador do Capital Próprio
074
Conversão do VA em Resultado
075
D&A;/Receita
Código
Nome / estado
076
Custo de Pessoal por Hora
077
VA/Receita
078
VA/Hora Base
079
EBITDA/Hora
080
Receita/Hora Base
081
EBITDA/Colaborador
082
VA/Custo Pessoal
083
Custo Pessoal/Colaborador
084
Custo Pessoal/Receita
085
VA/Colaborador
086
Receita/Colaborador

---

## Página 16

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 10
Código
Nome / estado
087
Solvabilidade Geral
088
Demonstrações de vendas na região
089
Rotação do Ativo Circulante
090
Rotação do Ativo Fixo
091
Intensidade de Capital
092
Cobertura de Ativos Fixos por Capitais Permanentes
093
Exposição Cambial Líquida
094
Dívida Financeira em Moeda Estrangeira / Dívida Total
095
Concentração da Dívida Financeira por Credor
096
Custo Médio da Dívida Financeira
097
Prazo Médio da Dívida Financeira
098
Dívida Financeira CP / Dívida Financeira Total
099
Metas de Vendas
100
Número de Vendas Cruzadas e Upsells

---

## Página 17

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 11
8. PRINCIPAIS ALTERAÇÕES E DECISÕES PRESERVADAS
Elemento
Decisão consolidada
Limite do Master
Exatamente 100 KPIs; não criar 101.
KPI 045
Stock Mínimo, com preferência de gestão por produto/SKU e não apenas agregado.
KPI 046
Nível de Serviço.
KPI 052
Facturamento Total.
KPI 053
Margem de FCO sobre Receita.
KPI 055
Ciclo de Vendas.
KPI 066
LTV = Ticket × Frequência × Vida × Margem; sem histórico suficiente para vida/retenção, resultado N/A.
KPI 071
Score de Risco Financeiro composto 0–100; maior pontuação representa melhor condição.
KPI 072
Índice de Sustentabilidade Financeira composto 0–100.
KPI 088
Posição revista na evolução posterior; preservar decisão mais recente e histórico.
KPI 090
Rotação do Ativo Fixo.
KPI 091
Intensidade de Capital, com definição reconciliada a partir do histórico.
KPI 100
Número de Vendas Cruzadas e Upsells.
PGC/PGCA
Não é a experiência principal do utilizador; a complexidade contabilística fica por trás.
Scoring
Normalização 0–100 por dimensão, com pesos globais D01–D12.

---

## Página 18

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 12
9. AUDITORIA E SUBSTITUIÇÕES 031–040
A auditoria dos 100 KPIs foi organizada em dez blocos de dez. O objetivo foi eliminar duplicações, sobreposições e
indicadores sem decisão analítica própria.
Código
Substituição / definição
Estado documental
031
Cobertura do CAPEX por FCO = FCO / CAPEX × 100
Aprovado em auditoria
032
Taxa de Retenção de Resultados = (RL − Dividendos) / RL × 100
Aprovado em auditoria
033
Imobilização do Capital Próprio = Activos Fixos / Capital Próprio × 100
Aprovado em auditoria
034
Intensidade do Activo Fixo = Activos Fixos / Activo Total × 100
Aprovado em auditoria
035
Conversão de EBITDA em FCO = FCO / EBITDA × 100
Aprovado em auditoria
036
Peso do Passivo Corrente = Passivo Corrente / Passivo Total × 100
Aprovado em auditoria
037
Em aberto
Não preencher sem validação
038
Cobertura por Caixa e Equivalentes = (Caixa + Equivalentes) / Passivo Corrente ×
100
Preservado
039
Em aberto
Não preencher sem validação
040
Fluxo de Caixa Livre = FCO − CAPEX
Aprovado em auditoria
A auditoria também identificou sobreposições históricas envolvendo Margem Líquida, ROA, ROE, Giro/Rotação dos
Ativos, Cobertura de Juros, Dívida Financeira/EBITDA, Dívida Líquida/EBITDA, Autonomia Financeira, CCC, DIO, DSO,
DPO, NFM, Tesouraria Líquida e Dívida Financeira CP/Total. A regra adotada é manter apenas indicadores com função
analítica própria e controlar dupla contagem.

---

## Página 19

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 13
10. BLOCO 015–017 — AMBIGUIDADE RESOLVIDA E
FECHADA
Em 27/09/2026 foi resolvida a ambiguidade dos KPIs 015–017. Esta decisão é posterior ao PDF consolidado de
11/09 e, portanto, passa a integrar esta versão atualizada.
KPI
Definição / fórmula
Regras técnicas principais
015
Dívida Financeira / EBITDA = Dívida Financeira Total ÷
EBITDA
Inclui empréstimos/financiamentos e dívida financeira CP/LP. Caixa não
é deduzida. EBITDA = 0 → N/A. EBITDA < 0 pode preservar o valor
bruto, mas não recebe scoring convencional.
016
Cobertura de Juros = EBIT ÷ Despesas Financeiras
Considerar juros/encargos elegíveis. Despesas financeiras = 0 → N/A.
Ausência de dados → SEM DADOS. É um KPI derivado de
bases/agregações já calculadas.
017
Dívida Líquida / EBITDA = (Dívida Financeira Total −
Caixa/Equivalentes) ÷ EBITDA
Caixa válida na mesma data. EBITDA ≤ 0 não recebe scoring
convencional. Inputs/períodos devem ser compatíveis.
Classificação de dependência: 015 e 017 são KPIs de base; 016 é derivado. Valor bruto e score permanecem separados.
Regra de processamento fechada: dados → validação → normalização → conjunto do período → KPIs base → KPIs
derivados → compostos → validação → histórico → scoring → diagnóstico/alertas. O recálculo deve ser seletivo,
apenas para KPIs afetados e respetivas dependências.

---

## Página 20

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 14
11. SCORING GLOBAL V1.0 — PESOS APROVADOS
Os pesos globais das 12 dimensões foram aprovados e totalizam 100%.
Dimensão
Nome
Peso
D01
Rentabilidade
12%
D02
Liquidez
10%
D03
Tesouraria e Caixa
12%
D04
Endividamento
10%
D05
Eficiência Operacional
8%
D06
Vendas
8%
D07
Clientes
8%
D08
Stock
7%
D09
Compras e Fornecedores
5%
D10
Investimento e Activos
7%
D11
Produtividade
5%
D12
Risco e Sustentabilidade
8%
TOTAL
100%
Fórmula do Score Global
Score Global = (D01×12%) + (D02×10%) + (D03×12%) + (D04×10%) + (D05×8%) + (D06×8%) + (D07×8%) +
(D08×7%) + (D09×5%) + (D10×7%) + (D11×5%) + (D12×8%)
Princípios de scoring
●
Cada dimensão é normalizada para 0–100.
●
O valor bruto do KPI permanece visível e auditável.
●
Ausência de dados não deve ser convertida em zero.
●
Denominador inválido produz N/A, não infinito nem classificação artificial.
●
Quando EBITDA ≤ 0, múltiplos dívida/EBITDA não recebem scoring convencional.
●
KPIs altamente relacionados não devem contar duas vezes o mesmo fenómeno.
●
Benchmarks devem ser contextualizados por setor, dimensão, modelo de negócio e período quando houver
base válida.

---

## Página 21

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 15
12. MATRIZ DE RASTREABILIDADE — ESTADO ATUAL
A matriz operacional foi construída com base nas fontes do projeto: Documento Mestre, MVP V1.0, Master KPI
Dictionary V1.0, Scoring V1.0, especificações dos módulos e Auditoria V1.0.
Cadeia de rastreabilidade fechada para KPI 001–010
Campo → validação → fórmula → score → dimensão → diagnóstico/alerta → auditoria
●
A matriz 001–010 foi concluída.
●
O princípio de rastreabilidade é manter cada KPI ligado aos dados que o alimentam e às consequências
analíticas que produz.
●
A regra N/A / SEM DADOS / ZERO deve ser mantida em toda a cadeia.
●
A rastreabilidade serve também para impedir dupla contagem e permitir auditoria/reprocessamento.
Ponto exato de paragem
Iniciar o bloco de rastreabilidade KPI-011–020, mantendo a mesma matriz e sem repetir KPI-001–010.
Este é o ponto de continuidade oficial deste documento. Não é necessário voltar à arquitetura, aos módulos já
especificados, aos KPIs 001–010 ou ao desenho inicial do scoring.

---

## Página 22

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 16
13. DICIONÁRIO DE DADOS FINANCEIROS E REGRAS DE
QUALIDADE
Foi definida uma estrutura de Dicionário de Dados Financeiros para tornar explícita a origem e utilização de cada
campo.
Campo de controlo
Função
Campo
Nome técnico/funcional do dado.
Definição
Significado operacional.
Tipo
Tipo de dado esperado.
Obrigatório
Indica se é necessário para o cálculo/processo.
Origem
Fonte do dado.
Validação
Regra de qualidade aplicável.
Fórmula
Cálculo, quando o campo for derivado.
Dependências
Outros campos/KPIs necessários.
Periodicidade
Frequência de atualização/cálculo.
Editor
Origem/responsável pela alteração.
Histórico
Registo de versões/alterações.
KPI alimentado
Indicadores que utilizam o campo.
Regras de qualidade já definidas
●
Validar estrutura antes do cálculo.
●
Validar semântica e coerência dos dados.
●
Detetar duplicados.
●
Identificar dados em falta.
●
Registar origem e versão.
●
Permitir correção e reprocessamento.
●
Distinguir dado inexistente de valor zero.
●
Não aceitar um lote sem cumprir os critérios de qualidade definidos.
●
Manter rastreabilidade do dado original até ao resultado analítico.

---

## Página 23

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 17
14. BIBLIOTECA DE FÓRMULAS E GOVERNANÇA DE
CÁLCULO
A biblioteca de fórmulas-base foi criada como referência de trabalho. Uma fórmula-base só entra em produção
depois de validada segundo definição, período, unidade, inputs, zero/nulo, regra técnica, scoring e benchmark.
Área
Exemplos de fórmulas-base recuperadas
Vendas
Receita Total = Σ Vendas; Ticket Médio = Receita Total / Nº de Vendas; Receita por Cliente = Receita Total / Nº de
Clientes Ativos.
Rentabilidade
Margem Bruta = Lucro Bruto / Receita × 100; Margem Operacional = Lucro Operacional / Receita × 100; Margem
Líquida = Lucro Líquido / Receita × 100.
Liquidez
Liquidez Corrente = Ativo Circulante / Passivo Circulante; Liquidez Seca = (Ativo Circulante − Inventários) / Passivo
Circulante; Liquidez Imediata = Disponibilidades / Passivo Circulante.
Caixa
Fluxo de Caixa Líquido = Entradas − Saídas; Geração de Caixa Operacional = Recebimentos Operacionais −
Pagamentos Operacionais.
Clientes
Inadimplência = Valores Vencidos / Total a Receber × 100; Taxa de Recebimento = Valores Recebidos / Valores
Faturados × 100.
Stock
Giro de Stock = consumo/custo associado ao stock médio; Cobertura de Stock em função do stock disponível e
consumo médio.
Crescimento
Crescimento = (Valor Atual / Valor Anterior − 1) × 100, quando o denominador for válido.
Marketing
CAC = Custos de Marketing e Vendas / Novos Clientes; LTV/CAC = LTV / CAC.
Produtividade
Produtividade = Output Produzido / Recursos Utilizados.
Nota: fórmulas históricas cuja posição final ainda esteja em validação não devem ser tratadas como decisões fechadas
apenas por aparecerem numa biblioteca de fórmulas.

---

## Página 24

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 18
15. MOTOR DE DIAGNÓSTICO, ALERTAS E IA
O diagnóstico não é simplesmente uma soma de indicadores. A plataforma deve transformar resultados validados
em interpretação e ação, respeitando dependências e contexto.
Etapa
Regra
1. Dados
Receber/importar e identificar origem, período e versão.
2. Qualidade
Validar estrutura, semântica, duplicados e dados em falta.
3. Cálculo
Calcular KPIs base e depois derivados/compostos segundo dependências.
4. Score
Aplicar regras de scoring e normalização apenas onde os dados forem válidos.
5. Diagnóstico
Interpretar resultados, contexto e alertas.
6. Recomendação
Traduzir problemas prioritários em ações práticas.
7. Plano de ação
Registar ação, prazo, responsável e acompanhamento.
8. Monitorização
Comparar períodos e reprocessar quando os dados forem corrigidos.
Papel da IA
A IA pode explicar o que os números significam, contextualizar o diagnóstico e apoiar recomendações. Não deve
inventar valores, substituir fórmulas determinísticas, alterar scores sem regra documentada ou transformar ausência
de dados em conclusão.

---

## Página 25

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 19
16. O QUE ESTÁ FECHADO, EM CONSOLIDAÇÃO E AINDA
NÃO FECHADO
Estado
Itens
FECHADO / APROVADO
Visão; princípios; arquitetura conceptual; MVP base; Módulos 01–02; modelo conceptual de dados; regra de
exatamente 100 KPIs; auditoria por blocos; decisões relevantes do Master; Scoring Global V1.0 e pesos D01–D12;
resolução 015–017; rastreabilidade 001–010.
EM CONSOLIDAÇÃO
Reconciliação final do Master 001–100; matriz completa de dependências; regras detalhadas de scoring por KPI;
benchmarks contextuais; especificação integrada Módulo 03/04; rastreabilidade 011–020 em diante.
AINDA NÃO FECHADO
Modelo lógico/físico definitivo da base de dados; stack tecnológica definitiva; requisitos não funcionais completos;
UX/UI final; protótipos completos; testes com dados controlados; piloto e produção.
Importante: 'em consolidação' não significa voltar ao início. Significa completar a camada atual com as decisões já
tomadas.

---

## Página 26

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 20
17. PONTO EXATO DE CONTINUIDADE — 28/09/2026
O trabalho parou imediatamente antes de iniciar a rastreabilidade do bloco 011–020.
Próxima tarefa oficial
Construir a Matriz de Rastreabilidade KPI-011–020, usando a mesma estrutura já fechada para 001–010.
Estrutura a manter para cada KPI
●
Código e nome oficial.
●
Dados/campos de entrada.
●
Fonte/origem.
●
Validações.
●
Fórmula objetiva.
●
Regra técnica.
●
Tratamento de ZERO / N/A / SEM DADOS.
●
Regra de scoring.
●
Dimensão D01–D12 alimentada.
●
Dependências com outros KPIs.
●
Diagnóstico/alerta alimentado.
●
Auditoria e rastreabilidade.
KPIs 015–017 já têm as definições reconciliadas e fechadas; portanto, não devem ser reabertos durante a
construção da matriz, salvo se surgir uma inconsistência documental objetiva.
Sequência recomendada a partir daqui
011–020 → 021–030 → 031–040 → 041–050 → 051–060 → 061–070 → 071–080 → 081–090 → 091–100 →
consolidação final da matriz → validação de dependências → especificação técnica M03/M04 → modelo
lógico/físico → implementação controlada.

---

## Página 27

Plataforma Inteligente de Diagnóstico Económico-Financeiro — Consolidação 28/09/2026
Página 21
18. CONTROLO DOCUMENTAL E FONTES DE
CONSOLIDAÇÃO
Este PDF foi produzido como uma nova consolidação do projeto, combinando a documentação existente na
Biblioteca com as decisões posteriores registadas no histórico de trabalho até 28/09/2026.
Documento / fonte de trabalho
Utilização na consolidação
Documento Mestre — Plataforma Inteligente de Diagnóstico
PME Angola V1.0
Visão, princípios, arquitetura, fases, entidades, regras de integridade.
MVP V1.0
Núcleo funcional e módulos iniciais.
Consolidado V1.0 — 07/09/2026
Consolidação histórica e auditoria do Master.
Consolidado atualizado — 11/09/2026
Atualização de arquitetura, módulos, KPIs, auditoria e próximos passos.
Documento completo histórico atualizado
Alterações posteriores dos KPIs e preservação do histórico.
Master Formulas — KPIs PME Angola
Biblioteca de fórmulas-base.
Decisões de trabalho de 23–27/09/2026
Scoring V1.0, pesos globais, matriz operacional, rastreabilidade 001–010 e resolução
015–017.
Regra de versionamento
Cada alteração relevante deve gerar nova versão ou registo de decisão. Decisões fechadas não devem ser
alteradas silenciosamente. O documento mestre deve permanecer alinhado com as especificações funcionais e
técnicas.
 FIM DA CONSOLIDAÇÃO — VERSÃO DE TRABALHO 28/09/2026

---

## Página 28

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Consolidado V1.0
Página 1
 PLATAFORMA INTELIGENTE DE DIAGNÓSTICO
ECONÓMICO-FINANCEIRO PARA MICRO E PME EM
 ANGOLA
 DOCUMENTO CONSOLIDADO DO PROJECTO — V1.0
 Consolidação das decisões, arquitectura, MVP, modelo conceptual, regras de dados e Master KPI
 Dictionary trabalhados até ao ponto actual.
 Data de consolidação: 07 de Setembro de 2026
 Regra documental: preservar decisões fechadas, não inventar lacunas históricas e distinguir
 claramente conteúdo validado, conteúdo em especificação e itens ainda em aberto.

---

## Página 29

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Consolidado V1.0
Página 2
1. VISÃO EXECUTIVA DO PROJECTO
 A plataforma tem como objectivo transformar dados económicos, financeiros, comerciais e operacionais de micro e
PME em Angola em informação de gestão accionável.
 O princípio central é: DADOS → KPIs → ANÁLISE → DIAGNÓSTICO → RECOMENDAÇÃO → PLANO DE
ACÇÃO → EXECUÇÃO → RESULTADO → NOVA ANÁLISE.
 A experiência deve esconder a complexidade técnica e apresentar ao empresário respostas simples: Como está a
empresa? O que está errado? Por que está errado? Qual é o impacto? O que fazer? A situação melhorou?
 Cálculos financeiros e regras críticas devem ser determinísticos, auditáveis e rastreáveis. A IA deve apoiar
interpretação e recomendação onde acrescenta valor, sem substituir o motor matemático.
2. PRINCÍPIOS DE CONSTRUÇÃO
 Sem repetição de indicadores ou fórmulas.
 Especificidade: cada requisito deve ter finalidade clara.
 Sem informação inventada; lacunas permanecem explícitas até recuperação/validação.
 Coerência entre dados, KPIs, diagnóstico, interface e arquitectura.
 Separação entre obrigatório no MVP e evolução futura.
 Contexto angolano com rigor financeiro.
 IA apenas onde acrescenta valor.
 Construção por etapas e controlo de versão.
3. ARQUITECTURA FUNCIONAL E ECOSSISTEMA
Código
Módulo
Escopo
01
Autenticação e Gestão de Acesso
Contas, login, sessões, perfis, permissões, segurança e auditoria
02
Onboarding e Configuração da Empresa
Cadastro, contexto, parâmetros, módulos e estado
03
Entrada/Importação/Validação de Dados
Excel/CSV/manual, mapeamento, validação e qualidade
04
Financeiro
Receitas, custos, despesas, resultados e margens
05
Tesouraria
Caixa, bancos, recebimentos, pagamentos e fluxo de caixa
06
Vendas
Vendas, crescimento, ticket, produtos e margem
07
Clientes
Clientes, concentração, churn e inadimplência
08
Produtos/Stock
Produtos, custos, margens e stock
09
Motor de KPIs
Cálculo, score, tendência e interpretação
10
Diagnóstico
Regras, evidências, severidade e prioridade
11
Recomendações
Acções sugeridas e fundamentação
12
Plano de Acção
Responsáveis, prazos, metas e estado
13
Dashboard
Visão integrada da saúde empresarial
14
Administração/Auditoria
Administração e controlo operacional
4. FLUXO DE NAVEGAÇÃO E EXPERIÊNCIA
REGISTO → LOGIN → ONBOARDING → MINHA EMPRESA → ENTRADA DE DADOS → VALIDAÇÃO → KPIs →
DASHBOARD → DIAGNÓSTICO → RECOMENDAÇÕES → PLANO DE ACÇÃO → MONITORIZAÇÃO → NOVO
DIAGNÓSTICO.
Caminho mínimo do empresário: Dashboard → Diagnóstico → Acção.

---

## Página 30

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Consolidado V1.0
Página 3
Principais telas: Login, Registo, Onboarding, Empresa, Dashboard, Importação, Financeiro, Tesouraria, Vendas,
Clientes, Produtos, KPIs, Diagnóstico, Recomendações, Plano de Acção, Monitorização e Configurações.
5. MÓDULOS JÁ ESPECIFICADOS
Módulo 01 — Autenticação e Gestão de Acesso
Actores: Administrador da Plataforma, Proprietário da Empresa, Gestor, Contabilista, Operador e Consultor.
Funcionalidades: registo, verificação, login/logout, recuperação de palavra-passe, sessões, perfis/permissões,
convites, activação/desactivação, eventos de segurança, preparação para MFA/2FA e protecção contra tentativas
abusivas.
Módulo 02 — Onboarding e Configuração da Empresa
Inclui cadastro da empresa, actividade económica, localização, dimensão, moeda, exercício, módulos activos, fontes
de dados, disponibilidade de dados, metas, associação de utilizadores, revisão antes da activação e estados DRAFT,
ONBOARDING, CONFIGURADA, AGUARDA DADOS e ACTIVA.
Módulo 03 — Entrada/Importação/Validação de Dados
Definido como próximo núcleo de especificação: Excel, CSV, registo manual, mapeamento, validação, qualidade,
duplicação, completude, consistência, actualidade, validade, correcção/reprocessamento, origem, rastreabilidade e
Data Quality Score.
Módulo 04 — Gestão e Colecção de Dados Financeiros
A estrutura definida deve permitir recolher e preparar dados de receitas, custos, despesas, resultados, contas,
transacções, clientes, fornecedores, contas a receber/pagar, activos, passivos, financiamentos e capitais próprios
para alimentar o motor de KPIs.
6. MODELO DE DADOS — BASE CONCEPTUAL
Entidades centrais: Company → Period → Account → Transaction → Revenue/Cost/Expense → Client/Supplier
→ Accounts Receivable/Payable → Asset → Liability → Financing → Equity → KPI.
No onboarding, foram também definidos: companies, company_activities, company_locations, company_settings,
company_modules, company_data_sources, company_goals e company_onboarding.
Princípios de integridade: identificadores únicos, relações por chaves, validação de NIF quando aplicável, moeda
principal antes de cálculos financeiros, datas válidas de exercício, estados explícitos, histórico e auditoria.
7. REGRAS IMPORTANTES DE DADOS
 N/A ≠ SEM DADOS ≠ ZERO. Ausência de dados nunca deve ser convertida automaticamente em zero.
 Cada dado relevante deve manter origem, período e estado de validação.
 Deve existir reprocessamento de KPIs quando os dados forem corrigidos.
 Deve ser preservada a cadeia dado → cálculo → KPI → diagnóstico → recomendação.
 Data Quality Score é separado do score de saúde empresarial.
 Meta é diferente de benchmark: meta é objectivo da empresa; benchmark é referência comparativa.
8. MASTER KPI DICTIONARY — ESTRUTURA OFICIAL
 Código único e permanente.
 Nome oficial.
 Categoria e subcategoria.

---

## Página 31

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Consolidado V1.0
Página 4
 Definição técnica exacta.
 Finalidade.
 Fórmula completa.
 Unidade de medida.
 Periodicidade.
 Dados de entrada e fonte/origem.
 Dependências.
 Tratamento de zero, nulo e dados insuficientes.
 Peso, limites/faixas e score.
 Regra técnica de interpretação.
 Regra de diagnóstico.
 Benchmark contextual.
 Acção/recomendação associada.
 Indicadores relacionados.
 Validação e versão.
9. CATEGORIAS DO MASTER KPI
Financeiros  Económicos  Tesouraria  Vendas  Clientes  Stock/Estoque  Compras  RH  Operações 
Compliance.
10. DECISÕES CONSOLIDADAS DO MASTER KPI
 São exactamente 100 KPIs no Master.
 Não podem existir indicadores repetitivos nem fórmulas matematicamente redundantes.
 KPI 045 — Stock Mínimo: preferência por análise por produto/SKU, permitindo diagnóstico operacional mais preciso.
 KPI 053 — Margem de FCO sobre Receita: substitui a lacuna anteriormente existente no código 053.
 KPI 051 — Lucro Líquido por Funcionário.
 KPI 052 — Custo de Pessoal (%).
 KPI 099 — Metas de vendas.
 KPI 100 — Número de vendas cruzadas e upsells.
 Na auditoria/substituição, códigos não devem ser renumerados arbitrariamente; lacunas só devem ser preenchidas
com indicadores que passem nos testes de distinção conceptual, distinção de fórmula, finalidade, dados,
interpretação, scoring e utilidade.
 Foi adoptada a regra de que é preferível manter um código em aberto a introduzir um indicador artificial ou repetitivo.
11. AUDITORIA DO MASTER KPI
O processo de auditoria dos 100 códigos foi concluído e a fase de substituição/reconciliação foi iniciada. O documento
de auditoria recuperado regista que o bloco 031–040 possuía substitutos aprovados para a maioria das posições,
enquanto alguns códigos permaneceram deliberadamente em aberto para evitar substituições artificiais.
Critério de aprovação: o KPI deve medir fenómeno distinto, usar fórmula não repetida/redundante, acrescentar
decisão analítica, depender de dados recolhíveis/validáveis, possuir significado económico consistente, permitir

---

## Página 32

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Consolidado V1.0
Página 5
scoring sem dupla contagem e ser relevante para micro/PME em Angola.
12. MATRIZ DE DEPENDÊNCIAS E DIAGNÓSTICO
A matriz de dependências existe para impedir que KPIs altamente relacionados recebam pesos que dupliquem o
mesmo risco ou fenómeno. O motor deve separar: fórmula objectiva, regra técnica, scoring e benchmark contextual. O
diagnóstico deve ser baseado em evidências e condições explícitas.
13. ARQUITECTURA TECNOLÓGICA — PRINCÍPIO
A stack tecnológica concreta não foi congelada. O que está definido é a separação funcional entre frontend,
backend/API, base de dados, motor analítico, segurança, importação e camada de IA. A selecção tecnológica deve
ocorrer depois dos requisitos, considerando custo, escalabilidade, manutenção e capacidade da equipa.
14. FASES DO PROJECTO — DO ZERO À PLATAFORMA
Fase
Nome
Resultado/Objectivo
0
Conceito
Problema, público, proposta de valor e visão
1
Arquitectura funcional
Ecossistema, módulos, fluxos e responsabilidades
2
Dicionário Mestre de KPIs
Indicadores, fórmulas, fontes, interpretação, pesos, limites e diagnóstico
3
Modelo de dados
Entidades, relações e estrutura de dados
4
Arquitectura tecnológica
Stack, ambientes, APIs, segurança, armazenamento e deployment
5
UX/UI
Experiência, navegação, formulários e dashboards
6
MVP V1.0
Núcleo mínimo funcional
7
Testes e validação
Cálculos, dados, segurança, usabilidade e regras
8
Piloto
Empresas reais controladas
9
Produção
Disponibilização comercial
10
Evolução
IA, integrações, benchmarking e automação V2/V3
15. ESTADO ACTUAL CONSOLIDADO
Componente
Estado
Visão e objectivo
Definidos
Princípios de construção
Definidos
Arquitectura funcional conceptual
Definida como base
Ecossistema
Estruturado conceptualmente
Fases do projecto
Estruturadas
MVP V1.0
Em especificação
Módulo 01
Especificado
Módulo 02
Especificado
Módulo 03
Próximo núcleo de especificação
Master KPI Dictionary
Auditoria dos 100 códigos concluída; reconciliação/substituição e consolidação em curso
16. CONTROLO DE INTEGRIDADE E PRÓXIMOS PASSOS
 Não preencher lacunas históricas com suposições.
 Validar cada KPI antes da entrada em produção: definição, fórmula, fonte, período, unidade, tratamento de zero/nulo,
regra técnica, scoring e benchmark.
 Concluir a Matriz Final de Reconciliação 001–100.

---

## Página 33

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Consolidado V1.0
Página 6
 Fechar as posições ainda abertas apenas com substitutos que cumpram os testes de aprovação.
 Congelar oficialmente o Master KPI Dictionary V1.0 depois da validação final.
 Continuar a especificação do Módulo 03 e, depois, consolidar Módulo 04 e o modelo lógico/físico de dados.
ANEXOS — DOCUMENTOS DE TRABALHO INCORPORADOS
 Anexo A — MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola.
 Anexo B — Documento Mestre — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola V1.0.
 Anexo C — Master KPI Dictionary V1.0 — Auditoria e Recomendações.
 Anexo D — Master Formulas — KPIs PME Angola.

---

## Página 34

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 1
 DOCUMENTO MESTRE DO PROJECTO
PLATAFORMA INTELIGENTE DE DIAGNÓSTICO ECONÓMICO-FINANCEIRO PARA
MICRO E PME EM ANGOLA
Versão documental: 1.0 — Consolidação histórica até 25 de Agosto de 2026
Estado: Documento mestre de trabalho
Finalidade: preservar, numa única base documental, o que foi definido sobre a criação da plataforma, a
arquitectura, o ecossistema, as fases, o MVP, os módulos e os KPIs já recuperados.
NOTA DE INTEGRIDADE HISTÓRICA
Este documento foi construído com base no histórico recuperável e nos documentos disponíveis. Para
cumprir a regra definida no projecto — não inventar nem alterar decisões — qualquer conteúdo que não
tenha sido historicamente recuperado é identificado como não fechado, a validar ou arquitectura proposta.
Em particular, não serão inventados os KPIs, fórmulas, pesos, limites ou scores que não estejam
comprovadamente recuperados.

---

## Página 35

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 2
1. ORIGEM E VISÃO DO PROJECTO
O projecto nasceu da intenção de criar, de raiz, uma plataforma digital inteligente para análise económica e
financeira de micro e pequenas/médias empresas em Angola, com capacidade de melhorar o controlo, a
gestão e a tomada de decisão.
A plataforma deverá transformar dados empresariais em informação de gestão, indicadores, diagnóstico e
acções práticas. A visão é um ecossistema empresarial em que o utilizador consiga compreender a situação
da empresa sem precisar dominar programação, automação, desenvolvimento web, IA ou análise financeira
avançada.
Visão funcional central:
DADOS → QUALIDADE → KPIs → ANÁLISE → DIAGNÓSTICO → RECOMENDAÇÕES → PLANO DE ACÇÃO → MONITORIZAÇÃO →
NOVO DIAGNÓSTICO
Princípio de produto:
Complexidade por trás; simplicidade à frente. O sistema deve esconder a complexidade técnica e apresentar
ao empresário conclusões claras, fundamentadas e accionáveis.
2. PRINCÍPIOS DE CONSTRUÇÃO JÁ DEFINIDOS
• Profissional e específico.
 
• Sem repetição desnecessária.
 
• Sem informação falsa, inventada ou não fundamentada.
 
• Hipóteses devem ser claramente separadas de decisões fechadas.
 
• Coerência entre arquitectura, base de dados, KPIs, diagnóstico, interface e tecnologia.
 
• Separação entre obrigatório no MVP e funcionalidades futuras.
 
• Especificações suficientemente claras para futura equipa técnica.
 
• Foco na realidade das micro e PME de Angola.
 
• IA não deve substituir cálculos financeiros determinísticos e auditáveis.
 
• Construção faseada, fechando uma camada antes de depender dela na camada seguinte.
 
3. PROBLEMA QUE A PLATAFORMA DEVE RESOLVER
• Dificuldade das micro e PME em saber com precisão o estado económico-financeiro do negócio.
 
• Dados dispersos entre Excel, sistemas de gestão, contabilidade e registos manuais.
 
• Falta de indicadores integrados para apoiar decisões.
 
• Dificuldade em interpretar resultados e transformar números em acções.
 
• Necessidade de acompanhamento contínuo, e não apenas análise pontual.

---

## Página 36

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 3
4. ECOSSISTEMA COMPLETO DA PLATAFORMA
A arquitectura conceptual é composta por oito grandes camadas:
Camada
Função
1. Identidade e acesso
Utilizadores, empresas, papéis, permissões, sessões e segurança
2. Onboarding e configuração
Contexto, actividade, dimensão, moeda, exercício, módulos e metas
3. Entrada e qualidade de dados
Importação, registo manual, mapeamento, validação, correcção e qualidade
4. Núcleo analítico
Modelo de dados, agregações, séries temporais e cálculo dos KPIs
5. Inteligência de diagnóstico
Regras, scores, tendências, severidade, evidências e causas prováveis
6. Recomendação e acção
Acções, prioridades, responsáveis, prazos e acompanhamento
7. Apresentação
Dashboard, relatórios, alertas e visualizações
8. Administração e governação
Auditoria, configuração, segurança, qualidade, versões e controlo
Ecossistema de informação:
EMPRESA → DADOS → MODELO DE DADOS → KPIs → SCORE → DIAGNÓSTICO → RECOMENDAÇÃO → PLANO → RESULTADO
5. ARQUITECTURA FUNCIONAL COMPLETA
Domínio
Módulos
Identidade
Autenticação, utilizadores, papéis, permissões
Empresa
Onboarding, cadastro, configuração, metas
Dados
Entrada manual, Excel/CSV, importação, validação, qualidade
Financeiro
Demonstrações, receitas, custos, despesas, resultados, margens
Tesouraria
Caixa, bancos, recebimentos, pagamentos, fluxo de caixa
Comercial
Vendas, produtos, clientes, vendedores, crescimento
Clientes
Carteira, concentração, cobrança, retenção
Stock
Produtos, quantidades, custo, rotação, cobertura
Compras
Fornecedores, compras, preços, prazos e concentração
RH
Colaboradores, custos, produtividade e indicadores de pessoal
Operações
Processos, produtividade, capacidade e eficiência
Compliance
Obrigações, controlos, riscos e evidências
Inteligência
KPIs, scores, diagnóstico, recomendações
Gestão
Plano de acção, metas, monitorização
Apresentação
Dashboard, relatórios, alertas
Administração
Auditoria, configurações, segurança e governação

---

## Página 37

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 4
6. ARQUITECTURA POR CAMADAS
A separação por camadas evita que interface, regras de negócio e dados fiquem misturados e permite
evolução futura.
Camada
Responsabilidade
Frontend / apresentação
Interfaces web, dashboards, formulários e visualizações
API / aplicação
Autenticação, autorização, processos e comunicação entre componentes
Domínio
Regras empresariais, KPIs, diagnósticos e workflows
Dados
Base transaccional, histórico, dados analíticos e metadados
Integração
Importação Excel/CSV, conectores e APIs futuras
IA
Interpretação assistida, explicações e apoio à recomendação, quando apropriado
Segurança
Identidade, sessão, autorização, auditoria e protecção
Observabilidade
Logs, métricas, erros, alertas e monitorização
7. ARQUITECTURA MULTIEMPRESA
A plataforma deve ser multi-tenant: utilizadores e empresas são entidades distintas; um utilizador poderá
futuramente estar associado a várias empresas, conforme o modelo de subscrição.
Regra crítica de acesso:
UTILIZADOR → EMPRESA AUTORIZADA → RECURSO → PERMISSÃO → ACÇÃO
O isolamento deve ser aplicado no backend/API e não apenas através da interface. Um utilizador não pode
obter dados de outra empresa manipulando IDs ou pedidos.
8. ARQUITECTURA DE DADOS — PRINCÍPIOS
• Separar entidades cadastrais, configurações, dados transaccionais e resultados analíticos.
 
• Guardar período, origem e estado de validação dos dados relevantes.
 
• Manter histórico quando a alteração tiver impacto analítico ou de governação.
 
• Distinguir N/A, SEM DADOS e ZERO.
 
• Permitir reprocessamento dos KPIs quando dados forem corrigidos.
 
• Preservar rastreabilidade: dado → cálculo → KPI → diagnóstico → recomendação.
 
9. ARQUITECTURA TECNOLÓGICA — PRINCÍPIO
A tecnologia concreta deve ser seleccionada na fase técnica após os requisitos estarem fechados. O que já
está decidido é a separação funcional entre frontend, backend/API, base de dados, motor analítico,
segurança, importação e camada de IA. Não se deve fixar uma stack apenas por preferência sem validar
custo, escalabilidade, manutenção e capacidade da equipa.

---

## Página 38

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 5
10. FASES DO PROJECTO — DO ZERO À PLATAFORMA
Fase
Objectivo
Resultado
Fase 0 — Conceito
Definir problema, público, proposta de valor e visão
Visão do produto
Fase 1 — Arquitectura
funcional
Desenhar ecossistema, módulos, fluxos e
responsabilidades
Arquitectura funcional
Fase 2 — Dicionário Mestre de
KPIs
Definir indicadores, fórmulas, fontes, interpretação,
pesos, limites e diagnóstico
Master KPI Dictionary
Fase 3 — Modelo de dados
Transformar requisitos em entidades, relações e
estrutura de dados
Modelo lógico/físico
Fase 4 — Arquitectura
tecnológica
Definir stack, ambientes, APIs, segurança,
armazenamento e deployment
Arquitectura técnica
Fase 5 — UX/UI
Desenhar experiência, navegação, formulários e
dashboards
Protótipos e design system
Fase 6 — MVP V1.0
Construir o núcleo mínimo funcional
Primeira versão utilizável
Fase 7 — Testes e validação
Testar cálculos, dados, segurança, usabilidade e
regras
Versão validada
Fase 8 — Piloto
Utilizar com empresas reais controladas
Feedback e correcções
Fase 9 — Produção
Disponibilizar comercialmente
Plataforma em produção
Fase 10 — Evolução
Expandir IA, integrações, benchmarking e automação
V2/V3
11. DEPENDÊNCIAS CRÍTICAS
A ordem não é arbitrária:
Arquitectura → Dados → KPIs → Diagnóstico → Recomendações → Dashboard inteligente.
Sem dados confiáveis, os KPIs ficam comprometidos; sem KPIs correctamente definidos, o diagnóstico fica
comprometido; sem diagnóstico confiável, a recomendação perde fundamento.
12. CRITÉRIO DE PASSAGEM ENTRE FASES
• Fase só é considerada fechada quando os seus requisitos e decisões críticas estão documentados.
 
• Itens em aberto devem ser explicitamente registados.
 
• Nenhuma fórmula de KPI deve entrar em produção sem fonte, definição e validação.
 
• Nenhuma regra de diagnóstico deve entrar em produção sem evidência e condição de aplicação.
 
• Nenhum módulo deve tratar ausência de dados como zero.

---

## Página 39

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 6
13. MASTER KPI DICTIONARY — ESTRUTURA DEFINIDA
O Dicionário Mestre de KPIs foi definido como um componente central da plataforma. A estrutura pretendida
inclui, para cada KPI, pelo menos:
• Código único e permanente.
 
• Nome oficial.
 
• Categoria/domínio.
 
• Definição exacta.
 
• Finalidade.
 
• Fórmula completa.
 
• Unidade.
 
• Periodicidade.
 
• Dados de entrada.
 
• Fonte/origem.
 
• Dependências.
 
• Tratamento de dados em falta.
 
• Pesos.
 
• Limites/faixas.
 
• Score.
 
• Regra de diagnóstico.
 
• Interpretação.
 
• Acção/recomendação associada.
 
• Indicadores relacionados.
 
• Validação e versão.
 
Categorias historicamente definidas para o dicionário:
• Financeiros
 
• Económicos
 
• Tesouraria
 
• Vendas
 
• Clientes
 
• Stock/Estoque
 
• Compras
 
• RH
 
• Operações
 
• Compliance
 
14. INTEGRIDADE DO MASTER KPI DICTIONARY
Regra de controlo: os códigos e nomes oficiais já definidos não devem ser renumerados, substituídos ou
inventados. O histórico recuperado indica explicitamente que 011 é Giro dos Activos; 012 Autonomia
Financeira; 013 Endividamento Total; 014 Dívida Financeira / Activo; e 092 Resultado Operacional por Kz de
Valor Acrescentado.

---

## Página 40

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 7
15. KPIs HISTORICAMENTE RECUPERADOS
A tabela abaixo preserva os códigos e nomes recuperados do histórico. As fórmulas indicadas como
“estrutura de cálculo a validar” não são apresentadas como decisão histórica fechada; servem apenas para
impedir que uma fórmula convencional seja confundida com uma fórmula já aprovada.
Código
Nome oficial
Fórmula / estado histórico
011
Giro dos Activos
Estrutura convencional: Vendas/Receita ÷ Activo médio. Fórmula
histórica exacta: A VALIDAR antes de congelar.
012
Autonomia Financeira
Estrutura convencional: Capital Próprio ÷ Activo Total × 100. Fórmula
histórica exacta: A VALIDAR antes de congelar.
013
Endividamento Total
Estrutura convencional: Passivo Total ÷ Activo Total × 100. Fórmula
histórica exacta: A VALIDAR antes de congelar.
014
Dívida Financeira / Activo
Estrutura convencional: Dívida Financeira ÷ Activo Total × 100.
Fórmula histórica exacta: A VALIDAR antes de congelar.
092
Resultado Operacional por Kz de Valor
Acrescentado
Estrutura convencional: Resultado Operacional ÷ Valor Acrescentado.
Fórmula histórica exacta: A VALIDAR antes de congelar.
16. O QUE NÃO DEVE SER INVENTADO NO DICTIONARY
• Não criar KPI 101 ou códigos novos para preencher lacunas.
 
• Não alterar nomes oficiais já recuperados.
 
• Não assumir pesos, limites ou scores sem recuperar/validar a definição original.
 
• Não preencher os restantes KPIs com fórmulas genéricas e apresentá-las como históricas.
 
• Não alterar a ordem original do Master KPI Dictionary.
 
17. MOTOR DE KPIs
Arquitectura funcional:
DADOS VALIDADOS → MAPEAMENTO DE INPUTS → CÁLCULO DETERMINÍSTICO → TESTE DE VALIDADE → RESULTADO →
SCORE → TENDÊNCIA → INTERPRETAÇÃO
• O motor deve saber exactamente quais inputs cada KPI exige.
 
• Divisão por zero, dados em falta e inconsistências devem produzir estados controlados.
 
• Cada resultado deve guardar período e versão da fórmula.
 
• Alteração de dados deve permitir reprocessamento.
 
• O score não substitui o valor do KPI; ambos devem ser preservados.

---

## Página 41

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 8
18. MOTOR DE DIAGNÓSTICO
O diagnóstico deverá ser baseado em regras e evidências verificáveis. A IA poderá ajudar a explicar, resumir
e priorizar, mas não deve inventar causas ou alterar cálculos críticos.
Fluxo:
KPI → LIMITE/REGRA → EVIDÊNCIA → SEVERIDADE → IMPACTO → CAUSA PROVÁVEL → RECOMENDAÇÃO → ACÇÃO
Cada diagnóstico deverá poder responder:
• O que está mal?
 
• Qual é o valor observado?
 
• Qual é a referência/regra?
 
• Qual é a evidência?
 
• Qual o impacto?
 
• Qual a prioridade?
 
• O que fazer?
 
• Como verificar se melhorou?
 
19. CAMADA DE IA
• Explicar resultados em linguagem simples.
 
• Resumir o diagnóstico da empresa.
 
• Ajudar a priorizar problemas.
 
• Gerar rascunhos de recomendações com base em regras e dados disponíveis.
 
• Responder a perguntas sobre os próprios indicadores da empresa.
 
• Nunca substituir a fonte de dados nem inventar valores.
 
• Nunca alterar silenciosamente um cálculo determinístico.
 
20. DASHBOARD EXECUTIVO
O Dashboard deverá ser uma síntese, não uma folha de cálculo. A visão mínima deve responder à saúde
global, principais riscos, evolução, KPIs críticos, qualidade dos dados e acções pendentes.
Caminho mínimo do empresário:
Dashboard → Diagnóstico → Acção
Perguntas:
• Como estou?
 
• O que está errado?
 
• Por que está errado?
 
• Qual é o impacto?
 
• O que devo fazer?
 
• Melhorou depois da acção?

---

## Página 42

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 9
21. MVP V1.0 — MÓDULO 01: AUTENTICAÇÃO E GESTÃO DE
ACESSO
Código: AUTH-01 | Prioridade: Crítica | Estado: Especificado
• Registo, verificação, login, logout.
 
• Recuperação e alteração de password.
 
• Gestão de sessões.
 
• Perfis e permissões.
 
• Convites e activação/desactivação.
 
• MFA preparado; obrigatório para contas administrativas.
 
• Rate limiting.
 
• Auditoria.
 
• Isolamento multiempresa.
 
• Autorização aplicada no backend.
 
Actores:
• Administrador da Plataforma
 
• Proprietário da Empresa
 
• Gestor
 
• Contabilista
 
• Operador
 
• Consultor
 
Modelo de dados mínimo:
Tabela
Campos principais
users
id, name, email, phone, password_hash, status, email_verified_at, last_login_at, created_at,
updated_at
user_company_roles
id, user_id, company_id, role_id, status, created_at
roles
id, name, description
permissions
id, code, description
role_permissions
role_id, permission_id
sessions
id, user_id, created_at, expires_at, revoked_at, last_activity_at, device_info
security_events
id, user_id, company_id, event_type, result, ip_address, user_agent, created_at, metadata
password_reset_tokens
id, user_id, token_hash, expires_at, used_at, created_at
22. MVP V1.0 — MÓDULO 02: ONBOARDING E CONFIGURAÇÃO
DA EMPRESA
Código: COMP-02 | Prioridade: Crítica | Estado: Especificado
Fluxo: LOGIN → ONBOARDING → CRIAR EMPRESA → IDENTIFICAÇÃO → ACTIVIDADE → DIMENSÃO → LOCALIZAÇÃO →
CONFIGURAÇÃO FINANCEIRA → MÓDULOS → UTILIZADORES → REVISÃO → CONFIRMAR → EMPRESA OPERACIONAL

---

## Página 43

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 10
23. MÓDULO 02 — DADOS E REGRAS
Identificação:
• Nome comercial
 
• Razão social*
 
• NIF*
 
• Tipo de entidade
 
• Data de início da actividade
 
• Logótipo (opcional)
 
• Website (opcional)
 
• Email empresarial (opcional)
 
• Telefone (opcional)
 
* Dependente da natureza jurídica e do modelo comercial. O sistema não deve presumir uma única forma
jurídica.
Actividade: sector, actividade principal, actividades secundárias e código de classificação económica oficial
quando aplicável. A classificação deve ser parametrizável.
Localização: província, município, comuna e endereço.
Dimensão: guardar separadamente trabalhadores, volume de negócios, activos quando disponíveis e
classificação oficial quando aplicável.
Configuração financeira: moeda principal, moedas secundárias quando necessárias, início/fim do exercício e
timezone. Exercício e período de Dashboard são conceitos distintos.
Módulos configuráveis: Financeiro, Tesouraria, Vendas, Clientes, Stock, Compras, RH, Operações e
Compliance.
Estados de dados:
Estado
Significado
N/A
Não se aplica
SEM DADOS
Aplica-se, mas não há dados suficientes
COM DADOS
Há dados disponíveis para análise
Métodos de registo: Excel, software de gestão, software contabilístico, registos manuais, sistema próprio,
sem sistema estruturado ou outro.
Tipos de dados: vendas, compras, despesas, clientes, produtos, stock, caixa, bancos, contas a receber,
contas a pagar e trabalhadores.
Data Quality Score será separado do score de saúde empresarial; a fórmula definitiva pertence ao Módulo
03.
Metas e benchmarks são diferentes: meta = objectivo da empresa; benchmark = referência comparativa.
Modelo de dados mínimo:
Tabela
Campos principais
companies
id, legal_name, trade_name, tax_id, entity_type, start_date, status, created_at, updated_at
company_activities
id, company_id, activity_type, activity_name, classification_code, is_primary
company_locations
id, company_id, province, municipality, commune, address
company_settings
id, company_id, base_currency, fiscal_year_start, fiscal_year_end, timezone
company_modules
id, company_id, module_code, status, activated_at
company_data_sources
id, company_id, source_type, description, status, created_at
company_goals
id, company_id, kpi_code, target_value, period, start_date, end_date, status

---

## Página 44

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 11
Tabela
Campos principais
company_onboarding
id, company_id, current_step, completion_percentage, completed_at

---

## Página 45

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 12
24. REQUISITOS FUNCIONAIS JÁ CODIFICADOS
AUTH:
Código
Requisito
AUTH-F01
Criar conta
AUTH-F02
Verificar conta
AUTH-F03
Autenticar utilizador
AUTH-F04
Terminar sessão
AUTH-F05
Recuperar palavra-passe
AUTH-F06
Alterar palavra-passe
AUTH-F07
Gerir sessões
AUTH-F08
Criar utilizadores da empresa
AUTH-F09
Atribuir funções
AUTH-F10
Gerir permissões
AUTH-F11
Suspender/desactivar utilizador
AUTH-F12
Registar eventos de segurança
AUTH-F13
Aplicar isolamento entre empresas
AUTH-F14
Suportar MFA
AUTH-F15
Proteger operações sensíveis
COMP:
Código
Requisito
COMP-F01
Criar empresa
COMP-F02
Editar dados da empresa
COMP-F03
Definir actividade económica
COMP-F04
Definir localização
COMP-F05
Registar dimensão empresarial
COMP-F06
Configurar moeda
COMP-F07
Configurar exercício
COMP-F08
Activar/desactivar módulos
COMP-F09
Configurar fontes de dados
COMP-F10
Registar disponibilidade de dados
COMP-F11
Configurar metas
COMP-F12
Associar utilizadores à empresa
COMP-F13
Apresentar resumo antes da confirmação
COMP-F14
Controlar estado da empresa
COMP-F15
Registar alterações de configuração
25. PRÓXIMO PONTO DE CONSTRUÇÃO
Módulo 03 — Entrada, Importação, Validação e Gestão de Dados.
• Formatos de entrada.
 
• Templates Excel/CSV.
 
• Mapeamento de colunas.
 
• Validação estrutural e semântica.

---

## Página 46

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 13
• Duplicados.
 
• Dados em falta.
 
• Correcção e reprocessamento.
 
• Origem e rastreabilidade.
 
• Data Quality Score.
 
• Versionamento dos dados.
 
• Critérios para aceitar/rejeitar um lote de dados.
 
26. ESTADO ACTUAL DO PROJECTO
Componente
Estado actual
Visão e objectivo
Definidos
Princípios de construção
Definidos
Arquitectura funcional conceptual
Definida como base
Ecossistema
Estruturado conceptualmente
Fases do projecto
Estruturadas
Master KPI Dictionary
Definido como componente central; recuperação histórica parcial
KPIs 011, 012, 013, 014 e 092
Nomes oficiais recuperados; fórmulas exactas históricas ainda precisam de
validação antes de congelar
MVP V1.0
Em especificação
Módulo 01
Especificado
Módulo 02
Especificado
Módulo 03
Próximo

---

## Página 47

Plataforma Inteligente de Diagnóstico para Micro e PME em Angola — Documento Mestre
Página 14
27. CONTROLO DE INTEGRIDADE DO DOCUMENTO
Este documento não deve ser usado para “preencher” lacunas históricas com suposições. Quando o
histórico original de um KPI ou decisão não estiver disponível, a lacuna deve permanecer explícita até
recuperação/validação.
A regra principal é preservar a integridade do projecto: é preferível uma lacuna identificada a uma
informação inventada.
28. CONTROLO DE VERSÃO
Versão
Data
Conteúdo
Estado
1.0
25/08/2026
Documento mestre: visão, princípios, arquitectura conceptual,
ecossistema, fases, MVP, Módulos 01–02 e KPIs historicamente
recuperados
Base de trabalho
29. REGRA PARA AS PRÓXIMAS ACTUALIZAÇÕES
• Cada novo módulo deverá ser incorporado neste documento mestre.
 
• Cada KPI validado deverá entrar no Master KPI Dictionary com o seu código original.
 
• Alterações deverão gerar nova versão documental.
 
• Decisões fechadas não deverão ser alteradas sem registo da alteração.
 
• O PDF mestre deve permanecer alinhado com a especificação funcional e técnica.
 
DOCUMENTO MESTRE — FIM DA CONSOLIDAÇÃO ACTUAL

---

## Página 48

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 1
 DOCUMENTO MVP V1.0
Plataforma Inteligente de Diagnóstico Económico-Financeiro para Micro e
PME em Angola
Versão: 1.0
Estado: Em especificação funcional
Data de consolidação: 25 de Agosto de 2026
Objectivo: consolidar as decisões e especificações já definidas para evitar perda de informação e manter
uma base única de trabalho.
Nota de controlo documental
Este PDF consolida o conteúdo definido até ao Módulo 02. Não substitui as especificações futuras; deverá
ser actualizado por versão à medida que novos módulos forem formalmente aprovados. Hipóteses ou
decisões ainda não fechadas não devem ser tratadas como requisitos definitivos.

---

## Página 49

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 2
1. VISÃO E OBJECTIVO DO MVP
O MVP V1.0 é a primeira versão funcional da plataforma. O seu objectivo central é responder de forma
clara e accionável: Como está a minha empresa? e O que devo fazer para melhorar?
Fluxo de valor:
DADOS → KPIs → ANÁLISE → DIAGNÓSTICO → RECOMENDAÇÃO → PLANO DE ACÇÃO → EXECUÇÃO → RESULTADO → NOVA
ANÁLISE
Princípio de produto: complexidade por trás; simplicidade à frente. O empresário deve conseguir
compreender o estado da empresa sem dominar contabilidade, finanças ou tecnologia.
2. PRINCÍPIOS DE CONSTRUÇÃO
• Sem repetição: decisões já fechadas não devem ser reabertas sem motivo.
 
• Especificidade: cada requisito deve ter finalidade funcional, técnica, financeira ou operacional.
 
• Sem informação inventada: hipóteses devem ser identificadas como hipóteses; legislação, mercado,
 preços e dados actuais devem ser verificados antes de serem tratados como factos.
• Coerência: base de dados, KPIs, diagnóstico, interface e arquitectura tecnológica devem ser compatíveis.
 
• Separação entre obrigatório e futuro: funcionalidades não entram no MVP apenas por parecerem
 interessantes.
• Orientação para desenvolvimento: a especificação deve ser compreensível para uma equipa técnica.
 
• Contexto angolano: simplicidade para micro e PME, sem perder rigor.
 
• IA apenas onde acrescenta valor: cálculos financeiros e regras críticas devem ser determinísticos e
 auditáveis.
• Construção por etapas: uma camada deve ser suficientemente definida antes da seguinte.
 
3. ESCOPO DO MVP V1.0
Módulo
Escopo inicial
Estado
01 — Autenticação e Gestão de
Acesso
Contas, login, sessões, perfis, permissões, segurança e auditoria
Especificado
02 — Onboarding e Configuração da
Empresa
Cadastro, contexto empresarial, módulos, parâmetros e estado da
empresa
Especificado
03 — Entrada/Importação/Validação
de Dados
Excel/CSV/manual, mapeamento, validação e qualidade dos dados
Próximo
04 — Financeiro
Receitas, custos, despesas, resultados e margens
Planeado
05 — Tesouraria
Caixa, bancos, recebimentos, pagamentos e fluxo de caixa
Planeado
06 — Vendas
Vendas, crescimento, ticket, produtos e margem
Planeado
07 — Clientes
Clientes, concentração, churn e inadimplência
Planeado
08 — Produtos/Stock
Produtos, custos, margens e stock
Planeado
09 — Motor de KPIs
Cálculo, score, tendência e interpretação
Planeado
10 — Diagnóstico
Regras, evidências, severidade e prioridade
Planeado
11 — Recomendações
Acções sugeridas e respectiva fundamentação
Planeado
12 — Plano de Acção
Responsáveis, prazos, metas e estado
Planeado
13 — Dashboard
Visão integrada da saúde empresarial
Planeado
14 — Administração/Auditoria
Administração e controlo operacional
Planeado

---

## Página 50

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 3
4. MAPA DE NAVEGAÇÃO DO MVP
LOGIN → ONBOARDING → MINHA EMPRESA → DASHBOARD
A partir do Dashboard:
Dashboard → Financeiro / Tesouraria / Vendas / Clientes / Produtos / Indicadores / Diagnóstico / Plano de Acção / Importar
Dados / Configurações
Fluxo de valor principal:
REGISTO → LOGIN → ONBOARDING → EMPRESA → ENTRADA DE DADOS → VALIDAÇÃO → KPIs → DASHBOARD →
DIAGNÓSTICO → RECOMENDAÇÕES → PLANO DE ACÇÃO → MONITORIZAÇÃO → NOVO DIAGNÓSTICO
5. PRINCIPAIS TELAS DO MVP
• Login e autenticação
 
• Registo
 
• Onboarding
 
• Cadastro da empresa
 
• Dashboard
 
• Importação de dados
 
• Financeiro
 
• Tesouraria
 
• Vendas
 
• Clientes
 
• Produtos
 
• KPIs
 
• Diagnóstico
 
• Recomendações
 
• Plano de Acção
 
• Monitorização
 
• Configurações
 
6. EXPERIÊNCIA PRINCIPAL DO UTILIZADOR
O empresário não deverá ser obrigado a navegar por todos os módulos para perceber a situação da
empresa. O caminho mínimo deve ser: Dashboard → Diagnóstico → Acção.
• Como estou?
 
• O que está errado?
 
• Por que está errado?
 
• Qual é o impacto?
 
• O que devo fazer?
 
• Melhorou depois da acção?

---

## Página 51

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 4
7. MÓDULO 01 — AUTENTICAÇÃO E GESTÃO DE ACESSO
Código: AUTH-01 &nbsp;&nbsp; Prioridade: Crítica &nbsp;&nbsp; Estado: Especificado
Objectivo: garantir que apenas utilizadores autorizados acedem à plataforma e que cada utilizador vê e
executa apenas aquilo que a sua função permite.
7.1 Actores
Perfil
Descrição
Administrador da Plataforma
Administração global do SaaS
Proprietário da Empresa
Dono/responsável pela empresa cliente
Gestor
Gestão operacional e financeira
Contabilista
Acesso autorizado aos dados financeiros/contabilísticos
Operador
Registo de operações
Consultor
Acesso autorizado para análise e diagnóstico
7.2 Funcionalidades
• Registo de utilizador
 
• Verificação de email/telefone
 
• Login e logout
 
• Recuperação e alteração de palavra-passe
 
• Gestão de sessões
 
• Gestão de perfis e permissões
 
• Convite de utilizadores
 
• Activação/desactivação de utilizadores
 
• Registo de eventos de segurança
 
• MFA/2FA preparado para implementação
 
• Protecção contra tentativas abusivas
 
7.3 Registo e credenciais
Campos: nome completo, email, telefone (opcional no primeiro momento), palavra-passe, confirmação e
aceitação dos Termos de Uso/Política de Privacidade.
Email deverá ser único. Passwords nunca serão guardadas em texto simples; será armazenado apenas um
hash seguro. A política final de password e os mecanismos concretos de hashing devem ser fechados na
especificação técnica.
7.4 Login e recuperação
Fluxo: credenciais → validação da conta → validação das credenciais → verificação de MFA quando
aplicável → criação da sessão → Dashboard.
Para evitar enumeração de contas, erros de autenticação devem utilizar mensagens genéricas, como
“Email ou palavra-passe inválidos”. Recuperação deve usar token temporário, de utilização única, com
invalidacão de sessões conforme política.
7.5 Sessões e segurança
• Sessões únicas, imprevisíveis, expiráveis e revogáveis.
 
• HTTPS/TLS obrigatório.
 
• Autorização aplicada no backend/API, não apenas na interface.

---

## Página 52

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 5
• Rate limiting/throttling para tentativas repetidas de autenticação.
 
• MFA preparado desde a arquitectura; obrigatório para contas administrativas e recomendado para perfis
 privilegiados.
• Operações sensíveis podem exigir reautenticação/MFA.
 
7.6 Isolamento multiempresa
Regra crítica: UTILIZADOR → EMPRESA AUTORIZADA → RECURSO → PERMISSÃO → ACÇÃO. Um utilizador
de uma empresa nunca poderá consultar dados de outra empresa, inclusive através de manipulação
directa de IDs ou chamadas à API.
7.7 Auditoria
Eventos mínimos: LOGIN_SUCCESS, LOGIN_FAILED, LOGOUT, PASSWORD_CHANGED, PASSWORD_RESET,
EMAIL_CHANGED, MFA_ENABLED, MFA_DISABLED, USER_CREATED, USER_INVITED, USER_SUSPENDED,
ROLE_CHANGED, PERMISSION_CHANGED e SESSION_REVOKED. Logs não devem conter passwords ou
códigos MFA.

---

## Página 53

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 6
8. MODELO DE DADOS — MÓDULO 01
Entidade
Campos principais
users
id, name, email, phone, password_hash, status, email_verified_at, last_login_at, created_at,
updated_at
user_company_roles
id, user_id, company_id, role_id, status, created_at
roles
id, name, description
permissions
id, code, description
role_permissions
role_id, permission_id
sessions
id, user_id, created_at, expires_at, revoked_at, last_activity_at, device_info
security_events
id, user_id, company_id, event_type, result, ip_address, user_agent, created_at, metadata
password_reset_tokens
id, user_id, token_hash, expires_at, used_at, created_at
8.1 Requisitos funcionais AUTH
Código
Requisito
AUTH-F01
Criar conta
AUTH-F02
Verificar conta
AUTH-F03
Autenticar utilizador
AUTH-F04
Terminar sessão
AUTH-F05
Recuperar palavra-passe
AUTH-F06
Alterar palavra-passe
AUTH-F07
Gerir sessões
AUTH-F08
Criar utilizadores da empresa
AUTH-F09
Atribuir funções
AUTH-F10
Gerir permissões
AUTH-F11
Suspender/desactivar utilizador
AUTH-F12
Registar eventos de segurança
AUTH-F13
Aplicar isolamento entre empresas
AUTH-F14
Suportar MFA
AUTH-F15
Proteger operações sensíveis
8.2 Critérios de aceitação AUTH
• Novo utilizador consegue criar conta.
 
• Conta não é plenamente verificada antes da confirmação definida.
 
• Utilizador autenticado consegue entrar no Dashboard.
 
• Utilizador não autenticado não acede às áreas privadas.
 
• Utilizador de uma empresa não consegue consultar dados de outra.
 
• Password nunca aparece armazenada ou em logs.
 
• Recuperação utiliza mecanismo temporário e de utilização única.
 
• Tentativas abusivas de login são limitadas.
 
• Sessões podem ser revogadas.
 
• Alterações críticas de acesso ficam registadas.
 
• Perfis definidos são distinguidos.

---

## Página 54

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 7
• Alterações de permissão no backend são efectivamente aplicadas.
 
8.3 Decisões fechadas AUTH
• Arquitectura multiempresa.
 
• RBAC (controlo de acesso baseado em funções) + permissões.
 
• Isolamento de dados por empresa.
 
• Password hashing seguro.
 
• Sessões seguras.
 
• Recuperação de password.
 
• Auditoria.
 
• Rate limiting.
 
• MFA preparado; obrigatório para contas administrativas.
 
• HTTPS obrigatório.
 
• Autorização no backend.

---

## Página 55

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 8
9. MÓDULO 02 — ONBOARDING E CONFIGURAÇÃO DA
EMPRESA
Código: COMP-02 &nbsp;&nbsp; Prioridade: Crítica &nbsp;&nbsp; Estado: Especificado
Objectivo: transformar uma conta autenticada numa empresa correctamente configurada e pronta para
receber dados, calcular KPIs e executar diagnóstico.
Princípio: recolher apenas os dados necessários para configurar correctamente o sistema, sem obrigar o
empresário a preencher informação que ainda não é necessária.
9.1 Fluxo principal
LOGIN → ONBOARDING → CRIAR EMPRESA → IDENTIFICAÇÃO → ACTIVIDADE → DIMENSÃO → LOCALIZAÇÃO →
CONFIGURAÇÃO FINANCEIRA → MÓDULOS → UTILIZADORES → REVISÃO → CONFIRMAR → EMPRESA OPERACIONAL
9.2 Identificação
Campo
Obrigatório
Tipo
Nome comercial
Sim
Texto
Razão social
Sim*
Texto
NIF
Sim*
Texto
Tipo de entidade
Sim
Lista
Data de início da actividade
Sim
Data
Logótipo
Não
Imagem
Website
Não
URL
Email empresarial
Não
Email
Telefone
Não
Telefone
* Dependendo da natureza jurídica da entidade e do modelo comercial adoptado. O sistema não deverá presumir uma
única forma jurídica.
9.3 Actividade económica
• Sector.
 
• Actividade principal.
 
• Actividades secundárias.
 
• Código de classificação económica oficial aplicável, quando definido.
 
A classificação deverá ser parametrizável e não hard-coded, permitindo actualização futura sem alterar a
estrutura central da aplicação.
9.4 Localização
Província, município, comuna e endereço. Dados de localização poderão futuramente suportar
segmentação, benchmarking e expansão, mas não devem gerar diagnósticos económicos no MVP sem
dados suficientes.
9.5 Dimensão
Guardar separadamente número de trabalhadores, volume de negócios, activos quando disponíveis e
classificação oficial quando aplicável. Dimensão empresarial não deve ser inferida apenas do número de
trabalhadores.
9.6 Configuração financeira
Moeda principal (AOA para o contexto angolano, com suporte arquitectural a outras moedas), moedas
secundárias quando necessárias, início e fim do exercício e timezone.

---

## Página 56

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 9
A plataforma deve distinguir exercício económico/financeiro de período de análise do Dashboard.

---

## Página 57

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 10
10. CONFIGURAÇÃO OPERACIONAL E DOS DADOS
10.1 Módulos activáveis
• Financeiro
 
• Tesouraria
 
• Vendas
 
• Clientes
 
• Stock
 
• Compras
 
• RH
 
• Operações
 
• Compliance
 
10.2 Estados de disponibilidade de dados
Estado
Significado
N/A
A área não se aplica à empresa
SEM DADOS
A área existe, mas a plataforma ainda não recebeu dados suficientes
COM DADOS
Existem dados disponíveis para análise
Regra: N/A, SEM DADOS e zero são estados diferentes. Um módulo sem dados não pode ser interpretado
automaticamente como zero nem gerar diagnóstico negativo.
10.3 Métodos de registo actuais
• Excel
 
• Software de gestão
 
• Software contabilístico
 
• Registos manuais
 
• Sistema próprio
 
• Sem sistema estruturado
 
• Outro
 
A informação serve para orientar a estratégia de entrada de dados; não é, por si só, uma classificação de
qualidade da empresa.
10.4 Tipos de dados disponíveis
• Vendas
 
• Compras
 
• Despesas
 
• Clientes
 
• Produtos
 
• Stock
 
• Caixa
 
• Bancos
 
• Contas a receber

---

## Página 58

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 11
• Contas a pagar
 
• Trabalhadores
 
10.5 Origem dos dados
Cada dado relevante deverá poder manter informação de origem, por exemplo: fonte, período e estado de
validação. Isto será necessário para a confiança do diagnóstico.
10.6 Qualidade dos dados
Será definido um Data Quality Score separado do score de saúde empresarial. A composição prevista
considera completude, consistência, actualidade, duplicação e validade, mas a fórmula definitiva será
especificada no Módulo 03.
10.7 Metas
O empresário poderá configurar metas de receita, margem, lucro, cobrança, stock e crescimento. Meta e
benchmark são conceitos diferentes: a meta é um objectivo da empresa; benchmark é uma referência
comparativa.

---

## Página 59

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 12
11. UTILIZADORES, REVISÃO E ESTADOS DA EMPRESA
11.1 Utilizadores iniciais
O proprietário poderá convidar Gestor, Contabilista, Financeiro, Operador e Consultor. A autenticação
continua no Módulo 01; o Módulo 02 trata a associação dos utilizadores à empresa.
11.2 Revisão
Antes da conclusão, a plataforma apresenta resumo da empresa, actividade, localização, moeda,
exercício, módulos activos e configurações essenciais. O utilizador confirma antes de activar a empresa.
11.3 Estados da empresa
Estado
Significado
DRAFT
Configuração ainda não iniciada/concluída
ONBOARDING
Processo de configuração em curso
CONFIGURADA
Configuração mínima concluída
AGUARDA DADOS
Pronta para receber dados
ACTIVA
Possui dados suficientes para utilizar os módulos correspondentes
12. MODELO DE DADOS — MÓDULO 02
Entidade
Campos principais
companies
id, legal_name, trade_name, tax_id, entity_type, start_date, status, created_at, updated_at
company_activities
id, company_id, activity_type, activity_name, classification_code, is_primary
company_locations
id, company_id, province, municipality, commune, address
company_settings
id, company_id, base_currency, fiscal_year_start, fiscal_year_end, timezone
company_modules
id, company_id, module_code, status, activated_at
company_data_sources
id, company_id, source_type, description, status, created_at
company_goals
id, company_id, kpi_code, target_value, period, start_date, end_date, status
company_onboarding
id, company_id, current_step, completion_percentage, completed_at
13. REQUISITOS FUNCIONAIS COMP
Código
Requisito
COMP-F01
Criar empresa
COMP-F02
Editar dados da empresa
COMP-F03
Definir actividade económica
COMP-F04
Definir localização
COMP-F05
Registar dimensão empresarial
COMP-F06
Configurar moeda
COMP-F07
Configurar exercício
COMP-F08
Activar/desactivar módulos
COMP-F09
Configurar fontes de dados
COMP-F10
Registar disponibilidade de dados
COMP-F11
Configurar metas
COMP-F12
Associar utilizadores à empresa

---

## Página 60

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 13
Código
Requisito
COMP-F13
Apresentar resumo antes da confirmação
COMP-F14
Controlar estado da empresa
COMP-F15
Registar alterações de configuração

---

## Página 61

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 14
14. REGRAS DE NEGÓCIO COMP
• COMP-R01 — Uma conta pode estar associada a uma ou mais empresas, desde que o modelo de
 subscrição permita.
• COMP-R02 — Cada empresa possui identificador interno único.
 
• COMP-R03 — O NIF, quando aplicável, deverá possuir validação própria.
 
• COMP-R04 — A moeda principal deve estar definida antes de activar cálculos financeiros.
 
• COMP-R05 — O exercício deve possuir datas válidas.
 
• COMP-R06 — Um módulo marcado como N/A não deve gerar alertas ou KPIs desse módulo.
 
• COMP-R07 — “Sem dados” não deve ser interpretado como zero.
 
• COMP-R08 — Alterações críticas devem ser auditadas.
 
• COMP-R09 — Configurações relevantes devem manter histórico.
 
• COMP-R10 — O onboarding deve poder ser interrompido e retomado sem perda do progresso.
 
15. CRITÉRIOS DE ACEITAÇÃO COMP
• Proprietário consegue criar uma empresa.
 
• Dados obrigatórios são validados.
 
• Empresa possui sector e actividade.
 
• Moeda principal está definida.
 
• Exercício está configurado.
 
• Módulos podem ser activados/desactivados.
 
• Sistema distingue N/A, SEM DADOS e COM DADOS.
 
• Onboarding pode ser interrompido e retomado.
 
• Resumo é apresentado antes da confirmação.
 
• Alterações relevantes são auditadas.
 
• Empresa passa para AGUARDA DADOS correctamente.
 
• Sistema permite iniciar a entrada/importação de dados.
 
16. DECISÕES ARQUITECTURAIS FECHADAS ATÉ AO MÓDULO
02
• Empresa é uma entidade própria do sistema.
 
• Utilizador e empresa são entidades diferentes.
 
• Um utilizador poderá futuramente relacionar-se com várias empresas.
 
• Módulos são configuráveis por empresa.
 
• N/A, sem dados e zero são estados distintos.
 
• Metas e benchmarks serão tratados separadamente.
 
• Configuração empresarial terá histórico/auditoria.
 
• A estrutura deve suportar evolução futura sem alterar a base central.
 
17. PRÓXIMO MÓDULO — 03: ENTRADA, IMPORTAÇÃO,
VALIDAÇÃO E GESTÃO DE DADOS

---

## Página 62

MVP V1.0 — Plataforma Inteligente de Diagnóstico para Micro e PME em Angola
Página 15
O Módulo 03 deverá definir exactamente de onde vêm os dados, formatos de entrada, estrutura dos
ficheiros, mapeamento de colunas, validações, duplicados, dados em falta, correcções, histórico, origem
dos dados e regras de qualidade. Esta camada é pré-requisito para que os KPIs e diagnósticos sejam
confiáveis.
18. CONTROLO DE VERSÃO
Versão
Data
Conteúdo
Estado
1.0
25/08/2026
Consolidação dos princípios, mapa de navegação, escopo MVP e
Módulos 01 e 02
Base de trabalho
FIM DA CONSOLIDAÇÃO V1.0 — MÓDULOS 01 E 02

---

## Página 63

MASTER KPI DICTIONARY V1.0
Auditoria, Reconciliação, Substituição e Recomendações Técnicas
Projecto: Plataforma Inteligente de Diagnóstico Económico-Financeiro para Micro e PME em Angola
Data de consolidação: 03 de Setembro de 2026
Objectivo deste documento
Consolidar as decisões e regras estabelecidas para a auditoria dos 100 KPIs, preparar a substituição dos indicadores
duplicados ou reprovados e estabelecer as regras técnicas que deverão orientar o Master KPI Dictionary V1.0 e o futuro
motor de diagnóstico.

---

## Página 64

1. PRINCÍPIOS DE INTEGRIDADE DO MASTER
 O Master terá exactamente 100 posições, dos códigos 001 a 100.
 
 Não serão criados novos códigos acima de 100.
 
 KPIs duplicados ou reprovados serão substituídos por indicadores funcionalmente diferentes.
 
 A substituição não poderá consistir apenas em alterar o nome do indicador.
 
 Cada KPI deverá ter finalidade analítica própria e fórmula própria.
 
 O histórico dos códigos substituídos ou eliminados deverá ser preservado para rastreabilidade.
 
 O motor de scoring deverá impedir dupla contagem do mesmo fenómeno económico.
 
 Fórmula objectiva, regra técnica, regra de scoring e benchmark contextual serão mantidos como camadas distintas.
 
2. AUDITORIA DOS 100 KPIs — ESTADO GLOBAL
A auditoria foi concluída em dez blocos: A (001–010), B (011–020), C (021–030), D (031–040), E (041–050), F (051–060),
G (061–070), H (071–080), I (081–090) e J (091–100). O objectivo desta etapa foi identificar duplicações, sobreposições,
indicadores derivados, indicadores eliminados e pontos que exigem validação.
3. PRINCIPAIS GRUPOS DE DUPLICAÇÃO IDENTIFICADOS
Grupo
Códigos identificados
Tratamento
Margem Líquida
005 / 070 / 093
Manter uma métrica; substituir posições duplicadas
ROA
008 / 066 / 094
Manter uma métrica; substituir posições duplicadas
ROE
009 / 067 / 095
Manter uma métrica; substituir posições duplicadas
Giro/Rotação dos Activos
011 / 071 / 096
Manter uma métrica; substituir posições duplicadas
Cobertura de Juros
016 / 031 / 053 / 100
Manter uma métrica; substituir posições duplicadas
Dívida Financeira/EBITDA
015 / 030 / 098
Manter uma métrica; substituir posições duplicadas
Dívida Líquida/EBITDA
017 / 054 / 099
Manter uma métrica; substituir posições duplicadas
Autonomia Financeira
012 / 032 / 049 / 062
Manter uma métrica; substituir posições duplicadas
CCC
022 / 041
Manter uma métrica; substituir a posição duplicada
DIO
023 / 044
Manter uma métrica; substituir a posição duplicada
DSO
024 / 042
Manter uma métrica; substituir a posição duplicada
DPO
025 / 043
Manter uma métrica; substituir a posição duplicada
NFM
026 / 039
Manter uma métrica; substituir a posição duplicada
Tesouraria Líquida
027 / 040 / 047
Manter uma métrica; substituir posições duplicadas
Dívida Financeira CP/Total
034 / 055
Manter uma métrica; substituir a posição duplicada

---

## Página 65

4. MAPA DE SUBSTITUIÇÃO — KPIs 031–040
Código
KPI anterior
Situação
Substituto proposto
Fórmula-base
Estado
031
Cobertura de Juros
Duplicado
Cobertura do CAPEX por FCO
FCO / CAPEX × 100
Aprovado
032
Autonomia Financeira
Duplicado
Taxa de Retenção de Resultados
(RL − Dividendos) / RL × 100
Aprovado
033
Endividamento Geral
Duplicado
Imobilização do Capital Próprio
Activos Fixos / Capital Próprio × 100
Aprovado
034
Dívida Financeira CP / Total
Duplicado
Intensidade do Activo Fixo
Activos Fixos / Activo Total × 100
Aprovado
035
Histórico não recuperado
Lacuna
Conversão de EBITDA em FCO
FCO / EBITDA × 100
Aprovado
036
Passivo Corrente / Activo Corrente
Redundante
Peso do Passivo Corrente
Passivo Corrente / Passivo Total × 100
Aprovado
037
Capital Circulante Líquido
Duplicado
—
—
Em aberto
038
Cobertura de Passivos Correntes por Caixa
Preservado
Cobertura por Caixa e Equivalentes
(Caixa + Equivalentes) / Passivo Corrente × 100
Preservado
039
Necessidade de Fundo de Maneio
Duplicado
—
—
Em aberto
040
Tesouraria Líquida
Duplicado
Fluxo de Caixa Livre
FCO − CAPEX
Aprovado
Nota: os substitutos acima são decisões de trabalho da fase de substituição. Antes do congelamento, cada um deverá passar pelos testes de não
duplicação, finalidade, fórmula, dados disponíveis e impacto no scoring.
5. RECOMENDAÇÕES TÉCNICAS APROVADAS
1. Congelamento da estrutura 001–100 — O Master deverá possuir exactamente 100 posições e manter rastreabilidade
das alterações.
2. Proibição de duplicações — Dois KPIs com a mesma finalidade, variáveis e fórmula não podem coexistir como
indicadores activos.
3. Proibição de falsas substituições — Inverter uma fórmula ou apenas alterar a unidade não cria automaticamente um
KPI independente.
4. Separação KPI-base/derivado/analítico — Indicadores derivados podem existir, mas o scoring deverá controlar dupla
contagem.
5. Separação das quatro camadas — Fórmula objectiva; regra técnica; regra de scoring; benchmark contextual.
6. Benchmarks contextualizados — Sector, dimensão, modelo de negócio e período devem ser considerados quando
houver benchmark válido.
7. Denominador zero — Quando a base de cálculo for inválida, o sistema deverá retornar N/A, não infinito ou uma
classificação artificial.
8. EBITDA zero ou negativo — Múltiplos de dívida/EBITDA não devem receber scoring convencional quando EBITDA ≤
0.
9. Cálculo separado do diagnóstico — Dados → Fórmula → Validação → Benchmark → Score → Diagnóstico. A IA não
deve inventar valores de KPI.
10. Matriz de dependência — Deverá ser construída uma matriz para evitar que indicadores altamente relacionados
recebam pesos que dupliquem o mesmo risco/fenómeno.
11. Utilidade para PME — Cada KPI substituto deverá responder a uma decisão de gestão real e ser suportado por
dados recolhíveis pela plataforma.
12. Não forçar substituições — É preferível deixar temporariamente um código em aberto do que introduzir um indicador
artificial ou repetitivo.
6. CRITÉRIO DE APROVAÇÃO DE CADA SUBSTITUTO
 Teste 1 — Distinção conceptual: o KPI mede um fenómeno diferente?
 
 Teste 2 — Distinção de fórmula: a fórmula não é repetida ou matematicamente redundante?
 
 Teste 3 — Finalidade: acrescenta uma decisão analítica diferente?
 
 Teste 4 — Dados: os dados podem ser recolhidos e validados pela plataforma?
 
 Teste 5 — Interpretação: o resultado possui significado económico consistente?

---

## Página 66

 Teste 6 — Scoring: pode ser pontuado sem dupla contagem?
 
 Teste 7 — Utilidade: é relevante para a gestão de micro e PME em Angola?
 
7. FLUXO DAS PRÓXIMAS FASES
1. Fase 0.3 — Recomendações técnicas (concluída)
2. Fase 0.4 — Mapa completo de substituição dos KPIs 031–100
3. Fase 0.5 — Validação das novas fórmulas
4. Fase 0.6 — Auditoria final de não duplicação
5. Fase 0.7 — Matriz Final de Reconciliação 001–100
6. Fase 0.8 — Congelamento oficial do Master KPI Dictionary V1.0
8. PONTO DE CONTROLO DO PROJECTO
Estado actual: a auditoria dos 100 códigos foi concluída; a fase de substituição foi iniciada a partir do KPI 031; o Bloco
031–040 possui substitutos aprovados para a maioria das posições, mas os códigos 037 e 039 permanecem
deliberadamente em aberto para evitar substituições artificiais.
Objectivo final: Master KPI Dictionary V1.0 com 100 KPIs únicos, fórmulas não repetitivas, regras técnicas explícitas,
scoring controlado, benchmarks contextualizados e rastreabilidade histórica.

---

## Página 67

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 1
 MASTER FORMULAS — KPIs
Biblioteca de fórmulas para a Plataforma Inteligente de Diagnóstico Económico e Financeiro para Micro e
 PME em Angola — versão de trabalho.
Nota metodológica: este documento organiza as fórmulas-base. Antes da implementação definitiva no motor de
diagnóstico, cada KPI deve ser validado quanto à definição, período de cálculo, unidade, fonte de dados, tratamento
de valores nulos/zero, regra técnica, scoring e benchmark contextual.
1. Vendas e Receita
KPI
Fórmula
Receita Total
Σ Vendas
Crescimento das Vendas (%)
((Vendas do Período Atual − Vendas do Período Anterior) / Vendas do Período
Anterior) × 100
Ticket Médio
Receita Total / Nº de Vendas
Receita por Cliente
Receita Total / Nº de Clientes Ativos
Receita por Produto
Σ Vendas do Produto
Participação do Produto nas Vendas (%)
(Vendas do Produto / Vendas Totais) × 100
Meta de Vendas Atingida (%)
(Vendas Realizadas / Meta de Vendas) × 100
Desvio das Vendas
Vendas Realizadas − Meta de Vendas
Crescimento de Clientes (%)
((Clientes Atuais − Clientes Anteriores) / Clientes Anteriores) × 100
Taxa de Retenção de Clientes (%)
((Clientes Finais − Clientes Novos) / Clientes Iniciais) × 100
Taxa de Churn (%)
(Clientes Perdidos / Clientes Iniciais) × 100
2. Custos
KPI
Fórmula
Custo Total
Custos Fixos + Custos Variáveis
Custo Variável Total
Σ Custos Variáveis
Custo Fixo Total
Σ Custos Fixos
Custo por Unidade
Custo Total / Quantidade Produzida ou Vendida
Custo Médio por Cliente
Custos Totais / Nº de Clientes
Crescimento dos Custos (%)
((Custos Atuais − Custos Anteriores) / Custos Anteriores) × 100
Peso dos Custos sobre as Vendas (%)
(Custos Totais / Receita Total) × 100
CAC — Custo de Aquisição de Cliente
(Investimento em Marketing + Vendas) / Nº de Novos Clientes
3. Margem e Rentabilidade
KPI
Fórmula
Lucro Bruto
Receita − Custo das Mercadorias Vendidas
Margem Bruta (%)
(Lucro Bruto / Receita) × 100
Margem de Contribuição
Receita − Custos Variáveis
Margem de Contribuição (%)
(Margem de Contribuição / Receita) × 100
Lucro Operacional
Lucro Bruto − Despesas Operacionais
Margem Operacional (%)
(Lucro Operacional / Receita) × 100

---

## Página 68

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 2
KPI
Fórmula
Lucro Líquido
Receita Total − Todos os Custos e Despesas − Impostos − Encargos
Financeiros
Margem Líquida (%)
(Lucro Líquido / Receita Total) × 100
4. Ponto de Equilíbrio
KPI
Fórmula
Ponto de Equilíbrio em Valor
Custos Fixos / Margem de Contribuição (%)
Ponto de Equilíbrio em Unidades
Custos Fixos / (Preço de Venda Unitário − Custo Variável Unitário)
Margem de Segurança (%)
((Vendas Atuais − Vendas no Ponto de Equilíbrio) / Vendas Atuais) × 100
5. Liquidez
KPI
Fórmula
Liquidez Corrente
Ativo Circulante / Passivo Circulante
Liquidez Seca
(Ativo Circulante − Inventários) / Passivo Circulante
Liquidez Imediata
Disponibilidades / Passivo Circulante
Capital Circulante Líquido
Ativo Circulante − Passivo Circulante
6. Caixa e Tesouraria
KPI
Fórmula
Saldo de Caixa
Entradas de Caixa − Saídas de Caixa
Fluxo de Caixa Líquido
Total de Entradas − Total de Saídas
Geração de Caixa Operacional
Recebimentos Operacionais − Pagamentos Operacionais
Cobertura de Despesas (meses)
Disponibilidades / Despesas Operacionais Médias Mensais
Burn Rate
Saídas de Caixa Mensais − Entradas de Caixa Mensais
Runway (meses)
Caixa Disponível / Burn Rate Mensal
7. Contas a Receber
KPI
Fórmula
Contas a Receber
Σ Faturas Pendentes de Clientes
PMR — Prazo Médio de Recebimento
(Contas a Receber / Vendas a Crédito) × Nº de Dias
Taxa de Inadimplência (%)
(Valores Vencidos / Total de Valores a Receber) × 100
Taxa de Recebimento (%)
(Valores Recebidos / Valores Faturados) × 100
Perda Estimada com Clientes
Σ (Valores em Risco × Taxa de Perda Esperada)
8. Contas a Pagar
KPI
Fórmula
Contas a Pagar
Σ Faturas Pendentes de Fornecedores
PMP — Prazo Médio de Pagamento
(Contas a Pagar / Compras a Crédito) × Nº de Dias
Taxa de Pagamento no Prazo (%)
(Pagamentos Realizados no Prazo / Total de Pagamentos) × 100
Obrigações Vencidas
Σ Contas a Pagar Vencidas

---

## Página 69

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 3
KPI
Fórmula
Concentração de Fornecedores (%)
(Valor Comprado do Fornecedor / Compras Totais) × 100
9. Stock / Inventário
KPI
Fórmula
Giro de Stock
Custo das Mercadorias Vendidas / Stock Médio
Stock Médio
(Stock Inicial + Stock Final) / 2
Dias de Stock
365 / Giro de Stock
Cobertura de Stock
Stock Atual / Consumo Médio Diário
Stock Mínimo
Consumo Médio Diário × Lead Time
Ponto de Reposição
(Consumo Médio Diário × Prazo de Reposição) + Stock de Segurança
Stock Excedente
Stock Atual − Stock Necessário
Taxa de Ruptura de Stock (%)
(Nº de Ocorrências de Ruptura / Nº Total de Oportunidades de Venda) × 100
Taxa de Perdas de Stock (%)
(Valor das Perdas / Valor Total do Stock) × 100
10. Eficiência Operacional
KPI
Fórmula
Receita por Funcionário
Receita Total / Nº de Funcionários
Lucro por Funcionário
Lucro Líquido / Nº de Funcionários
Custo de Pessoal (%)
(Custos com Pessoal / Receita) × 100
Despesas Operacionais (%)
(Despesas Operacionais / Receita) × 100
Produtividade
Output Produzido / Recursos Utilizados
11. Endividamento
KPI
Fórmula
Endividamento Total (%)
(Passivo Total / Ativo Total) × 100
Dívida / Património Líquido
Passivo Total / Património Líquido
Dívida Financeira / EBITDA
Dívida Financeira Líquida / EBITDA
Cobertura de Juros
EBIT / Despesas Financeiras
Dívida Financeira Líquida
Dívida Financeira Total − Caixa e Equivalentes
12. Rentabilidade do Capital
KPI
Fórmula
ROA — Retorno sobre Ativos (%)
(Lucro Líquido / Ativo Total Médio) × 100
ROE — Retorno sobre Património (%)
(Lucro Líquido / Património Líquido Médio) × 100
ROI — Retorno sobre Investimento (%)
((Ganho do Investimento − Custo do Investimento) / Custo do Investimento) ×
100
ROS — Retorno sobre Vendas (%)
(Lucro Líquido / Receita) × 100
13. Ciclo Financeiro

---

## Página 70

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 4
KPI
Fórmula
Ciclo Operacional (dias)
PMR + Dias de Stock
CCC — Ciclo de Conversão de Caixa (dias)
PMR + Dias de Stock − PMP
14. Crescimento
KPI
Fórmula
Crescimento da Receita (%)
((Receita Atual / Receita Anterior) − 1) × 100
Crescimento do Lucro (%)
((Lucro Atual / Lucro Anterior) − 1) × 100
Crescimento do EBITDA (%)
((EBITDA Atual / EBITDA Anterior) − 1) × 100
Crescimento de Clientes (%)
((Clientes Atuais / Clientes Anteriores) − 1) × 100
Crescimento do Ticket Médio (%)
((Ticket Atual / Ticket Anterior) − 1) × 100
15. Orçamento
KPI
Fórmula
Execução Orçamental (%)
(Valor Realizado / Valor Orçamentado) × 100
Desvio Orçamental
Valor Realizado − Valor Orçamentado
Desvio Orçamental (%)
((Realizado − Orçamentado) / Orçamentado) × 100
16. Marketing e Clientes
KPI
Fórmula
CAC
Custos de Marketing e Vendas / Novos Clientes
LTV — Lifetime Value
Ticket Médio × Frequência de Compra × Tempo Médio de Retenção
LTV / CAC
LTV / CAC
Conversão de Leads (%)
(Clientes Obtidos / Leads) × 100
Custo por Lead
Investimento em Marketing / Nº de Leads
Receita por Canal
Σ Receita proveniente do Canal
17. Índices de Diagnóstico
KPI
Fórmula
ISF — Índice de Saúde Financeira
(Liquidez × 20%) + (Rentabilidade × 25%) + (Endividamento × 15%) + (Caixa
× 20%) + (Eficiência × 10%) + (Crescimento × 10%)
Score de Risco Financeiro
(Inadimplência × 25%) + (Endividamento × 20%) + (Liquidez × 20%) + (Fluxo
de Caixa × 20%) + (Rentabilidade × 15%)
Índice de Sustentabilidade Financeira
Fluxo de Caixa Operacional / Obrigações Financeiras
Estrutura recomendada para cada KPI no Master KPI Dictionary
• Código único do KPI
• Nome oficial
• Categoria e subcategoria
• Definição técnica
• Fórmula objetiva
• Unidade de medida
• Periodicidade de cálculo

---

## Página 71

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 5
• Fonte/campo de dados
• Regras de validação e integridade
• Tratamento de zero, nulo e dados insuficientes
• Regra técnica de interpretação
• Regra de scoring
• Benchmark contextual
• Regra de diagnóstico
• Dependências com outros KPIs
• Mensagem de alerta e recomendação
Documento de referência — as fórmulas devem ser consideradas fórmulas-base até à auditoria metodológica e definição final do Master
KPI Dictionary V1.0.

---

## Página 72

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 1
 MASTER FORMULAS — KPIs
Biblioteca de fórmulas para a Plataforma Inteligente de Diagnóstico Económico e Financeiro para Micro e
 PME em Angola — versão de trabalho.
Nota metodológica: este documento organiza as fórmulas-base. Antes da implementação definitiva no motor de
diagnóstico, cada KPI deve ser validado quanto à definição, período de cálculo, unidade, fonte de dados, tratamento
de valores nulos/zero, regra técnica, scoring e benchmark contextual.
1. Vendas e Receita
KPI
Fórmula
Receita Total
Σ Vendas
Crescimento das Vendas (%)
((Vendas do Período Atual − Vendas do Período Anterior) / Vendas do Período
Anterior) × 100
Ticket Médio
Receita Total / Nº de Vendas
Receita por Cliente
Receita Total / Nº de Clientes Ativos
Receita por Produto
Σ Vendas do Produto
Participação do Produto nas Vendas (%)
(Vendas do Produto / Vendas Totais) × 100
Meta de Vendas Atingida (%)
(Vendas Realizadas / Meta de Vendas) × 100
Desvio das Vendas
Vendas Realizadas − Meta de Vendas
Crescimento de Clientes (%)
((Clientes Atuais − Clientes Anteriores) / Clientes Anteriores) × 100
Taxa de Retenção de Clientes (%)
((Clientes Finais − Clientes Novos) / Clientes Iniciais) × 100
Taxa de Churn (%)
(Clientes Perdidos / Clientes Iniciais) × 100
2. Custos
KPI
Fórmula
Custo Total
Custos Fixos + Custos Variáveis
Custo Variável Total
Σ Custos Variáveis
Custo Fixo Total
Σ Custos Fixos
Custo por Unidade
Custo Total / Quantidade Produzida ou Vendida
Custo Médio por Cliente
Custos Totais / Nº de Clientes
Crescimento dos Custos (%)
((Custos Atuais − Custos Anteriores) / Custos Anteriores) × 100
Peso dos Custos sobre as Vendas (%)
(Custos Totais / Receita Total) × 100
CAC — Custo de Aquisição de Cliente
(Investimento em Marketing + Vendas) / Nº de Novos Clientes
3. Margem e Rentabilidade
KPI
Fórmula
Lucro Bruto
Receita − Custo das Mercadorias Vendidas
Margem Bruta (%)
(Lucro Bruto / Receita) × 100
Margem de Contribuição
Receita − Custos Variáveis
Margem de Contribuição (%)
(Margem de Contribuição / Receita) × 100
Lucro Operacional
Lucro Bruto − Despesas Operacionais
Margem Operacional (%)
(Lucro Operacional / Receita) × 100

---

## Página 73

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 2
KPI
Fórmula
Lucro Líquido
Receita Total − Todos os Custos e Despesas − Impostos − Encargos
Financeiros
Margem Líquida (%)
(Lucro Líquido / Receita Total) × 100
4. Ponto de Equilíbrio
KPI
Fórmula
Ponto de Equilíbrio em Valor
Custos Fixos / Margem de Contribuição (%)
Ponto de Equilíbrio em Unidades
Custos Fixos / (Preço de Venda Unitário − Custo Variável Unitário)
Margem de Segurança (%)
((Vendas Atuais − Vendas no Ponto de Equilíbrio) / Vendas Atuais) × 100
5. Liquidez
KPI
Fórmula
Liquidez Corrente
Ativo Circulante / Passivo Circulante
Liquidez Seca
(Ativo Circulante − Inventários) / Passivo Circulante
Liquidez Imediata
Disponibilidades / Passivo Circulante
Capital Circulante Líquido
Ativo Circulante − Passivo Circulante
6. Caixa e Tesouraria
KPI
Fórmula
Saldo de Caixa
Entradas de Caixa − Saídas de Caixa
Fluxo de Caixa Líquido
Total de Entradas − Total de Saídas
Geração de Caixa Operacional
Recebimentos Operacionais − Pagamentos Operacionais
Cobertura de Despesas (meses)
Disponibilidades / Despesas Operacionais Médias Mensais
Burn Rate
Saídas de Caixa Mensais − Entradas de Caixa Mensais
Runway (meses)
Caixa Disponível / Burn Rate Mensal
7. Contas a Receber
KPI
Fórmula
Contas a Receber
Σ Faturas Pendentes de Clientes
PMR — Prazo Médio de Recebimento
(Contas a Receber / Vendas a Crédito) × Nº de Dias
Taxa de Inadimplência (%)
(Valores Vencidos / Total de Valores a Receber) × 100
Taxa de Recebimento (%)
(Valores Recebidos / Valores Faturados) × 100
Perda Estimada com Clientes
Σ (Valores em Risco × Taxa de Perda Esperada)
8. Contas a Pagar
KPI
Fórmula
Contas a Pagar
Σ Faturas Pendentes de Fornecedores
PMP — Prazo Médio de Pagamento
(Contas a Pagar / Compras a Crédito) × Nº de Dias
Taxa de Pagamento no Prazo (%)
(Pagamentos Realizados no Prazo / Total de Pagamentos) × 100
Obrigações Vencidas
Σ Contas a Pagar Vencidas

---

## Página 74

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 3
KPI
Fórmula
Concentração de Fornecedores (%)
(Valor Comprado do Fornecedor / Compras Totais) × 100
9. Stock / Inventário
KPI
Fórmula
Giro de Stock
Custo das Mercadorias Vendidas / Stock Médio
Stock Médio
(Stock Inicial + Stock Final) / 2
Dias de Stock
365 / Giro de Stock
Cobertura de Stock
Stock Atual / Consumo Médio Diário
Stock Mínimo
Consumo Médio Diário × Lead Time
Ponto de Reposição
(Consumo Médio Diário × Prazo de Reposição) + Stock de Segurança
Stock Excedente
Stock Atual − Stock Necessário
Taxa de Ruptura de Stock (%)
(Nº de Ocorrências de Ruptura / Nº Total de Oportunidades de Venda) × 100
Taxa de Perdas de Stock (%)
(Valor das Perdas / Valor Total do Stock) × 100
10. Eficiência Operacional
KPI
Fórmula
Receita por Funcionário
Receita Total / Nº de Funcionários
Lucro por Funcionário
Lucro Líquido / Nº de Funcionários
Custo de Pessoal (%)
(Custos com Pessoal / Receita) × 100
Despesas Operacionais (%)
(Despesas Operacionais / Receita) × 100
Produtividade
Output Produzido / Recursos Utilizados
11. Endividamento
KPI
Fórmula
Endividamento Total (%)
(Passivo Total / Ativo Total) × 100
Dívida / Património Líquido
Passivo Total / Património Líquido
Dívida Financeira / EBITDA
Dívida Financeira Líquida / EBITDA
Cobertura de Juros
EBIT / Despesas Financeiras
Dívida Financeira Líquida
Dívida Financeira Total − Caixa e Equivalentes
12. Rentabilidade do Capital
KPI
Fórmula
ROA — Retorno sobre Ativos (%)
(Lucro Líquido / Ativo Total Médio) × 100
ROE — Retorno sobre Património (%)
(Lucro Líquido / Património Líquido Médio) × 100
ROI — Retorno sobre Investimento (%)
((Ganho do Investimento − Custo do Investimento) / Custo do Investimento) ×
100
ROS — Retorno sobre Vendas (%)
(Lucro Líquido / Receita) × 100
13. Ciclo Financeiro

---

## Página 75

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 4
KPI
Fórmula
Ciclo Operacional (dias)
PMR + Dias de Stock
CCC — Ciclo de Conversão de Caixa (dias)
PMR + Dias de Stock − PMP
14. Crescimento
KPI
Fórmula
Crescimento da Receita (%)
((Receita Atual / Receita Anterior) − 1) × 100
Crescimento do Lucro (%)
((Lucro Atual / Lucro Anterior) − 1) × 100
Crescimento do EBITDA (%)
((EBITDA Atual / EBITDA Anterior) − 1) × 100
Crescimento de Clientes (%)
((Clientes Atuais / Clientes Anteriores) − 1) × 100
Crescimento do Ticket Médio (%)
((Ticket Atual / Ticket Anterior) − 1) × 100
15. Orçamento
KPI
Fórmula
Execução Orçamental (%)
(Valor Realizado / Valor Orçamentado) × 100
Desvio Orçamental
Valor Realizado − Valor Orçamentado
Desvio Orçamental (%)
((Realizado − Orçamentado) / Orçamentado) × 100
16. Marketing e Clientes
KPI
Fórmula
CAC
Custos de Marketing e Vendas / Novos Clientes
LTV — Lifetime Value
Ticket Médio × Frequência de Compra × Tempo Médio de Retenção
LTV / CAC
LTV / CAC
Conversão de Leads (%)
(Clientes Obtidos / Leads) × 100
Custo por Lead
Investimento em Marketing / Nº de Leads
Receita por Canal
Σ Receita proveniente do Canal
17. Índices de Diagnóstico
KPI
Fórmula
ISF — Índice de Saúde Financeira
(Liquidez × 20%) + (Rentabilidade × 25%) + (Endividamento × 15%) + (Caixa
× 20%) + (Eficiência × 10%) + (Crescimento × 10%)
Score de Risco Financeiro
(Inadimplência × 25%) + (Endividamento × 20%) + (Liquidez × 20%) + (Fluxo
de Caixa × 20%) + (Rentabilidade × 15%)
Índice de Sustentabilidade Financeira
Fluxo de Caixa Operacional / Obrigações Financeiras
Estrutura recomendada para cada KPI no Master KPI Dictionary
• Código único do KPI
• Nome oficial
• Categoria e subcategoria
• Definição técnica
• Fórmula objetiva
• Unidade de medida
• Periodicidade de cálculo

---

## Página 76

Master Formulas — Plataforma Inteligente de Diagnóstico para Micro e PME
Página 5
• Fonte/campo de dados
• Regras de validação e integridade
• Tratamento de zero, nulo e dados insuficientes
• Regra técnica de interpretação
• Regra de scoring
• Benchmark contextual
• Regra de diagnóstico
• Dependências com outros KPIs
• Mensagem de alerta e recomendação
Documento de referência — as fórmulas devem ser consideradas fórmulas-base até à auditoria metodológica e definição final do Master
KPI Dictionary V1.0.

---
