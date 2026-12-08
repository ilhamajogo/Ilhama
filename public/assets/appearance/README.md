# Personalização de aparência

A criação do personagem deverá ter modelo masculino/feminino, tom de pele, cor de cabelo e penteado. O menu Aparência deverá permitir edições posteriores sem alterar nível, XP, bolsa ou equipamento.

A oficina local tem recoloração preliminar dos sprites existentes. A arte original aprovada permanece intacta. O catálogo lista penteados futuros, mas somente o original pode ser validado até que os novos atlas direcionais sejam desenhados e testados.

## Contrato de integração futuro
- Persistir exclusivamente IDs permitidos de aparência, associados ao personagem autenticado no servidor; default compatível com personagens antigos.
- Na criação, validar a aparência inicial. Na edição, aceitar somente os campos cosméticos permitidos e combinar com o estado existente.
- A validação desta pasta é um protótipo reutilizável, ainda não conectado aos sockets ou ao banco.
- Quando integrar, criar uma migração incremental para players, mantendo RLS e acesso exclusivamente de servidor. Atualizar o save RPC, join, snapshot e broadcast para refletir os novos IDs.
- O cliente deve renderizar pele/cabelo antes das roupas e equipamentos, respeitando a oclusão por capuzes/elmos. Todos os clientes recebem a mesma aparência; não enviar chaves privadas nem IDs de sessão.
- Sem cobrança, penalidade ou diferença de atributos por aparência.
