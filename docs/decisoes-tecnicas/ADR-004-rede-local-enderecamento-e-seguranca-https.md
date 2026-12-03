# ADR-004 — Rede Local, Endereçamento e Segurança HTTPS

- **Estado:** Aprovado — requisitos arquitecturais; tecnologias sujeitas a validação
- **Data:** 04/12/2026
- **Projecto:** FINPLUS
- **Decisões relacionadas:** ADR-001, ADR-002 e ADR-003

## 1. Contexto

O FINPLUS será instalado num computador central com Windows, onde funcionarão a aplicação desktop Electron, o backend Next.js, o serviço Windows FINPLUS e a base de dados PostgreSQL.

Os restantes computadores da empresa acederão ao FINPLUS através da rede local, sem instalação dos componentes internos da aplicação.

É necessário estabelecer os requisitos de endereçamento, comunicação, compatibilidade entre sistemas operativos e segurança das ligações.

## 2. Decisão

O FINPLUS utilizará uma arquitectura de acesso através da rede local (LAN), com comunicação protegida por HTTPS.

O computador central será responsável por disponibilizar o serviço aos computadores clientes autorizados.

O acesso será exclusivamente destinado a computadores na primeira versão comercial.

## 3. Sistemas operativos e dispositivos

### 3.1. Computador central

O computador central deverá utilizar um dos sistemas Windows definidos no ADR-002.

Será responsável por executar:

- Aplicação desktop Electron.
- Backend Next.js.
- Serviço Windows FINPLUS, gerido pelo WinSW.
- PostgreSQL local.
- Componente responsável pela terminação HTTPS.
- Mecanismos de configuração e diagnóstico da rede.

### 3.2. Computadores clientes

Serão suportados como objectivo de compatibilidade:

- Windows.
- Linux.
- macOS.

Os computadores clientes utilizarão um navegador actualizado para aceder ao FINPLUS.

Não será necessária a instalação de Electron, Node.js, PostgreSQL ou do backend FINPLUS nos computadores clientes.

Telemóveis e tablets ficam fora do âmbito da primeira versão.

A compatibilidade efectiva deverá ser validada com testes nos sistemas operativos e navegadores seleccionados.

## 4. Endereço local exclusivo

Cada instalação do FINPLUS deverá possuir um endereço de acesso local próprio.

O endereço será gerado automaticamente durante a configuração inicial.

O identificador deverá:

- Combinar letras e números.
- Ser gerado aleatoriamente através de um gerador criptograficamente seguro.
- Ter comprimento suficiente para dificultar a descoberta por tentativa.
- Ser exclusivo para cada instalação.
- Permanecer fixo após a configuração inicial.
- Ser apresentado ao administrador no assistente gráfico.
- Poder ser regenerado apenas através de uma operação administrativa autorizada.

O endereço não deverá depender de um nome previsível comum a todas as instalações.

A utilização de um endereço difícil de adivinhar constitui apenas uma camada complementar. Não substitui autenticação, autorização, firewall ou outras medidas de segurança.

## 5. Resolução do endereço na rede

O FINPLUS deverá permitir que os computadores clientes encontrem o computador central através do endereço local configurado.

A solução deverá funcionar sem dependência obrigatória da Internet.

O mecanismo definitivo de resolução do nome ainda deverá ser seleccionado após testes de compatibilidade com Windows, Linux, macOS e diferentes configurações de rede.

A utilização de mDNS e do domínio `.local` deverá ser avaliada, considerando as diferenças de suporte entre sistemas operativos e equipamentos de rede.

Deverá existir um mecanismo alternativo de acesso caso a resolução do nome não esteja disponível.

O endereço IP do computador central deverá ser mantido estável durante a utilização normal, através de uma configuração adequada de rede ou reserva DHCP, sempre que possível.

## 6. Configuração automática da rede

O instalador e o assistente gráfico do FINPLUS deverão configurar automaticamente os componentes necessários sempre que tecnicamente possível e mediante as permissões adequadas.

A configuração deverá considerar:

