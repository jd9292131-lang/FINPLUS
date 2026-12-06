# ADR-005 — Acesso, Segurança e Controlo de Permissões

**Projecto:** FINPLUS  
**Estado:** APROVADO  
**Versão:** 1.0  
**Âmbito:** Módulo 01 — Acesso e Segurança  
**Data:** 2026-12-06  
**Branch de registo:** `feature/auth-onboarding`

## 1. Contexto

O Módulo 01 estabelece a base de identidade, autenticação, autorização e segurança do FINPLUS. A especificação funcional original prevê registo de utilizadores, autenticação, recuperação de palavra-passe, gestão de sessões, perfis e permissões por módulo, registo de actividades e protecção da informação.

Esta decisão deve ser interpretada em conjunto com os ADR-001 e ADR-002: o FINPLUS é uma aplicação desktop de operação local/offline, com uma base de dados PostgreSQL local por empresa. Não se adopta, por esta decisão, um modelo SaaS multi-tenant ou uma base de dados central partilhada.

## 2. Decisões aprovadas

### 2.1. Separação entre administração técnica e administração empresarial

O Administrador Técnico é distinto dos utilizadores da empresa.

- **Administrador Técnico:** responsável pela manutenção da instalação FINPLUS e dos serviços técnicos. Não recebe acesso automático aos dados empresariais.
- **OWNER:** responsável máximo pela empresa dentro do FINPLUS, com controlo integral da respectiva configuração, utilizadores e permissões.
- **ADMIN:** administra a utilização interna da empresa, respeitando os limites definidos pelo OWNER. Não pode remover, desactivar ou substituir o OWNER.
- **MANAGER:** gere as operações para as quais recebeu autorização.
- **EMPLOYEE:** executa apenas as operações expressamente autorizadas.

O Administrador Técnico não é um perfil empresarial nem deve ser criado como colaborador normal.

### 2.2. Modo simples por defeito

O FINPLUS deve ser plenamente utilizável por um empresário que trabalhe sozinho.

No modo simples:

- A empresa pode funcionar apenas com o OWNER.
- Não é obrigatória a criação de colaboradores, departamentos, perfis funcionais ou utilizadores fictícios.
- O OWNER dispõe das permissões necessárias à utilização integral dos módulos empresariais disponíveis.

A criação de utilizadores adicionais e a gestão avançada de permissões são opcionais.

### 2.3. Modo avançado opcional

Quando a empresa precisar de distribuir responsabilidades, poderá activar a gestão avançada para:

- Criar e gerir utilizadores adicionais.
- Atribuir papéis técnicos e permissões por módulo.
- Utilizar modelos de perfis funcionais predefinidos.
- Personalizar as permissões atribuídas a cada utilizador.

Os perfis funcionais predefinidos são modelos opcionais, não papéis obrigatórios: **Financeiro, Comercial, Operacional, Consultor e Visualizador**.

### 2.4. Papéis técnicos

Os papéis técnicos empresariais são:

- `OWNER`
- `ADMIN`
- `MANAGER`
- `EMPLOYEE`

O Administrador Técnico é uma função de manutenção da instalação, separada dos papéis empresariais.

### 2.5. Operações de autorização

A matriz de permissões poderá controlar, por módulo, as seguintes operações:

| Código | Operação | Significado |
|---|---|---|
| `view` | Consultar | Visualizar dados e informação |
| `create` | Criar | Registar novos elementos |
| `update` | Alterar | Modificar elementos existentes |
| `delete` | Eliminar | Eliminar elementos, quando permitido |
| `approve` | Aprovar | Validar ou aprovar operações |
| `export` | Exportar | Exportar dados e relatórios |
| `manage` | Administrar | Gerir configurações e acessos do âmbito autorizado |

As permissões devem ser verificadas no backend. A ocultação de menus, páginas ou botões na interface não constitui controlo de acesso suficiente.

## 3. Âmbito funcional do Módulo 01

O módulo deve assegurar as seguintes capacidades:

