# Hermes · Oráculo de Tokens

Painel para gerar os tokens de licença do plugin **Hermes** (WordPress).
É uma página estática: funciona no GitHub Pages, de graça, e **tudo acontece no seu navegador**.
Nada é enviado para servidor nenhum.

## Como funciona

- O painel assina cada token com uma **chave privada Ed25519**, que fica só com você (num arquivo no seu computador).
- O plugin guarda apenas a **chave pública** e confere a assinatura. Um token verdadeiro libera o site na hora. Um token falso, vencido ou de outro domínio é recusado com uma mensagem clara.
- Cada token é preso a **um domínio** (o `www.` é ignorado). Copiar o token para outro site não funciona.
- Tipos: **mensal** (30 dias por mês escolhido, de 1 a 24), **anual** (365 dias) ou **vitalício**.
- Sem token, o plugin funciona em **teste por 24 horas ou 10 posts**, o que vier primeiro. Depois disso, abre a janela pedindo o token.

## Publicar no GitHub Pages

1. No repositório, abra **Settings > Pages**.
2. Em *Build and deployment*, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)` e salve.
3. Em alguns minutos o painel fica em `https://copy9.github.io/hermes/`.

## Como usar

1. Abra https://copy9.github.io/hermes/
2. **Só na primeira vez em cada computador:** escolha o arquivo `hermes-chave-privada.json`. O painel guarda ele neste navegador.
3. Digite o site do cliente, escolha o plano (Mensal, Anual ou Vitalício) e clique em **Gerar código**.
4. Clique em **Copiar código** e envie ao cliente. Ele cola o código no plugin e o site é liberado na hora.

Guarde o arquivo `hermes-chave-privada.json` com cuidado e faça backup. Nunca envie esse arquivo ao GitHub.
Criar chaves novas e selar outro zip ficam em **Avançado** e normalmente não são necessários.

## Segurança: o que esperar

- Ninguém consegue criar um token válido sem a sua chave privada.
- O plugin é código PHP. Quem souber programar pode editar o plugin e remover a trava. Isso vale para qualquer plugin PHP. A trava impede o repasse casual do plugin e o uso de tokens em outros sites.
- Requer um navegador atual com suporte a Ed25519 (Chrome, Edge, Firefox ou Safari recentes).
