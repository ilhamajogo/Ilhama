# Controle de aventuras — laboratório

O mapa original já inicializou no TFS em CI. Este controlador determinístico ainda não está ligado ao TFS. Emite comandos de transferência e caminhada de um SQM, aguarda confirmação exata da posição pela engine e pausa a caminhada se a engine informar combate ativo. Não concede XP, loot ou executa combate. Eventos e relógio devem ser fornecidos somente por código confiável do servidor.

Estados: city, preparing, traveling, hunting, returning, disconnected, dead. Free: após 900 segundos desconectado, solicita retorno e desconexão; reconectar antes do prazo cancela a contagem. Premium: continua sem cliente conectado até morte ou encerramento voluntário. Um comando pendente deve concluir antes do retorno. Apenas uma aventura por controlador.

Falta implementar adaptador TFS com confirmação real, idempotência e cancelamento de comandos obsoletos (inclusive morte), recuperação de falhas, caminhos com obstáculos, persistência, sessões autenticadas, isolamento por instância, combate, stamina, party e expiração premium. Não expor este módulo diretamente ao navegador. Rotas e coordenadas são de laboratório. Testar com npm test.