1. **Registo inicial:** configuração da empresa e criação do primeiro utilizador OWNER.
2. **Autenticação:** início e encerramento de sessão e validação segura das credenciais.
3. **Recuperação de acesso:** processo seguro de recuperação ou redefinição da palavra-passe, compatível com o contexto de operação local/offline.
4. **Gestão de utilizadores:** criação, activação, desactivação e suspensão de utilizadores.
5. **Convites:** possibilidade de adicionar colaboradores sem obrigar a criar utilizadores ou departamentos desnecessários.
6. **Gestão de sessões:** controlo de validade, consulta e encerramento de sessões, incluindo invalidação de sessões após desactivação do utilizador.
7. **Perfis e permissões:** atribuição de acesso por módulo e por operação, de acordo com o modo simples ou avançado.
8. **Auditoria:** registo de actividades relevantes e eventos de segurança.
9. **Protecção da informação:** mecanismos contra acesso não autorizado e protecção das credenciais e dos dados empresariais.

## 4. Regras obrigatórias de segurança

1. Os dados de cada empresa permanecem na respectiva base de dados local, de acordo com a arquitectura aprovada.
2. As palavras-passe nunca podem ser armazenadas em texto simples; devem ser protegidas por mecanismo de hashing apropriado.
3. As sessões devem possuir validade e mecanismos de invalidação.
4. A desactivação ou suspensão de um utilizador deve impedir a utilização de sessões anteriores.
5. ADMIN e MANAGER não podem remover, desactivar ou substituir o OWNER.
6. As operações relevantes devem gerar registos de auditoria.
7. Os registos de auditoria devem identificar, sempre que aplicável, o utilizador, a operação, a data/hora, o resultado e o contexto necessário à rastreabilidade.
8. As cópias de segurança devem preservar os registos necessários à auditoria e à recuperação.
9. A autorização deve ser aplicada no backend, em todas as operações protegidas.
10. A arquitectura deve permitir a introdução de autenticação multifactor (MFA/2FA), sem tornar a sua activação obrigatória nesta primeira versão.

## 5. Critérios funcionais de aceitação

O Módulo 01 só poderá ser considerado concluído após demonstração e teste de que:

- O OWNER consegue configurar e utilizar o FINPLUS sem criar outros utilizadores.
- A gestão avançada pode ser activada quando a empresa dela necessitar.
- É possível adicionar colaboradores e limitar os seus acessos.
- Cada utilizador só consegue executar operações para as quais possui autorização.
- Um utilizador desactivado ou suspenso perde o acesso, incluindo através de sessões anteriores.
- As actividades relevantes e os eventos de segurança ficam registados.
- O processo de recuperação de acesso não permite contornar os mecanismos de segurança.
- Os testes funcionais e de segurança previstos são aprovados.
- A documentação técnica e o manual de utilização são actualizados.

Uma interface visual, isoladamente, não constitui prova de conclusão do módulo.

## 6. Trabalho técnico ainda necessário

A aprovação desta especificação fecha as decisões funcionais e arquitecturais aqui descritas. Não significa que todas as funcionalidades estejam já implementadas.

A implementação e validação técnica deverão incluir:

- Matriz detalhada de permissões para os módulos e operações efectivamente disponíveis.
- Interface de configuração inicial e gestão de acessos integrada na aplicação Electron.
- Fluxo de recuperação de palavra-passe adequado ao funcionamento offline.
- Convites e activação de colaboradores.
- Interface de consulta e gestão de sessões.
- Consulta dos registos de auditoria.
- Testes de autorização no backend, segurança de sessões, recuperação de acesso e auditoria.

Os detalhes técnicos que dependam de testes ou de decisões de implementação não devem ser inventados nesta especificação; deverão ser documentados antes da respectiva implementação.

## 7. Relação com a documentação existente

Esta decisão complementa a especificação funcional original, que define o Módulo 01 como Acesso e Segurança e prevê registo, autenticação, recuperação de palavra-passe, sessões, perfis/permissões por módulo, registo de actividades e segurança da informação.

A referência original a **Administrador Geral** é interpretada como administração técnica da plataforma/instalação, sem acesso automático aos dados empresariais. A administração da empresa é exercida pelo OWNER e, dentro dos limites autorizados, pelo ADMIN.

Em caso de conflito com descrições antigas de arquitectura Web/Cloud, prevalecem os ADR-001 e ADR-002 quanto à operação local/offline do FINPLUS.

## 8. Resultado

**Módulo 01 — Acesso e Segurança: especificação funcional V1.0 aprovada.**

A implementação passa a estar subordinada às decisões e critérios definidos neste documento. Qualquer alteração às decisões aqui aprovadas deverá ser registada e validada através de revisão desta decisão técnica ou de novo ADR.