1. Identificação das interfaces de rede disponíveis.
2. Preparação do endereço local exclusivo.
3. Configuração do mecanismo de resolução do nome.
4. Verificação da disponibilidade das portas necessárias.
5. Configuração das regras necessárias na Firewall do Windows.
6. Preparação do componente HTTPS.
7. Verificação da conectividade.
8. Apresentação do endereço final ao administrador.

A configuração de equipamentos externos, como routers, switches ou servidores DNS da empresa, poderá exigir acesso administrativo próprio e não deverá ser presumida como automaticamente disponível.

Quando uma configuração depender de intervenção externa, o FINPLUS deverá identificar a necessidade e apresentar instruções claras.

## 7. Comunicação e portas

A arquitectura deverá respeitar os seguintes princípios:

- HTTPS será o protocolo de acesso dos computadores clientes.
- A porta 443 será a porta HTTPS prevista para acesso normal.
- O backend Next.js deverá aceitar apenas ligações locais provenientes do componente responsável pela terminação HTTPS.
- O PostgreSQL deverá permanecer limitado ao endereço de loopback.
- A porta 5432 nunca deverá ser exposta aos computadores clientes.
- A porta interna do backend não deverá ser directamente disponibilizada na LAN.

A selecção definitiva das portas internas e dos componentes de comunicação deverá ser validada durante a implementação.

## 8. Segurança HTTPS e certificados

Todas as comunicações entre os computadores clientes e o FINPLUS deverão utilizar HTTPS.

Como o FINPLUS deverá funcionar sem Internet, a solução não poderá depender exclusivamente de certificados emitidos por autoridades certificadoras públicas que exijam validação externa.

Deverá ser implementada uma estratégia de certificados locais.

A arquitectura deverá considerar:

- Uma autoridade certificadora local controlada pela instalação FINPLUS.
- Protecção da chave privada da autoridade certificadora.
- Certificados de servidor associados ao endereço local utilizado.
- Distribuição segura do certificado raiz aos computadores clientes.
- Procedimentos de instalação e renovação dos certificados.
- Protecção contra utilização indevida dos certificados.
- Gestão da validade e revogação, quando aplicável.

A instalação do certificado raiz deverá ser documentada para Windows, Linux e macOS.

A instalação poderá exigir autorização do administrador do respectivo computador cliente.

O instalador do computador central não deverá presumir que consegue alterar as definições de confiança de computadores externos.

## 9. Componente de terminação HTTPS

Deverá existir um componente responsável por receber as ligações HTTPS e encaminhá-las para o backend Next.js.

O Caddy será avaliado como candidato para esta função, incluindo a utilização de uma autoridade certificadora local.

A sua adopção definitiva dependerá de testes de:

- Funcionamento completamente offline.
- Gestão dos certificados.
- Compatibilidade com os sistemas Windows suportados.
- Integração com o serviço FINPLUS.
- Segurança das chaves privadas.
- Arranque e recuperação automáticos.
- Actualizações e manutenção.
- Licenciamento.

A utilização do Caddy ainda não constitui uma decisão tecnológica definitiva.

## 10. Firewall e controlo de acesso à rede

O instalador deverá criar as regras necessárias na Firewall do Windows.

As regras deverão:

- Limitar o acesso às portas efectivamente necessárias.
- Privilegiar os perfis de rede privada.
- Evitar exposição desnecessária em redes públicas.
- Não permitir acesso directo à base de dados.
- Restringir os serviços internos ao próprio computador.
- Permitir a comunicação dos computadores clientes autorizados através do HTTPS.

A segurança da rede deverá ser complementada por autenticação individual, autorização por permissões e protecção das sessões.

O endereço aleatório não será considerado um mecanismo de autenticação.

## 11. Configuração e diagnóstico

O assistente gráfico e a área de administração do Electron deverão disponibilizar:

