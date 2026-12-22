# Mapa global — localização de incompatibilidades
22/12/2026. Ferramenta locate_items.cpp compilada localmente com g++ e executada sobre os 94.354.267 bytes de global.otbm original (SHA256 97bb4585251b378b819cf628acfd8995b4120178cbf83329bcc1406a6b1e68b6).

18 IDs selecionados; 829.149 ocorrências localizadas, todas inline. Contagens por ID conferidas com o inventário anterior. O CSV de coordenadas permanece local e não foi publicado.

6 IDs ausentes no catálogo de destino: 107, 4567–4569, 4756–4757; 355 ocorrências. A comparação com o catálogo público 8.60 mostrou que os IDs que compartilham o client ID antigo (7477, 8151–8153, 8166–8167) têm grupo e flags diferentes. Não são substituições aprovadas.

12 IDs de água rasa: 4614–4625; 828.794 ocorrências. IDs antigos 4620–4625 têm candidatos respectivos 4614–4619 com os mesmos campos binários grupo/flags/client ID (331.933 ocorrências). Os antigos 4614–4619 (496.861 ocorrências) não possuem candidatos com todos esses campos idênticos. Nem mesmo candidatos binariamente iguais estão aprovados sem comparar XML, decaimento, walkability e aparência.

Uso:
g++ -O2 -std=c++17 engine/map-migration/locate_items.cpp -o /tmp/locate_items
/tmp/locate_items /path/global.otbm 107 4567 4568 4569 4756 4757 4614 4615 4616 4617 4618 4619 4620 4621 4622 4623 4624 4625 > /tmp/review-locations.csv

Não há conversão aplicada. A transferência integral do catálogo de referência ao ambiente local não funcionou por falta de rede; a comparação completa de todos os campos para 5.185 IDs segue pendente. O catálogo de destino foi inspecionado via GitHub, sem copiar o mapa ou recursos do usuário ao repositório. Não alterar a versão do cabeçalho para ignorar incompatibilidades.
