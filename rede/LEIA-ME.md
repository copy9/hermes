# Rede Hermes: servidor grátis (fazer uma vez)

O servidor é uma planilha do Google com um script. É grátis e fica na sua conta.

1. Abra https://sheets.new e dê o nome **Rede Hermes** à planilha.
2. Menu **Extensões › Apps Script**. Apague o que estiver lá e cole o conteúdo de [servidor-rede.gs](servidor-rede.gs). Salve.
3. No Apps Script, clique na engrenagem (**Configurações do projeto**) › **Propriedades do script** › **Adicionar propriedade**:
   nome `SENHA_ADMIN`, valor: uma senha só sua. Salve.
4. Clique em **Implantar › Nova implantação** › tipo **App da Web**.
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
   Clique em Implantar, autorize com a sua conta do Google e copie o endereço que termina em `/exec`.
5. Mande esse endereço para o Claude (ou cole em `rede/config.json`, no campo `servidor`). A partir daí os sites com o Hermes 1.9 se cadastram sozinhos.
6. No painel, abra **Rede Hermes › Configurar servidor da rede**, cole o endereço e a senha, e clique em Salvar.

## Como funciona

- Cada site com o Hermes informa ao servidor o próprio domínio, a versão do plugin e se a opção
  "Receber e publicar matérias da rede Hermes neste site" está marcada.
- Você escreve a matéria no painel e escolhe 1, 10, 100 ou todos os sites. O painel assina a matéria
  com o seu arquivo de chave (o mesmo dos códigos de licença) e guarda no servidor.
- A cada 30 minutos os sites buscam as matérias. Só publicam se a assinatura for sua, se a matéria
  for para aquele site e se a opção estiver marcada. Desmarcou, parou.
- Quem descobrir o endereço do servidor não consegue publicar nada: sem a sua chave a assinatura não confere.
