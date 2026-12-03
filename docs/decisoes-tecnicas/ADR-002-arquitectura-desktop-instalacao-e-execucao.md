# ADR-002 — Arquitectura Desktop, Instalação e Execução do FINPLUS

- **Estado:** Aprovado
- **Data:** 03/12/2026
- **Projecto:** FINPLUS
- **Decisão relacionada:** ADR-001 — Arquitectura Local e Offline

## 1. Contexto

O FINPLUS será uma aplicação de gestão empresarial instalada localmente em cada empresa, com funcionamento offline como requisito central.

Cada empresa terá uma instalação central num computador ou servidor próprio, onde funcionarão a aplicação FINPLUS e a sua base de dados exclusiva.

Os restantes computadores da empresa poderão aceder ao sistema através da rede local (LAN), utilizando um navegador, sem necessidade de instalar Electron, PostgreSQL, Node.js ou outros componentes do FINPLUS.

É necessário definir uma arquitectura de instalação e execução que proporcione uma experiência profissional no computador principal, permita a gestão integrada do servidor e garanta que o sistema permanece disponível mesmo quando a aplicação desktop é fechada.

## 2. Decisão

Foi aprovada uma arquitectura baseada em Electron, Next.js, PostgreSQL e um serviço Windows independente.

A gestão do servidor será integrada na própria aplicação desktop Electron FINPLUS. Não será criada uma aplicação de administração separada.

A instalação será efectuada através de um único instalador Windows `.exe`, responsável por preparar automaticamente os componentes necessários.

## 3. Componentes da arquitectura

### 3.1. Electron — Aplicação Desktop

Electron será utilizado como aplicação desktop principal no computador central da empresa.

Responsabilidades:

- Disponibilizar a interface desktop do FINPLUS.
- Apresentar a janela principal, ícone e menus da aplicação.
- Permitir a configuração inicial da empresa.
- Disponibilizar a área de administração do servidor.
- Apresentar o estado dos serviços e da base de dados.
- Permitir operações administrativas autorizadas.
- Disponibilizar acesso à gestão de backups, actualizações, diagnósticos e configurações.

A aplicação Electron funcionará como interface de controlo e não será responsável por manter o backend em execução.

A implementação deverá respeitar as seguintes medidas de segurança:

- `contextIsolation: true`.
- `nodeIntegration: false`.
- Utilização de preload com uma API mínima e controlada.
- Restrição de navegação a endereços autorizados.
- Não permitir acesso directo do Electron à base de dados.

### 3.2. Next.js — Aplicação e API

Next.js será responsável pela interface da aplicação e pelas operações disponibilizadas através da API.

Responsabilidades:

- Servir a interface do FINPLUS.
- Disponibilizar as operações de backend.
- Processar os pedidos dos utilizadores.
- Aplicar as regras de negócio.
- Comunicar com a base de dados através do Prisma.

A aplicação deverá ser executada como serviço independente do Electron.

O Electron abrirá a aplicação local através de um endereço de loopback. Os computadores clientes poderão aceder à mesma aplicação através da rede local.

### 3.3. Serviço Windows FINPLUS

O backend Next.js será executado através de um serviço Windows independente.

Responsabilidades:

- Iniciar automaticamente com o Windows.
- Manter o backend disponível independentemente da janela Electron.
- Permitir reinício controlado em caso de falha.
- Disponibilizar mecanismos de diagnóstico.
- Registar eventos e erros relevantes.
- Permitir encerramento controlado e seguro.

A tecnologia responsável por executar o backend como serviço Windows será seleccionada e testada durante a implementação.

A escolha deverá considerar estabilidade, compatibilidade com os sistemas operativos suportados, manutenção, registo de eventos e licenciamento.

### 3.4. PostgreSQL — Base de Dados Local

Cada empresa terá uma instância local de PostgreSQL e uma base de dados exclusiva.

Responsabilidades:

- Armazenar os dados da empresa.
- Armazenar os dados dos utilizadores e respectivos acessos.
- Armazenar os registos administrativos e operacionais.
- Garantir persistência dos dados.
- Permitir backups e restauro.

O PostgreSQL será instalado e configurado automaticamente.

A sua escuta ficará limitada ao próprio computador (`localhost`/loopback), não sendo directamente acessível pelos computadores clientes da rede.

### 3.5. Prisma — Acesso aos Dados

O Prisma será utilizado como ORM para comunicação entre a aplicação Next.js e o PostgreSQL.

