# Editor HQ — revisão técnica
- 252 sprites marítimos em quatro orientações: recortados novamente das sete folhas originais. Atlas WebP lossless.
- 12 objetos e construções + 16 modelos de cercas e cordas: recuperados das folhas originais.
- Madeira da passarela: textura 576×432 (192×144 por SQM); piso de pedra: textura 128×96 com contorno existente e microtextura.
- Caixa e barril legados: alias visual de arte HQ, sem mudança de ID ou tamanho.
- Menus: biblioteca por categoria, busca, vista cardinal, opções de transformação e manutenção recolhíveis.
- A auditoria no editor percorre todas as opções visíveis e exporta um JSON com prévia, fonte e alerta de resolução.
- Limites: os pisos naturais continuam no renderizador de 64 px/SQM já aprovado. Samambaia, arbusto, flores, concha, estrela-do-mar, arbusto de frutas, estaca avulsa, NPCs e barcos não foram redesenhados nesta revisão. As árvores, rochas e pedras HQ previamente aprovadas são preservadas. A auditoria do navegador e o teste visual completo de ambos os mapas ainda precisam ser executados em sessão autenticada.
- Nenhuma alteração de esquema, dados publicados, colisões, inventário ou equipamentos.
