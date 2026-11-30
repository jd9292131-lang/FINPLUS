# FINPLUS — Documento de Arquitectura, Modelo de Negócio e Especificação Funcional

> Transcrição de consulta do PDF original: `FINPLUS - Documento de Arquitectura, Modelo de Negócio e Especificação Funcional (1).pdf`  
> Páginas no original: **9**.  
> **Fonte oficial:** o PDF original. Esta versão Markdown facilita pesquisa e consulta; tabelas, diagramas, elementos gráficos, cabeçalhos e disposição visual devem ser conferidos no PDF quando a apresentação visual for relevante.

---

## Página 1

FINPLUS
Documento de Arquitectura, Modelo de Negócio e Especificação Funcional do
Software
Designação FINPLUS – Ecossistema Integrado de Gestão Empresarial e Inteligência Financeira
Mercado Inicial República de Angola
Público-Alvo Micro, Pequenas e Médias Empresas (MPMEs)
Modelo Tecnológico Híbrido – Web/Cloud com capacidade de operação local/offline e sincronização
Natureza Software de gestão empresarial integrado, modular e escalável
1. VISÃO GERAL DO PROJECTO
O FINPLUS é um ecossistema tecnológico de gestão empresarial destinado a apoiar as empresas na
organização, gestão, controlo e análise das suas actividades económicas e financeiras.
O software pretende centralizar as principais operações empresariais numa única plataforma, permitindo
que os gestores tenham acesso a informações organizadas, indicadores de desempenho, relatórios
financeiros, diagnósticos empresariais e recomendações para a tomada de decisões.
O sistema deverá integrar ferramentas de gestão operacional, financeira, comercial, administrativa e
estratégica, com inteligência artificial incorporada.
O FINPLUS deverá ser desenvolvido com uma arquitectura modular, permitindo a expansão progressiva
das funcionalidades sem comprometer a estrutura central do sistema.
2. OBJECTIVO GERAL
Desenvolver uma plataforma integrada de gestão empresarial que permita às MPMEs controlar as suas
operações, acompanhar o desempenho económico-financeiro, identificar riscos, avaliar a
sustentabilidade do negócio e melhorar a qualidade das decisões de gestão.
2.1. Objectivos Específicos
1. Centralizar as informações empresariais.
2. Automatizar processos administrativos e financeiros.
3. Controlar receitas, custos, despesas e resultados.
4. Gerir tesouraria, caixa e contas bancárias.
5. Controlar clientes, fornecedores e transacções.
6. Acompanhar contas a pagar e a receber.
7. Gerir stocks, compras e vendas.
8. Avaliar a situação económica e financeira das empresas.
9. Calcular e interpretar indicadores de desempenho.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 1 of 9

---

## Página 2

10. Identificar riscos financeiros e operacionais.
11. Produzir relatórios e dashboards automáticos.
12. Integrar inteligência artificial para apoio à gestão.
13. Disponibilizar informação para apoiar decisões de financiamento e investimento.
14. Permitir a utilização do sistema online e, dentro das funcionalidades autorizadas, offline.
3. MODELO DO SOFTWARE
O FINPLUS deverá funcionar através de quatro modelos complementares:
3.1. Modelo de Gestão Empresarial
Responsável pela gestão das actividades quotidianas da empresa, incluindo administração, operações,
vendas, compras, clientes, fornecedores e recursos.
3.2. Modelo Económico-Financeiro
Responsável pelo registo, organização, tratamento e análise das informações financeiras, incluindo
receitas, custos, despesas, activos, passivos, capital próprio, liquidez e rentabilidade.
3.3. Modelo de Inteligência Empresarial
Responsável pela análise de dados, identificação de padrões, acompanhamento de indicadores,
interpretação de resultados e geração de recomendações através de inteligência artificial.
3.4. Modelo Tecnológico Híbrido
O sistema terá uma estrutura Web/Cloud como base, com possibilidade de utilização local/offline e
sincronização posterior quando a ligação à internet for restabelecida.
A funcionalidade offline deverá respeitar regras de segurança, integridade, controlo de conflitos e
validação dos dados durante a sincronização.
4. ARQUITECTURA GERAL DO SISTEMA
A arquitectura deverá ser organizada em cinco camadas interligadas:
Camada Arquitectural Componentes e Responsabilidades Técnicas
Camada 1 – Interface do
Utilizador
Aplicação Web; interface adaptável a computadores, tablets e telemóveis;
painel principal; menus de navegação; formulários de registo; dashboards;
relatórios.
Camada 2 – Aplicação e Lógica
de Negócio
Gestão de utilizadores; gestão empresarial; processamento de operações;
regras de validação; cálculos financeiros; gestão de permissões; fluxos de
aprovação.
Camada 3 – Inteligência e
Processamento
Motor de indicadores (KPI); motor de diagnóstico; motor de classificação de
riscos; motor de recomendações; assistente de inteligência artificial; motor
de relatórios.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 2 of 9