As migrations deverão ser controladas e executadas de forma segura, especialmente durante actualizações da aplicação.

## 4. Modelo de instalação

Será disponibilizado um único instalador Windows `.exe` para o computador principal.

O instalador deverá automatizar:

1. Verificação dos requisitos do sistema.
2. Verificação de espaço disponível em disco.
3. Instalação dos componentes necessários.
4. Instalação e configuração do PostgreSQL.
5. Criação da base de dados e do utilizador técnico da aplicação.
6. Instalação do backend Next.js.
7. Configuração do Serviço Windows FINPLUS.
8. Configuração das regras necessárias da firewall.
9. Instalação da aplicação Electron.
10. Criação de atalhos e entradas de instalação.
11. Preparação do assistente gráfico de primeira utilização.

A instalação deverá funcionar sem depender de uma ligação à Internet.

O instalador deverá ser preparado para arquitectura Windows x64.

A tecnologia prevista para empacotamento será Electron Builder com NSIS, sujeita a validação durante a implementação.

## 5. Separação entre aplicação e dados

Os ficheiros da aplicação e os dados persistentes deverão ficar em localizações distintas.

Localização prevista:

- Aplicação: `C:\Program Files\FINPLUS`
- Dados e configurações: `C:\ProgramData\FINPLUS`

A localização definitiva dos dados poderá ser configurável durante a instalação, caso necessário.

A pasta de instalação não deverá ser utilizada para armazenar dados empresariais persistentes.

Os seguintes elementos deverão permanecer preservados em caso de actualização ou reinstalação da aplicação:

- Base de dados.
- Documentos empresariais.
- Configurações.
- Backups.
- Registos necessários à auditoria e ao diagnóstico.

Credenciais técnicas e segredos deverão ser protegidos e não armazenados em texto simples em ficheiros acessíveis a utilizadores não autorizados.

## 6. Assistente gráfico de primeira utilização

Após a instalação, a aplicação Electron deverá abrir um assistente gráfico de configuração inicial.

O assistente deverá permitir:

1. Registar os dados da empresa.
2. Configurar os parâmetros iniciais.
3. Criar a primeira conta de administrador.
4. Preparar os dados iniciais necessários.
5. Verificar a ligação à base de dados.
6. Verificar o estado do backend.
7. Preparar o acesso através da rede local.

A configuração inicial deverá ser efectuada exclusivamente através de uma interface gráfica profissional.

Os dados da empresa e do primeiro administrador deverão ser guardados na base de dados.

PowerShell poderá ser utilizado internamente pelos processos automatizados do instalador, mas não será apresentado ao cliente como interface de configuração.

## 7. Acesso através da rede local (LAN)

Os computadores clientes poderão utilizar o FINPLUS através de um navegador.

Não será necessário instalar Electron, PostgreSQL, Node.js ou qualquer outro componente do FINPLUS nos computadores clientes.

O fluxo de comunicação será:

1. O computador cliente acede ao endereço de rede local do servidor.
2. O pedido é recebido pelo serviço FINPLUS.
3. A aplicação processa o pedido.
4. O backend comunica com o PostgreSQL local.
5. A resposta é devolvida ao computador cliente.

O PostgreSQL nunca será exposto directamente à rede local.

A firewall deverá permitir apenas as comunicações necessárias à aplicação, limitando o acesso à rede privada da empresa.

A utilização de HTTPS na LAN será especificada durante a implementação, incluindo a gestão e distribuição dos certificados necessários.

## 8. Funcionamento independente da janela Electron

O serviço Windows FINPLUS deverá permanecer em execução mesmo quando:

- A janela Electron for fechada.
- O administrador terminar a sessão no Windows.
- A aplicação desktop não estiver aberta.

O encerramento da aplicação Electron não poderá interromper o trabalho dos utilizadores ligados através da rede local.

Após um reinício do computador principal, o PostgreSQL e o Serviço FINPLUS deverão iniciar automaticamente.

A aplicação deverá disponibilizar mecanismos para consultar o estado dos serviços e executar operações administrativas autorizadas.

## 9. Gestão integrada do servidor

A gestão do servidor ficará integrada na aplicação Electron FINPLUS.

Deverá existir uma área própria para administração e manutenção, incluindo:

- Estado do serviço FINPLUS.
- Estado da base de dados.
- Diagnóstico da instalação.
- Informação sobre a rede local.
- Gestão de backups.
- Restauro de backups.
- Consulta de logs.
- Gestão de actualizações.
- Informação sobre a versão instalada.
- Operações de manutenção autorizadas.

