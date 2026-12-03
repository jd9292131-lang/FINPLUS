# ADR-003 — Tecnologia de Execução do Serviço Windows FINPLUS

- **Estado:** Aprovado, sujeito a validação técnica
- **Data:** 04/12/2026
- **Projecto:** FINPLUS
- **Decisões relacionadas:**
  - ADR-001 — Arquitectura Local e Offline
  - ADR-002 — Arquitectura Desktop, Instalação e Execução

## 1. Contexto

O FINPLUS deverá funcionar como uma aplicação empresarial local, instalada num computador principal por empresa.

A arquitectura aprovada utiliza Electron como aplicação desktop, Next.js como aplicação e API, PostgreSQL como base de dados local e um serviço Windows independente para manter o backend em execução.

É necessário escolher uma tecnologia que permita executar e controlar o backend Next.js como serviço Windows, garantindo que o sistema permanece disponível mesmo quando a aplicação Electron é encerrada.

## 2. Decisão

Foi aprovada a utilização do **WinSW (Windows Service Wrapper)** como tecnologia prevista para gerir o Serviço Windows FINPLUS.

A adopção fica sujeita a testes técnicos de compatibilidade, estabilidade, instalação, execução e recuperação.

O WinSW será responsável por gerir o ciclo de vida do processo Node.js que executará o backend Next.js.

## 3. Responsabilidades do WinSW

A configuração do serviço deverá permitir:

- Instalação do serviço Windows.
- Arranque automático com o Windows.
- Execução do backend Next.js em segundo plano.
- Encerramento controlado do serviço.
- Reinício do processo em caso de falha, segundo uma política configurada.
- Registo de eventos e erros.
- Consulta do estado do serviço.
- Operações administrativas de iniciar, parar e reiniciar.

O serviço deverá funcionar independentemente da janela Electron e da sessão interactiva do administrador.

## 4. Separação de responsabilidades

### 4.1. WinSW

Responsável por gerir o processo do backend como serviço Windows.

Não deverá conter regras de negócio nem implementar funcionalidades da aplicação.

### 4.2. Node.js e Next.js

Responsáveis pela execução da aplicação e da API do FINPLUS.

O processo deverá utilizar a versão de Node.js distribuída e validada com a versão comercial do FINPLUS.

A execução deverá utilizar uma configuração de produção adequada, preferencialmente através da distribuição standalone do Next.js, depois de validada a compatibilidade com os requisitos do projecto.

### 4.3. Electron

Responsável pela interface desktop e pela gestão administrativa do servidor.

O Electron poderá consultar o estado do serviço e solicitar operações administrativas autorizadas, mas não será responsável por manter o backend em execução.

### 4.4. PostgreSQL

Continuará a funcionar como serviço independente, com arranque automático e acesso limitado ao próprio computador.

A ordem de arranque e as verificações de disponibilidade da base de dados deverão ser tratadas pela configuração e lógica de inicialização do FINPLUS.

## 5. Gestão de falhas e recuperação

A configuração do serviço deverá contemplar:

- Detecção de encerramento inesperado do backend.
- Política controlada de reinício automático.
- Registo dos erros que originaram a falha.
- Limitação de reinícios repetidos em caso de falha persistente.
- Encerramento gracioso para evitar interrupções desnecessárias.
- Verificação de disponibilidade do backend após o arranque.

O mecanismo de reinício não deverá substituir a monitorização de saúde da aplicação.

Deverá existir um mecanismo de health check para verificar se o backend está efectivamente operacional.

## 6. Logs e diagnóstico

Os registos deverão permitir identificar:

- Arranque do serviço.
- Encerramento do serviço.
- Falhas do processo Node.js.
- Erros de inicialização.
- Reinícios automáticos.
- Problemas de comunicação com a base de dados, quando reportados pela aplicação.

Os logs deverão ficar numa localização persistente, fora da pasta de instalação da aplicação.

A retenção e rotação dos logs serão especificadas durante a implementação, evitando crescimento ilimitado dos ficheiros.

## 7. Segurança