---

## Página 3

Camada Arquitectural Componentes e Responsabilidades Técnicas
Camada 4 – Dados e
Armazenamento
Base de dados central; registos financeiros; histórico de operações;
documentos; indicadores; registos de auditoria; cópias de segurança.
Camada 5 – Integrações e
Conectividade
Serviços externos; integrações bancárias quando autorizadas e
tecnicamente disponíveis; exportação de documentos; APIs; sincronização
Cloud/Local; serviços de notificações.
5. ESTRUTURA FUNCIONAL – MÓDULOS DO FINPLUS
O software deverá possuir os seguintes 18 módulos principais:
MÓDULO 01 – ACESSO E SEGURANÇA
Registo de utilizadores, autenticação e recuperação de palavra-passe.
Gestão de sessões, perfis de acesso e permissões por módulo.
Registo de actividades e segurança das informações.
MÓDULO 02 – CADASTRO E GESTÃO EMPRESARIAL
Identificação da empresa, denominação social, NIF, sector de actividade, localização e dimensão
empresarial.
Estrutura organizacional, dados dos responsáveis, exercícios económicos e configurações da
empresa.
MÓDULO 03 – GESTÃO ADMINISTRATIVA
Gestão documental, arquivo empresarial, gestão de contratos e correspondência.
Registo de documentos, controlo de tarefas e gestão de responsabilidades.
MÓDULO 04 – GESTÃO FINANCEIRA
Registo de receitas, custos e despesas.
Controlo de entradas e saídas, fluxo de caixa, contas a pagar e contas a receber.
Saldos financeiros e controlo de compromissos financeiros.
MÓDULO 05 – TESOURARIA E BANCOS
Gestão de caixa, contas bancárias, movimentos bancários, transferências, depósitos e levantamentos.
Reconciliação bancária, saldos disponíveis, saldos contabilísticos, transferências pendentes e
previsão de liquidez.
MÓDULO 06 – VENDAS E FACTURAÇÃO
Registo de vendas, emissão e gestão de facturas, recibos, notas de débito e notas de crédito.
Controlo de recebimentos, histórico de vendas e relatórios comerciais.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 3 of 9

---

## Página 4

