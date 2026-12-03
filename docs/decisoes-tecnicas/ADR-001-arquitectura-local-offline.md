# ADR-001 — Arquitectura de Instalação Local e Funcionamento Offline

**Projecto:** FINPLUS  
**Data:** 03 de Dezembro de 2026  
**Estado:** APROVADO  
**Tipo:** Decisão arquitectural

## 1. Contexto

A documentação técnica inicial do FINPLUS apresenta orientações diferentes relativamente ao modelo de implementação: algumas secções descrevem uma arquitectura híbrida Web/Cloud com capacidade local, enquanto o Diagrama Completo da Arquitectura V1.0 apresenta o Web/Cloud como base do MVP e o funcionamento offline como opcional.

Após esclarecimento e confirmação do requisito do produto, esta decisão estabelece a arquitectura a adoptar.

## 2. Decisão aprovada

O FINPLUS será instalado localmente em cada empresa, com uma base de dados PostgreSQL própria e independente.

A instalação será centralizada dentro da rede local da empresa:

- Um computador ou servidor ficará responsável por executar a aplicação FINPLUS.
- O mesmo ambiente alojará a base de dados PostgreSQL da empresa.
- Os restantes computadores autorizados acederão ao sistema através de um navegador, utilizando a rede local (LAN).
- Todos os utilizadores da mesma empresa trabalharão sobre a mesma base de dados.
- Os dados de empresas diferentes permanecerão separados.

## 3. Funcionamento offline

O funcionamento do FINPLUS não poderá depender de uma ligação permanente à Internet.

As operações locais previstas deverão continuar disponíveis quando a ligação externa estiver indisponível.

A aplicação deverá evitar dependências externas obrigatórias para o seu funcionamento, incluindo serviços de autenticação remotos, APIs externas, fontes remotas, CDNs ou outros serviços que impeçam a utilização offline.

## 4. Isolamento dos dados

Cada empresa terá a sua própria instalação e base de dados.

Não será utilizada uma base de dados central partilhada entre empresas como requisito para o funcionamento normal do produto.

A comunicação entre os computadores da mesma empresa ocorrerá através da rede local e será protegida por mecanismos adequados de autenticação, autorização e controlo de acesso.

## 5. Relação com a documentação anterior

Esta decisão actualiza, para efeitos da arquitectura aprovada do produto, a orientação do Diagrama Completo da Arquitectura V1.0 que estabelece Web/Cloud como MVP e funcionamento local/offline como opcional.

Os documentos originais serão preservados para manter o histórico documental.

Sempre que existir conflito entre essa orientação anterior e esta decisão, deverá prevalecer a presente decisão arquitectural.

## 6. Tecnologias e implicações

A stack técnica já iniciada mantém-se como base a avaliar e adaptar:

- Next.js e TypeScript para a aplicação.
- PostgreSQL para armazenamento local.
- Prisma ORM para acesso à base de dados.
- Better Auth para autenticação, sujeito à validação do funcionamento local.
- Zod e React Hook Form para validação e formulários.
- Tailwind CSS e shadcn/ui para interface.

A utilização destas tecnologias não significa que a arquitectura offline esteja automaticamente implementada. O processo de instalação, execução local, acesso pela LAN, autenticação, actualizações e recuperação de dados deverá ser especificado e testado.

## 7. Matérias ainda por especificar

Esta decisão não fecha antecipadamente os seguintes aspectos:

1. Requisitos mínimos do servidor local.
2. Sistema operativo e processo de instalação.
3. Configuração de rede, endereços e portas.
4. Segurança das comunicações dentro da LAN.
5. Política de backups locais e recuperação.
6. Gestão de utilizadores e permissões.
7. Actualizações da aplicação sem ligação permanente à Internet.
8. Estratégia de recuperação em caso de avaria do servidor.
9. Possibilidade futura de sincronização ou serviços Cloud, sem dependência obrigatória.
10. Estratégia de licenciamento e activação offline.

## 8. Consequências

A arquitectura passa a privilegiar a autonomia tecnológica e a privacidade dos dados de cada empresa.

A utilização do FINPLUS não dependerá de uma plataforma central na Internet. A indisponibilidade da Internet não deverá impedir as operações locais.

A implementação deverá ser planeada tendo em conta que a aplicação, a base de dados, a autenticação e os mecanismos de segurança precisam de funcionar neste ambiente.

**Decisão final:** FINPLUS será uma plataforma de gestão empresarial instalada localmente, com uma base de dados PostgreSQL independente por empresa e acesso multiutilizador através da rede local, com funcionamento offline como requisito central.