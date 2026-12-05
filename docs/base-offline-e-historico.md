# Base offline e medição do histórico

O menu Drive mostra a quantidade de revisões do Assistente, quantas estão compactadas e o tamanho dos arquivos atuais. Se o Drive fornecer a cota atribuída a todos os arquivos, mostra-a separadamente. O botão **Medir histórico no Drive** lê apenas metadados da conta conectada e não sincroniza, baixa conteúdo de estudo ou modifica arquivos. A medição também é atualizada após sincronização confirmada.

Cada navegador salva localmente uma única base de conciliação, vinculada ao identificador da revisão e à impressão digital da conta Google. O aplicativo não usa a base com outra conta. Se faltar uma revisão do Drive, o leitor só usa a base local quando houver uma única ponta remota ligada a ela, o vínculo à conta corresponder e a integridade do conteúdo for confirmada. Casos sem prova suficiente mantêm o histórico local intacto, sem publicar uma substituição. A falha ao gravar esse extra local não desabilita a gravação dos estudos.

Objetivos continuam preservados no mesmo histórico de estudo já existente. Para usar contas Google diferentes no mesmo computador, use perfis de navegador distintos. Os arquivos de estudo não são enviados para outra conta ao trocar a conexão.

O recurso prepara a retenção com limite, mas não estabelece um limite nem apaga revisões. Antes de ativar exclusão, medir a conta real e definir uma janela de recuperação; a arquivagem de prefixos, os aparelhos ainda sem a nova base e arquivos de referência precisam ser tratados explicitamente. Teste de dois navegadores com Drive simulado: sobreviver à retirada da base remota, combinar edições locais e remotas e não escrever após troca de conta.
