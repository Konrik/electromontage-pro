# Подключение друга через локальный Codex

Игра открывается на [GitHub Pages](https://konrik.github.io/electromontage-pro/). Доступ к репозиторию нужен для разработки. Для совместной игры смотри раздел Radmin в [README](README.md).

## Владелец

1. Узнай точный GitHub-логин друга. Открой [управление участниками](https://github.com/Konrik/electromontage-pro/settings/access) → Add people. Проверь профиль и отправь приглашение.
2. Друг принимает приглашение со своей учётной записи. Публичный проект можно клонировать сразу. Для отправки веток в общий репозиторий нужен доступ на запись.

## Друг на своём ПК

Установи [Git](https://git-scm.com/downloads), [Node.js 22](https://nodejs.org/), [GitHub CLI](https://cli.github.com/) и открой локальный Codex. Под своим профилем один раз выполни в PowerShell в папке разработки:

```powershell
gh auth login --hostname github.com --git-protocol https --web
gh auth status
gh auth setup-git
gh repo clone Konrik/electromontage-pro
Set-Location electromontage-pro
git config --local pull.ff only
git config --local push.default simple
git config --local user.name (gh api user --jq .login)
git config --local user.email (gh api user --jq '(.id|tostring) + "+" + .login + "@users.noreply.github.com"')
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd run pages
```

Войти нужно лично через браузер. Не отправляй коды и токены в чат. При проблеме с кавычками в Windows PowerShell укажи для `git config --local user.email` свой адрес noreply из [настроек почты GitHub](https://github.com/settings/emails).

В Codex открой именно клонированную папку `electromontage-pro`. Запусти `Start.cmd` или открой `Workshop.html` для локального теста. После правок исходников повторно выполни сборку и обнови вкладку. Серверные правки требуют перезапуска локального сервера.

### Первое сообщение в локальный Codex

> Прочитай AGENTS.md. Проверь origin, текущую ветку и git status. Работай в отдельной ветке dev/мой-логин/название-задачи от актуальной origin/main. Не меняй чужие правки и сохранения. Собери игру, выполни тесты, проверь браузер. Покажи изменения перед отправкой на GitHub. Задача — …

## Каждый новый участок работы

Договоритесь, кто какую задачу делает. Подставь свой логин и короткое название задачи латиницей. Команда ниже получает свежую main, проверяет чистоту дерева и создаёт новую ветку без отслеживания main.

```powershell
npm.cmd run branch -- mylogin/panel-labels
git status -sb
```

Когда задача готова, проверь изменения, добавь только нужные файлы и создай pull request. В примере изменён один файл.

```powershell
npm.cmd run build
npm.cmd test
npm.cmd run pages
git diff --check
git add -- src/models.ts
git diff --cached
git commit -m "Уточнить маркировку аппаратов"
git push -u origin HEAD
gh pr create --base main --web
```

Посмотрите изменения друг друга в [Pull requests](https://github.com/Konrik/electromontage-pro/pulls). Если main ушла вперёд, на своей ветке выполни `git fetch origin`, затем `git merge origin/main`. При конфликте согласуйте изменения, отредактируйте конфликтующие места и завершите слияние. Повтори сборку, тесты и обычный `git push`.

После зелёной проверки **Build and test** и согласования используйте **Squash and merge**. Каждое слияние в main запускает [Workshop](https://github.com/Konrik/electromontage-pro/actions/workflows/workshop.yml). После успешного задания GitHub Pages обнови вкладку сайта. Для следующей задачи выбери новое имя ветки. Никогда не используй force push в общей работе.