A implementação deverá respeitar os seguintes princípios:

- Executar o serviço com as permissões mínimas necessárias.
- Não utilizar a conta de administrador do Windows como requisito permanente de execução.
- Proteger os ficheiros de configuração e credenciais.
- Restringir o acesso administrativo ao serviço.
- Não permitir que os computadores clientes controlem directamente o serviço Windows.
- Garantir que as operações de administração são realizadas apenas por utilizadores autorizados através da aplicação Electron.

## 8. Compatibilidade

A solução deverá ser testada nos sistemas operativos previstos para a primeira versão comercial:

- Windows 11 Pro.
- Windows 10 Pro 22H2, com as condições de suporte definidas no ADR-002.
- Windows Server 2019.
- Windows Server 2022.
- Windows Server 2025.

A compatibilidade do WinSW, do Node.js e do backend Next.js deverá ser verificada em cada ambiente.

A versão concreta do WinSW deverá ser seleccionada após avaliação da estabilidade, compatibilidade e licença.

Não deverá ser adoptada automaticamente uma versão prévia ou experimental para a distribuição comercial.

## 9. Integração no instalador

O instalador único do FINPLUS deverá automatizar:

1. Inclusão do WinSW no pacote de instalação.
2. Preparação dos ficheiros de configuração do serviço.
3. Definição do executável e dos argumentos de arranque do backend.
4. Definição das localizações dos logs.
5. Registo do Serviço Windows FINPLUS.
6. Configuração do arranque automático.
7. Inicialização do serviço.
8. Verificação de funcionamento.

A instalação e remoção do serviço deverão ser efectuadas de forma controlada.

Uma actualização da aplicação não deverá eliminar a base de dados nem os dados persistentes.

## 10. Testes técnicos obrigatórios

Antes da distribuição comercial deverão ser realizados, pelo menos, os seguintes testes:

1. Instalação limpa do serviço.
2. Arranque automático após reiniciar o Windows.
3. Funcionamento do backend sem abrir o Electron.
4. Encerramento do Electron sem interromper o backend.
5. Acesso simultâneo de vários computadores pela rede local.
6. Encerramento e reinício controlado do serviço.
7. Recuperação após falha inesperada do processo Node.js.
8. Verificação dos logs de execução e erro.
9. Funcionamento sem ligação à Internet.
10. Comunicação com PostgreSQL local.
11. Actualização do backend sem perda de dados.
12. Desinstalação e reinstalação sem eliminação dos dados empresariais.

Os testes deverão ser realizados nos sistemas operativos suportados.

## 11. Alternativas consideradas

### Serviço Windows próprio em .NET

Permite desenvolver um serviço específico para controlar o backend, mas acrescenta complexidade de implementação e manutenção.

Poderá ser reconsiderado se os testes demonstrarem limitações relevantes no WinSW.

### NSSM

Foi considerado como alternativa, mas não será a escolha prevista para a primeira versão comercial.

A decisão poderá ser revista se surgirem problemas técnicos que justifiquem uma tecnologia diferente.

## 12. Consequências da decisão

### Benefícios esperados

- Separação entre aplicação desktop e backend.
- Arranque automático com o Windows.
- Continuidade de funcionamento após fechar o Electron.
- Gestão centralizada do serviço.
- Simplificação da instalação.
- Mecanismos de recuperação e diagnóstico.

### Responsabilidades adicionais

- Testar compatibilidade com os sistemas operativos suportados.
- Configurar correctamente o ciclo de vida do processo Node.js.
- Implementar health checks.
- Controlar logs e reinícios.
- Validar permissões e segurança.
- Garantir que actualizações preservam os dados existentes.

## 13. Decisão final

Fica aprovada a utilização do WinSW como tecnologia prevista para gerir o Serviço Windows FINPLUS, responsável por manter o backend Next.js em execução independente da aplicação Electron.

A adopção definitiva para a versão comercial fica condicionada à aprovação dos testes técnicos definidos neste documento.

Qualquer substituição do WinSW deverá ser justificada e documentada através de uma nova decisão técnica (ADR).