MÓDULO 07 – COMPRAS E FORNECEDORES
Cadastro de fornecedores, registo de compras e controlo de facturas de fornecedores.
Contas a pagar, prazos de pagamento, histórico de compras e avaliação de fornecedores.
MÓDULO 08 – CLIENTES E CRM
Cadastro de clientes, histórico de relacionamento, controlo de crédito concedido e controlo de
cobranças.
Segmentação de clientes, análise de comportamento e indicadores de fidelização.
MÓDULO 09 – STOCK E INVENTÁRIO
Cadastro de produtos, entradas e saídas, existências, custos de stock e inventários.
Stock mínimo, alertas de reposição, controlo de perdas e rotação de stocks.
MÓDULO 10 – RECURSOS HUMANOS
Cadastro de colaboradores, departamentos, funções e remunerações.
Controlo de assiduidade, custos com pessoal e relatórios de recursos humanos.
MÓDULO 11 – GESTÃO DE ACTIVOS
Cadastro de activos, valor de aquisição, data de aquisição e vida útil.
Depreciações, manutenção e valor contabilístico.
MÓDULO 12 – DIAGNÓSTICO ECONÓMICO-FINANCEIRO
Este será um dos módulos centrais e diferenciadores do FINPLUS. Deverá permitir:
Recolha de dados financeiros e organização dos dados por período.
Análise de receitas e despesas, custos, rentabilidade, liquidez, tesouraria, endividamento e eficiência.
Análise comercial, análise de clientes e análise de stocks.
Avaliação da capacidade de pagamento, identificação de fragilidades e classificação de riscos.
Emissão de diagnóstico empresarial e recomendações de melhoria.
Regra crítica: O sistema deverá distinguir dados iguais a zero, dados inexistentes e dados inválidos. Nenhum
indicador deverá produzir conclusões quando as respectivas dependências não estiverem satisfeitas.
MÓDULO 13 – INDICADORES DE DESEMPENHO (KPI)
O FINPLUS terá uma estrutura de exactamente 100 KPIs, organizados em grupos de dez. Cada KPI
deverá possuir:
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 4 of 9

---

## Página 5

Código único, nome, definição e objectivo.
Dados de entrada, fórmula de cálculo, dependências, regras de validação e tratamento de dados
ausentes.
Resultado, interpretação, classificação, benchmark (quando aplicável), recomendações e histórico de
resultados.
Regra crítica: A numeração e o catálogo dos 100 KPIs deverão respeitar o documento mestre aprovado, sem
duplicações, alterações ou acréscimos não autorizados.
MÓDULO 14 – GESTÃO DE RELATÓRIOS E DASHBOARDS
Dashboard geral, dashboard financeiro, dashboard comercial e dashboard operacional.
Relatórios mensais, relatórios anuais, comparação entre períodos, gráficos, indicadores de
desempenho e relatórios personalizados.
Exportação para PDF e Excel.
MÓDULO 15 – INTELIGÊNCIA ARTIFICIAL
O FINPLUS deverá integrar um assistente inteligente para apoiar os utilizadores, com as seguintes
funcionalidades:
Responder a questões sobre a empresa, explicar indicadores financeiros e interpretar relatórios.
Identificar tendências, detectar anomalias e identificar possíveis riscos.
Sugerir medidas correctivas, apoiar o planeamento financeiro, gerar resumos executivos e auxiliar na
tomada de decisões.
Regra crítica: A inteligência artificial não deverá inventar dados nem alterar registos financeiros. As suas respostas
deverão basear-se em informações efectivamente disponíveis e validadas no sistema.
MÓDULO 16 – PLANEAMENTO ESTRATÉGICO
Definição de objectivos, planeamento financeiro, orçamentos, previsões e metas empresariais.
Acompanhamento de resultados, análise de desvios e planos de melhoria.
MÓDULO 17 – GESTÃO DE FINANCIAMENTO E CRÉDITO
Registo de financiamentos, identificação de instituições financeiras, registo de empréstimos, taxas de
juro, prazos e prestações.
Obrigações financeiras, capacidade de pagamento, esforço financeiro, histórico de endividamento e
simulação de financiamento.
Nota funcional: Este módulo deverá apoiar a preparação de informação para análise de crédito, sem substituir a
decisão da instituição financeira.
MÓDULO 18 – NOTIFICAÇÕES E ALERTAS
Pagamentos próximos, facturas vencidas, recebimentos pendentes e stock reduzido.
Anomalias financeiras, compromissos futuros, alertas de liquidez e alertas de desempenho.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 5 of 9

---

## Página 6

