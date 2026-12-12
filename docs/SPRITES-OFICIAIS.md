# Sprites oficiais — Ilhama

Auditoria de 12/12/2026. A base montada v3 foi aprovada pelo responsável no jogo. As 96 imagens originais (32 cavalo, 32 masculino, 32 feminino) permanecem inalteradas; o encaixe aprovado inclui as máscaras de oclusão do renderizador. O manifesto da montaria registra a versão e os hashes. Cabelo, pele e equipamentos montados ainda não fazem parte desta aprovação.

## Conjuntos ativos

- `characters-v3/hq`: corpos masculino/feminino, cinco estilos de cabelo e âncoras do conjunto principal.
- `characters-v3/collection`: quatro poses de coleta por corpo, usadas pelo renderizador em personagem sem equipamentos incompatíveis. Os dois arquivos originais são mantidos por enquanto, com registro restrito às poses usadas; outras células ainda existem nos próprios bitmaps.
- `gear-hq`: peças oficiais, texturas de encaixe, camadas e ícones. Não eliminar os arquivos-base exigidos pelos compositores.
- `characters-v020`, `clothing-v5`, `packs`: dependências reais de carregamento, NPCs, animações e compatibilidade; não são descartáveis sem migração e testes.
- `mounts/hq-v2`: 96 quadros oficiais de montaria e refinamento v3.

## Limpeza

Removidas as pranchas independentes de caminhada, despertar e combate experimentais, a antiga cópia JSON do atlas HQ e as páginas públicas de revisão/laboratório que não compõem o jogo. O capuz conserva as texturas e os 24 quadros ativos, sem os registros de prévias. Os testes de prévias foram substituídos por verificações dos conjuntos ativos. A limpeza abrange a árvore atual, não o histórico Git.

## Regra de desenvolvimento

Novas artes devem ser desenvolvidas fora da pasta publicada até aprovação. Após aprovação, registrar fonte, poses e versão, mantendo apenas dependências de produção. Nunca substituir um conjunto aprovado sem validar masculino, feminino, direções, movimento, NPCs e equipamentos aplicáveis.

## Diagonais a pé aprovadas

32 sprites corporais aprovadas e transferidas sem alteração de pixels para `characters-v3/diagonal`. Carregamento automático. Cabelos existentes são reaproveitados com encaixe aproximado; roupas e ferramentas mantêm o compositor anterior até a aprovação de camadas diagonais. Montaria permanece visual local, acessível por Montar cavalo/Desmontar; sem importação de atlas manual.

## Cabelo e pele nas novas poses

As 32 diagonais a pé e os 64 quadros corporais montados passam a utilizar a arte original de cabelo em camadas independentes registradas na cabeça de cada quadro. Cinco estilos, três cores da criação e seis tons de pele; o cavalo e os corpos originais permanecem inalterados. O encaixe diagonal reutiliza a vista cardinal mais próxima, não novos desenhos de cabelo em perspectiva. Equipamentos diagonais/montados continuam pendentes.

## Capuz nas poses adicionais

A camada do capuz oficial é registrada na âncora de cabeça nas 32 diagonais a pé e 64 poses montadas, sem alterar as imagens originais. Quando a camada está pronta, oculta o cabelo. A pé, peças ainda não adaptadas conservam o compositor anterior. Montado, somente o capuz está implementado nesta etapa; camisa, calça, botas, bolsa e acessórios ainda precisam de adaptação. Encaixe visual em jogo pendente.

## Camisa nas poses adicionais

A camisa oficial reutiliza o atlas já ajustado, registrado à faixa de ombros e tronco em cada quadro e recortado pela transparência do corpo. A camada é independente do capuz e cabelo. As 32 diagonais a pé e 64 poses montadas têm suporte de composição; o encaixe é aproximado e depende de validação visual. Calça, botas e bolsa ainda pendentes; quando presentes, a pé é mantido o compositor anterior.

## Calça nas poses adicionais

A calça oficial passa a ser composta independentemente nas 32 diagonais a pé e 64 poses montadas. A textura do atlas ativo é amostrada por faixa de cintura e por segmentos de perna visível, com recorte pela transparência do corpo; o encaixe é calculado e ainda depende de aprovação visual. Botas e bolsa permanecem sem alteração.

## Botas nas poses adicionais

As botas originais masculina e feminina passam a ter composição nas 32 diagonais a pé e 64 poses montadas. O ajuste mede os componentes visíveis dos pés, com alturas individuais de cano, recortando pela transparência do corpo. Encaixe aproximado, sujeito a conferência visual. A bolsa permanece sem alteração.

## Bolsa nas poses adicionais

A bolsa usa os atlas oficiais de alças e volume, registrados nas medidas do tronco das 32 diagonais a pé e 64 poses montadas. Nas laterais desenha atrás do corpo; nas costas desenha sobre o tronco; de frente conserva o recorte das alças. As cinco peças do conjunto de tecido podem ser combinadas no compositor adicional, sem alterações aos bitmaps originais. O encaixe visual e a oclusão na montaria requerem conferência em jogo; ferramentas e outros equipamentos ainda não têm camadas adicionais.

## Revisão de encaixe da camisa — v2

Após os 13 prints do jogo, a projeção retangular única foi substituída por torso e mangas independentes, usando as medidas dos 96 quadros e a textura original de 36×36 por vista. A geometria foi revisada sobre os corpos locais. Oito quadros frontais montados permanecem com o compositor anterior devido à falha de alpha encontrada na fonte; a correção desses corpos é separada. Os 88 quadros restantes têm a nova composição; não houve desenho independente à mão de novas texturas nem teste visual renderizado em sessão de jogo. Calça, botas, bolsa e capuz não foram alterados.
