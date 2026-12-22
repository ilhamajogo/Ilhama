# Auditoria dos arquivos do RAR — 22/12/2026

A leitura direta dos cabeçalhos binários do pacote global+8.0.rar, sem executar o EXE, revelou:

- data/items/items.otb: major=2, minor=7, build=2.
- data/items/items - Copia.otb: mesmos números de versão.
- data/world/global.otbm: formato=1, catálogo major=2/minor=7, dimensões declaradas 33568 × 33111.
- src/itemloader.h: minor 7 representa 8.00; 19/20 representam 8.60.
- src/items.cpp: exige major 3 (ou versão genérica), minor >=19 para versão normal.
- src/iomap.cpp: rejeita mapas com catálogo major abaixo de 3 e minor abaixo de 8.

Conclusão: o RAR mistura código 8.60 com dados 8.00. Mesmo compilando o executável, os dados existentes devem falhar no carregamento. Não alterar números de versão no binário para contornar a validação: os IDs e atributos podem ser incompatíveis.

inspect_assets.py realiza uma verificação conservadora de cabeçalhos sem executar ou copiar o conteúdo dos arquivos. Um resultado positivo não valida toda a estrutura. Para a primeira inicialização, preparar catálogo compatível com a engine e mapa original de laboratório, sem reaproveitar o mapa global e sem publicar assets de licença incerta. O teste de MariaDB da referência pública foi aprovado; não é uma validação do dump deste RAR.

A referência pública usada no CI é nekiro/TFS-1.5-Downgrades, commit fc9157b919405ecde6f30e471255be4e2746884e; não é a mesma revisão do RAR.
