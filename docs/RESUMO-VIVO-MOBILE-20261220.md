# Candidata: Resumo Vivo no celular

Correção de interface e da classificação dos trechos. Não substitui nem migra dados do Assistente em produção.

- A tela Assuntos mantém botões, textos e links dentro da largura da tela. Os cinco atalhos inferiores continuam disponíveis e ocupam menos altura.
- Em PDF e resumo, o documento acompanha a rolagem vertical da página. O movimento horizontal de um PDF ampliado fica dentro do leitor. O seletor horizontal de páginas não aparece no celular; use o número da página, Anterior e Próxima. O seletor continua no computador.
- Antes de grifar, escolha o assunto. O leitor não atribui o primeiro assunto automaticamente. Para corrigir um trecho existente, use Editar anotação → Assunto do trecho. Ao mudar um trecho de assunto, sua origem, página, texto, cor e marcação continuam iguais.
- Minha apostila lista as matérias do objetivo. Quando o filtro não tem trechos, informa isso e desativa a exportação vazia. Todas as matérias exporta o conjunto de trechos salvos, não o programa todo.

Base: index.html do GitHub, blob c49d0f40c25ce2e53abe100fdae34f24907a900e. Mudanças em index.html, versão do cache em sw.js e testes de navegador. Nenhum print enviado pelo usuário, PDF pessoal ou cópia de estudos integra este pacote.

Para testar em uma cópia, sirva a pasta localmente (por exemplo, `python3 -m http.server 8080`) e abra `http://localhost:8080`. Use dados fictícios e não use a origem da versão pessoal para este teste.
