// A post with every kind of block, and a faithful French translation of it. Used by
// the tests only (docs/i18n.md §14.12).

export const ENGLISH_POST = `## Two accounts

Read the [docs](https://example.com/docs) first, then run \`claude\`.

![The settings screen](https://example.com/settings.webp#wide "Where the account is chosen")

\`\`\`callout type=tip title="Good to know"
Each account has **its own** directory.
\`\`\`

\`\`\`steps
## Two accounts, zero problems
icon: user-group
Set up a second config directory for client work.
---
## The wrong account, again
icon: triangle-alert
Opened a client project and got my personal account.
\`\`\`

\`\`\`compare
title: Manual switching vs routing by directory
highlight: 3
| Aspect | Aliases | Directory routing |
| Commands to remember | Two or more | Just \`claude\` |
| Mental overhead | Constant | None |
\`\`\`

\`\`\`filetree
~/
├── .claude-acme/  # The Acme account
└── Projects/
    └── AcmeCorp/  # Everything in here uses Acme
\`\`\`

\`\`\`typewriter lang=bash title=".zshrc"
claude() {                      // @ Same name as the binary, so this function wins
    case "$PWD/" in             // @ Match on the current directory
\`\`\`

\`\`\`codegroup
--- bash wrapper
#!/bin/bash
REAL_CLAUDE="$1"
--- json settings.json
{ "wrapper": "..." }
\`\`\`

\`\`\`diff lang=bash title="wrapper.sh"
- claude() {
+ #!/bin/bash
    case "$PWD/" in
\`\`\`

\`\`\`terminal title="zsh"
# Go to the client's project
$ cd ~/Projects/AcmeCorp/some-project
$ echo $CLAUDE_CONFIG_DIR
/Users/alex/.claude-acme
\`\`\`

\`\`\`flow
[org|icon:cloud|style:teal|desc:The whole company|pos:240,0] Organization
[folder|icon:folder|style:blue|pos:240,130] Folders

org --> folder : contains
\`\`\`

\`\`\`quiz
Q: Which variable picks the account?
) A command-line flag
*) CLAUDE_CONFIG_DIR
) The last account you logged into
E: It points the tool at a config directory with its own login.
\`\`\`

\`\`\`session id=4f9c1a from=3 to=18 title="Refactoring the proxy"
\`\`\`

\`\`\`ts title="proxy.ts"
// Picks the account
export const account = process.env.CLAUDE_CONFIG_DIR;
\`\`\`

\`\`\`calculator
title: What would it cost?
parts: EC2
bundle: Lightsail
address: 0.005
disk: 0.08
transfer: 0.09
free-transfer: 100
bundle-disk: 0.1
bundle-transfer: 0.09
example: Always on | 2 GB | 730 | 50 | 0 | 30 | none
note: Prices checked in December.
| Memory | Type | Per hour | 1 year | 3 years | Bundle per month | Disk GB | Transfer GB |
| 2 GB | t3.small | 0.0208 | 0.012 | 0.008 | 12 | 60 | 3072 |
\`\`\`

\`\`\`race
title: Same photos, same network
gallery: 20
rest: 300, 150, 130, 90
note: Weighed in December.
| Photo | Address | Pixels | Stored KB | Cut KB | Newest KB | Cut and newest KB |
| A painted wall | https://res.cloudinary.com/demo/image/upload/a.jpg | 2048x1365 | 436 | 164 | 201 | 109 |
\`\`\`

That is all.
`;

export const FRENCH_POST = `## Deux comptes

Lisez d’abord la [documentation](https://example.com/docs), puis lancez \`claude\`.

![L’écran des réglages](https://example.com/settings.webp#wide "Là où le compte est choisi")

\`\`\`callout type=tip title="Bon à savoir"
Chaque compte a **son propre** dossier.
\`\`\`

\`\`\`steps
## Deux comptes, zéro problème
icon: user-group
Créez un second dossier de configuration pour le travail client.
---
## Le mauvais compte, encore
icon: triangle-alert
J’ai ouvert un projet client et obtenu mon compte personnel.
\`\`\`

\`\`\`compare
title: Bascule manuelle ou routage par dossier
highlight: 3
| Aspect | Alias | Routage par dossier |
| Commandes à retenir | Deux ou plus | Seulement \`claude\` |
| Charge mentale | Constante | Aucune |
\`\`\`

\`\`\`filetree
~/
├── .claude-acme/  # Le compte Acme
└── Projects/
    └── AcmeCorp/  # Tout ce qui est ici utilise Acme
\`\`\`

\`\`\`typewriter lang=bash title=".zshrc"
claude() {                      // @ Le même nom que le binaire : cette fonction l’emporte
    case "$PWD/" in             // @ On compare avec le dossier courant
\`\`\`

\`\`\`codegroup
--- bash wrapper
#!/bin/bash
REAL_CLAUDE="$1"
--- json settings.json
{ "wrapper": "..." }
\`\`\`

\`\`\`diff lang=bash title="wrapper.sh"
- claude() {
+ #!/bin/bash
    case "$PWD/" in
\`\`\`

\`\`\`terminal title="zsh"
# Aller dans le projet du client
$ cd ~/Projects/AcmeCorp/some-project
$ echo $CLAUDE_CONFIG_DIR
/Users/alex/.claude-acme
\`\`\`

\`\`\`flow
[org|icon:cloud|style:teal|desc:Toute l’entreprise|pos:240,0] Organisation
[folder|icon:folder|style:blue|pos:240,130] Dossiers

org --> folder : contient
\`\`\`

\`\`\`quiz
Q: Quelle variable choisit le compte ?
) Une option de ligne de commande
*) CLAUDE_CONFIG_DIR
) Le dernier compte auquel vous vous êtes connecté
E: Elle indique à l’outil un dossier de configuration qui a sa propre connexion.
\`\`\`

\`\`\`session id=4f9c1a from=3 to=18 title="Refonte du proxy"
\`\`\`

\`\`\`ts title="proxy.ts"
// Picks the account
export const account = process.env.CLAUDE_CONFIG_DIR;
\`\`\`

\`\`\`calculator
title: Combien cela coûterait-il ?
parts: EC2
bundle: Lightsail
address: 0.005
disk: 0.08
transfer: 0.09
free-transfer: 100
bundle-disk: 0.1
bundle-transfer: 0.09
example: Toujours allumé | 2 Go | 730 | 50 | 0 | 30 | none
note: Prix vérifiés en décembre.
| Mémoire | Type | Par heure | 1 an | 3 ans | Forfait par mois | Disque (Go) | Transfert (Go) |
| 2 Go | t3.small | 0.0208 | 0.012 | 0.008 | 12 | 60 | 3072 |
\`\`\`

\`\`\`race
title: Mêmes photos, même réseau
gallery: 20
rest: 300, 150, 130, 90
note: Pesées en décembre.
| Photo | Adresse | Pixels | Gardée (Ko) | Coupée (Ko) | Récente (Ko) | Les deux (Ko) |
| Un mur peint | https://res.cloudinary.com/demo/image/upload/a.jpg | 2048x1365 | 436 | 164 | 201 | 109 |
\`\`\`

C’est tout.
`;