As operações que possam interromper o serviço ou afectar dados deverão exigir autorização adequada e apresentar confirmação antes da execução.

## 10. Segurança

A arquitectura deverá respeitar os seguintes princípios:

- Base de dados limitada ao acesso local.
- Comunicação dos clientes exclusivamente através da aplicação.
- Autenticação e autorização dos utilizadores.
- Protecção das credenciais e segredos.
- Controlo de acesso às operações administrativas.
- Restrição de acesso à rede privada da empresa.
- Separação entre dados persistentes e ficheiros da aplicação.
- Registo de operações relevantes.
- Backups protegidos contra acesso não autorizado.

O serviço FINPLUS deverá executar com as permissões mínimas necessárias.

## 11. Backups e recuperação

O sistema deverá disponibilizar uma estratégia de backup e recuperação.

Deverão ser especificados:

- Backups automáticos.
- Frequência e retenção dos backups.
- Localização dos ficheiros.
- Protecção dos backups.
- Procedimentos de restauro.
- Verificação da integridade dos backups.
- Testes periódicos de recuperação.

Uma actualização ou reinstalação não deverá eliminar os dados existentes.

## 12. Actualizações

As actualizações deverão preservar a base de dados e os restantes dados persistentes.

O processo deverá considerar:

- Pacotes de instalação offline.
- Verificação da versão instalada.
- Backup antes de alterações estruturais.
- Execução controlada de migrations.
- Reinício controlado dos serviços.
- Verificação de funcionamento após a actualização.
- Mecanismos de recuperação em caso de falha.

A estratégia de actualização será detalhada antes da implementação do mecanismo de distribuição.

## 13. Sistemas operativos suportados

A primeira versão comercial deverá considerar:

- Windows 11 Pro.
- Windows 10 Pro 22H2, com compatibilidade condicionada e recomendação de actualizações de segurança através do programa ESU.
- Windows Server 2019.
- Windows Server 2022.
- Windows Server 2025.

Windows Server 2016 fica fora do âmbito inicial de suporte.

A compatibilidade efectiva deverá ser confirmada através de testes de instalação, execução, actualização e recuperação em cada sistema operativo suportado.

## 14. Requisitos operacionais ainda por especificar

Antes da distribuição comercial deverão ser definidos:

- Requisitos mínimos e recomendados de hardware.
- Capacidade mínima de armazenamento.
- Portas e endereços de rede.
- Gestão de certificados HTTPS.
- Tecnologia definitiva para execução do serviço Windows.
- Política de backups e retenção.
- Procedimentos de recuperação.
- Política de actualizações.
- Estratégia de licenciamento e activação offline.
- Procedimentos de diagnóstico e suporte técnico.

Estes pontos não alteram a arquitectura aprovada, mas deverão ser especificados e validados durante as fases seguintes.

## 15. Consequências da decisão

### Benefícios

- Experiência desktop profissional no computador principal.
- Gestão centralizada do servidor.
- Funcionamento independente da janela Electron.
- Base de dados exclusiva por empresa.
- Acesso simples através da rede local.
- Instalação automatizada através de um único instalador.
- Funcionamento sem dependência obrigatória da Internet.
- Separação clara entre aplicação, serviços e dados persistentes.

### Responsabilidades adicionais

- Desenvolvimento e manutenção do instalador.
- Gestão do serviço Windows.
- Testes de compatibilidade.
- Gestão de actualizações e migrations.
- Implementação de backups e recuperação.
- Protecção da comunicação na rede local.

## 16. Decisão final

Fica aprovada a arquitectura de instalação e execução do FINPLUS baseada em:

- Electron como aplicação desktop principal.
- Next.js como aplicação e API.
- Serviço Windows FINPLUS independente do Electron.
- PostgreSQL como base de dados local exclusiva de cada empresa.
- Prisma como ORM.
- Instalador Windows único `.exe`.
- Gestão do servidor integrada na aplicação Electron.
- Computadores clientes com acesso através do navegador na rede local.
- Funcionamento offline como requisito central.

Esta decisão complementa o ADR-001 e constitui a referência técnica para o desenvolvimento da instalação, execução e gestão do FINPLUS na primeira versão comercial.

Qualquer alteração futura a esta arquitectura deverá ser documentada e aprovada através de uma nova decisão técnica (ADR).