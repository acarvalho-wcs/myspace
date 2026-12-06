# MySpace — Personal Intelligence

Protótipo v0.1. GitHub Pages estático, sem serviços pagos obrigatórios. Catálogos públicos de oportunidades identificadas em fontes externas, com ressalvas de validação. Categorias sem registros permanecem vazias; a edição privada exige autenticação.

## Publicação
Settings > Pages > Build and deployment > Deploy from a branch > main > /(root) > Save. URL prevista: https://acarvalho-wcs.github.io/myspace/

## Ativar área privada
1. Crie um projeto próprio no Firebase no plano Spark, sem vincular faturamento.
2. Registre um aplicativo Web e copie a configuração pública do SDK em `firebase-config.js`.
3. Habilite Authentication > Email/Password e crie sua conta manualmente. Copie o UID para `ownerUid`.
4. Crie Firestore em modo produção. Publique as regras de `firestore.rules`, substituindo o marcador pelo mesmo UID. Não use modo teste.
5. Em Authentication > Settings > Authorized domains, adicione `acarvalho-wcs.github.io`.
6. Confirme que o login do proprietário funciona e que outra conta não consegue ler ou gravar dados.

Não publique senhas, chaves de serviço ou dados privados no GitHub. O código do site é público; a segurança depende das regras do Firestore. Nenhuma coleta automatizada está ativada.
