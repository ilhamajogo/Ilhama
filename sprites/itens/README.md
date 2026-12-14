# Sprites originais de itens

Armazene aqui as folhas de sprites originais dos itens do Ilhama, preservando nomes, transparência e resolução.

- `Ilhama_Vara_Pesca_8_Direcoes.png`: folha RGBA de 2048 × 2048 com oito direções. A compilação gera os recursos públicos e o ícone de inventário.

Os arquivos preparados para o jogo são gerados no build; não é necessário duplicar as folhas na raiz.

## Ferramentas de pedra aprovadas
Enviar exatamente `Ilhama_Ferramentas_Pedra_Aprovadas.zip` nesta pasta. O build valida o blob a32815df9a1325206678510b9a04f6fc9a4fd548, extrai as 16 direções e publica os dois ícones. A calibração do encaixe nas mãos dos personagens deverá ser validada separadamente; não alterar os corpos aprovados.

Pacote oficial completo: `Ilhama_Itens_Aprovados.zip` (blob 45ad116cd7d934a6c04814447d3a8fc58ec8e405). Somente machado e picareta são ativados nesta versão; os demais itens permanecem reservados. Os encaixes são camadas independentes das matrizes HumanoM e HumanoF.
