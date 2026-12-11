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

## Primeiro uso (uma vez só)

1. **I · Forjar as chaves**: clique em *Forjar par de chaves*. O arquivo `hermes-chave-privada.json` é baixado.
   - Guarde esse arquivo em lugar seguro e faça backup (pen drive, cofre de senhas).
   - **Nunca** coloque esse arquivo no GitHub. O `.gitignore` já bloqueia esse nome, mas não envie mesmo assim.
   - Se ele se perder, os plugins já entregues não aceitam tokens de uma chave nova.
2. **IV · Selar o plugin**: escolha o `hermes.zip` original (versão 1.7 ou mais nova) e baixe o `hermes.zip` selado. Esse é o arquivo que você entrega aos clientes.

## Gerar um token para um cliente

1. Abra o painel e, no passo **II**, carregue o arquivo `hermes-chave-privada.json`.
2. No passo **III**, informe o domínio do cliente (o mesmo que aparece na janela "Ative o Hermes" do plugin), o tipo e os meses.
3. Clique em *Emitir token*, copie e envie ao cliente. Ele cola o token no plugin e o site é liberado na hora.

O histórico de tokens fica salvo só no navegador em que você os emitiu. Use *Exportar CSV* para guardar uma cópia.

## Segurança: o que esperar

- Ninguém consegue criar um token válido sem a sua chave privada.
- O plugin é código PHP. Quem souber programar pode editar o plugin e remover a trava. Isso vale para qualquer plugin PHP. A trava impede o repasse casual do plugin e o uso de tokens em outros sites.
- Requer um navegador atual com suporte a Ed25519 (Chrome, Edge, Firefox ou Safari recentes).