6. MODELO DE DADOS E RELACIONAMENTO
A base de dados deverá ser organizada por 30 entidades relacionadas:
1. Empresa 11. Despesa 21. Passivo
2. Utilizador 12. Cliente 22. Financiamento
3. Perfil 13. Fornecedor 23. Capital próprio
4. Permissão 14. Produto 24. Movimento bancário
5. Exercício económico 15. Stock 25. Reconciliação bancária
6. Período 16. Factura 26. KPI
7. Conta 17. Recibo 27. Diagnóstico
8. Transacção 18. Conta a pagar 28. Relatório
9. Receita 19. Conta a receber 29. Documento
10. Custo 20. Activo 30. Histórico de alterações
Cada registo financeiro deverá estar associado à empresa, período, origem, data, utilizador responsável
e estado de validação. Deverão existir identificadores únicos, integridade referencial, regras de
consistência e histórico de alterações.
7. FLUXO GERAL DE FUNCIONAMENTO
O funcionamento operacional e analítico do sistema deverá seguir esta sequência:
1. Registo da empresa.
2. Configuração inicial.
3. Registo dos utilizadores.
4. Inserção dos dados empresariais.
5. Registo das operações.
6. Validação dos dados.
7. Organização dos dados financeiros.
8. Processamento dos indicadores.
9. Execução do diagnóstico.
10. Identificação de riscos.
11. Geração de relatórios.
12. Apresentação de recomendações.
13. Acompanhamento da evolução empresarial.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 6 of 9

---

## Página 7

8. MODELO DE UTILIZADORES
O sistema deverá permitir diferentes níveis de acesso, respeitando estritamente as permissões atribuídas
a cada perfil:
Perfil de Utilizador Âmbito de Acesso e Responsabilidades
Administrador Geral Administração técnica e gestão global da plataforma.
Administrador Empresarial Configuração da empresa e gestão dos utilizadores autorizados.
Gestor Acompanhamento e análise da actividade empresarial.
Financeiro Operações e informações financeiras.
Comercial Vendas, clientes e relacionamento comercial.
Operacional Registos operacionais autorizados.
Consultor Acesso autorizado aos dados de análise e diagnóstico.
Visualizador Consulta de informações sem autorização para alterações.
9. MODELO TECNOLÓGICO HÍBRIDO
A arquitectura será baseada em Web/Cloud, permitindo também operação local/offline nas
funcionalidades previamente autorizadas, sob os seguintes requisitos:
Armazenamento local seguro e identificação de operações não sincronizadas.
Sincronização automática ou manual com controlo de duplicações e resolução de conflitos.
Registo de sincronizações, protecção contra perda de dados e validação antes da integração na base
de dados central.
Regra de integridade: A utilização offline não deverá permitir que operações não validadas sejam tratadas como
informação financeira definitivamente consolidada.
10. SEGURANÇA E PROTECÇÃO DE DADOS
Deverá ser considerada a legislação angolana aplicável à protecção de dados e às actividades
empresariais, implementando os seguintes mecanismos:
Autenticação segura, controlo de permissões e gestão de sessões.
Encriptação de dados em trânsito e em repouso.
Separação rigorosa dos dados de diferentes empresas (isolamento multi-empresa).
Registo de auditoria, histórico de alterações, cópias de segurança e recuperação de dados.
Protecção contra acessos indevidos.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 7 of 9

---

## Página 8