- Endereço local atribuído à instalação.
- Estado da resolução do nome.
- Endereço IP do computador central.
- Estado do serviço HTTPS.
- Estado e validade dos certificados.
- Estado das regras de firewall.
- Estado de conectividade da rede local.
- Instruções para ligar novos computadores clientes.
- Diagnóstico de problemas de acesso.

A regeneração do identificador do endereço deverá exigir autorização administrativa e deverá actualizar os elementos de rede e certificados associados.

A operação deverá apresentar um aviso sobre a necessidade de actualizar os favoritos e atalhos dos computadores clientes.

## 12. Funcionamento sem Internet

O acesso ao FINPLUS através da rede local deverá continuar a funcionar sem ligação à Internet.

A resolução do endereço, a autenticação, os certificados, o backend e a base de dados deverão funcionar localmente.

Nenhum serviço externo deverá ser obrigatório para estabelecer uma sessão normal de utilização.

## 13. Testes técnicos obrigatórios

Antes da distribuição comercial deverão ser realizados testes que incluam:

1. Instalação limpa numa máquina Windows.
2. Geração automática do endereço exclusivo.
3. Persistência do endereço após reiniciar o computador.
4. Acesso através do nome local.
5. Acesso alternativo quando a resolução do nome falhar.
6. Ligação HTTPS sem avisos de certificado nos clientes correctamente configurados.
7. Instalação e confiança do certificado em Windows.
8. Instalação e confiança do certificado em Linux.
9. Instalação e confiança do certificado em macOS.
10. Acesso simultâneo de vários computadores.
11. Funcionamento sem Internet.
12. Verificação de que PostgreSQL não está acessível pela LAN.
13. Verificação das regras da firewall.
14. Regeneração administrativa do endereço.
15. Renovação e recuperação dos certificados.
16. Reinício do computador central e recuperação automática dos serviços.
17. Diagnóstico de falhas de rede e de certificados.

## 14. Consequências da decisão

### Benefícios esperados

- Acesso centralizado através da rede local.
- Compatibilidade prevista com Windows, Linux e macOS nos clientes.
- Utilização de HTTPS mesmo sem Internet.
- Endereço exclusivo por instalação.
- Configuração simplificada para o administrador.
- Redução da exposição dos serviços internos.
- Separação entre comunicação dos clientes e acesso à base de dados.

### Responsabilidades adicionais

- Desenvolver mecanismos de geração e gestão de endereços.
- Implementar a estratégia de certificados locais.
- Testar a resolução de nomes nos sistemas operativos suportados.
- Desenvolver configuração automática e diagnóstico.
- Validar a segurança da firewall.
- Documentar a instalação de certificados nos computadores clientes.

## 15. Matérias ainda por validar

Permanecem sujeitas a validação técnica:

1. Mecanismo definitivo de resolução do nome local.
2. Utilização ou não de mDNS.
3. Estratégia de reserva ou atribuição do endereço IP.
4. Adopção definitiva do Caddy.
5. Gestão e distribuição da autoridade certificadora local.
6. Compatibilidade dos navegadores e sistemas operativos clientes.
7. Procedimentos de renovação e recuperação dos certificados.

Estas matérias não alteram os requisitos arquitecturais aprovados.

## 16. Decisão final

Ficam aprovados os seguintes requisitos para a rede local do FINPLUS:

- Acesso exclusivo através de computadores na primeira versão.
- Computador central com Windows.
- Computadores clientes com Windows, Linux ou macOS.
- Acesso através de navegador.
- Endereço local exclusivo, aleatório e gerado automaticamente.
- Endereço persistente após a instalação.
- Comunicação HTTPS.
- PostgreSQL limitado a loopback.
- Configuração automática da rede sempre que tecnicamente possível.
- Certificados locais para funcionamento sem Internet.
- Autenticação e autorização independentes do endereço de acesso.

A selecção definitiva dos componentes de resolução de nomes, HTTPS e gestão de certificados deverá ser documentada e validada antes da implementação comercial.

Esta decisão complementa os ADR-001, ADR-002 e ADR-003.

Qualquer alteração aos requisitos aqui aprovados deverá ser documentada através de uma nova decisão técnica.