11. MODELO COMERCIAL DO SOFTWARE
O FINPLUS deverá ser concebido como uma plataforma comercializável, com quatro modalidades de
acesso propostas: Plano Básico, Plano Profissional, Plano Empresarial e Plano Corporativo.
A diferenciação entre planos poderá considerar: número de utilizadores, número de empresas, módulos
disponíveis, capacidade de armazenamento, funcionalidades de inteligência artificial, relatórios
avançados e serviços de consultoria e suporte. A estrutura de preços e os limites de cada plano deverão
ser definidos numa fase comercial própria.
12. PLANO DE DESENVOLVIMENTO
O desenvolvimento deverá ser progressivo e dividido em cinco fases:
Fase de Execução Escopo Funcional e Objectivo
Fase 1 – MVP Web Acesso e segurança; cadastro empresarial; gestão financeira essencial;
tesouraria; clientes e fornecedores; dados financeiros; indicadores essenciais;
diagnóstico económico-financeiro; dashboard inicial; relatórios básicos.
Objectivo: testar e validar o funcionamento com empresas-piloto.
Fase 2 – Expansão
Funcional
Vendas e facturação; compras; stocks; recursos humanos; activos; planeamento;
gestão de financiamento; relatórios avançados.
Fase 3 – Inteligência
Empresarial
Assistente de inteligência artificial; recomendações inteligentes; detecção de
anomalias; previsões financeiras; análise de tendências.
Fase 4 – Arquitectura
Híbrida
Operação offline; armazenamento local; sincronização; gestão de conflitos;
testes de integridade.
Fase 5 – Comercialização e
Escala
Planos comerciais; gestão de subscrições; expansão da capacidade;
integrações externas; evolução da plataforma.
13. REQUISITOS DE QUALIDADE
O programador deverá garantir os seguintes atributos de qualidade de engenharia e experiência de
utilização:
Interface simples e profissional, com facilidade de utilização por pessoas sem formação financeira.
Arquitectura modular, escalabilidade e facilidade de manutenção.
Segurança, fiabilidade dos cálculos, consistência dos dados e rastreabilidade das operações.
Desempenho adequado, compatibilidade com dispositivos móveis e documentação técnica completa.
14. ENTREGÁVEIS DO PROGRAMADOR
O desenvolvimento deverá incluir os seguintes 15 entregáveis técnicos e documentais:
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 8 of 9

---

## Página 9

1. Documento de arquitectura técnica.
2. Diagrama de arquitectura.
3. Modelo de base de dados.
4. Diagrama de entidades e relacionamentos.
5. Protótipo das interfaces.
6. Código-fonte.
7. Estrutura dos módulos.
8. Documentação das APIs.
9. Regras de negócio implementadas.
10. Testes funcionais.
11. Testes de segurança.
12. Manual de utilização.
13. Manual técnico.
14. Processo de instalação e publicação.
15. Plano de manutenção e evolução.
15. CRITÉRIOS DE ACEITAÇÃO
Cada módulo só deverá ser considerado concluído depois de verificados todos os requisitos seguintes:
As funcionalidades previstas estarem implementadas e os dados serem correctamente registados.
As validações funcionarem, os cálculos apresentarem resultados correctos e as dependências
estarem respeitadas.
Os acessos obedecerem às permissões, os testes previstos serem aprovados e a documentação
técnica estar actualizada.
Critério mandatório: Nenhum módulo deverá ser considerado concluído apenas por apresentar uma interface
visual.
16. ORIENTAÇÃO FINAL AO PROGRAMADOR
O FINPLUS deverá ser desenvolvido como um ecossistema integrado de gestão empresarial e não como
um conjunto de ferramentas independentes. Todos os módulos deverão partilhar uma estrutura comum
de dados, regras de negócio, segurança, histórico e controlo.
A arquitectura deverá permitir que novos módulos e funcionalidades sejam incorporados
progressivamente, sem necessidade de reconstruir o sistema central. O desenvolvimento deverá
respeitar os documentos mestres, as regras funcionais, as fórmulas, as dependências e as decisões
previamente validadas pela proprietária do projecto.
VISÃO FINAL
Construir uma plataforma tecnológica capaz de transformar a forma como as MPMEs gerem,
controlam, analisam e desenvolvem os seus negócios, contribuindo para a sustentabilidade
empresarial, a inclusão financeira e o desenvolvimento económico de Angola.
FINPLUS – Gestão inteligente. Decisões estratégicas. Crescimento sustentável.
FINPLUS – Arquitectura, Modelo de Negócio e Especificação Funcional Page 9 of 9

---
