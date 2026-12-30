# Hosting runbook: the EC2 server

How the four sites run on an AWS EC2 server (D94), and how to set one up from
nothing. It replaces the Vercel hosting in `launch.md`, which stays as the record
of the first launch. The owner does these steps; tick each box as you go.

**Why the move (2026-11-23):** Vercel paused the project for going over the Hobby
plan's limits (`402 DEPLOYMENT_DISABLED` on every host). A server has no usage
limit that can switch the site off. EC2 is the host "for now" (owner, 2026-11-27);
the setup is plain Ubuntu, so another host later changes only §2–§3.

## 0. What runs where

```
 visitor ──https──▶ Caddy (ports 80/443, certificates)
                      │  passes Host through; sets X-Forwarded-For
                      ▼
                    next start on port 3000, closed to the internet  (systemd)
                      │  /srv/chestlyace/current → releases/<time>-<commit>
                      ├──▶ PostgreSQL 17 on the same server (localhost only)
                      ▼
          Cloudinary · Resend   (unchanged)
```

| Piece | Where |
|---|---|
| Server | AWS EC2 `t3.small` (2 vCPU, 2 GB), Ubuntu 24.04, an Elastic IP |
| App | Node 24, `next start`, run by systemd as the `deploy` user |
| HTTPS | Caddy, certificates from Let's Encrypt, renewed by itself |
| Deploys | GitHub Actions on every push to `main` (`.github/workflows/deploy.yml`) |
| Secrets | `/srv/chestlyace/shared/env`, readable by `deploy` only |
| DNS | Namecheap (Advanced DNS), A records to the Elastic IP |
| Database | PostgreSQL 17 on the same server, listening on localhost only; nightly dumps and daily disk snapshots (§3a–§3b) |

The files the server uses are in `deploy/`: `chestlyace.service`, `Caddyfile`,
`sudoers`, `deploy.sh`, `postgresql.conf` and the nightly backup
(`chestlyace-backup.service`, `chestlyace-backup.timer`).

**What it costs** (on-demand, us-east-1, before any credits; other regions differ a
little): the `t3.small` about $15 a month, the public IPv4 address about $3.60, the
30 GB disk about $2.40, the disk snapshots a few cents. Roughly $21 a month in all.

## 1. Before you start

- [ ] **Keep the Vercel project and its Prisma integration for now.** The
      production data is still in that Prisma database until §4a copies it, and it
      stays as a fallback for 14 days after the switch (§8).
- [ ] Pick the AWS **region** closest to most of your visitors. The database lives
      on the same server, so the region only decides how far pages travel.
- [ ] Set a spending alarm before anything else: AWS console → Billing and Cost
      Management → **Budgets** → Create budget → Monthly cost budget, $25, with an
      email alert. Anything unexpected then shows up at once.

## 2. Create the server

- [ ] AWS console, in the database's region → EC2 → **Launch instance**:
  - Name: `chestlyace`.
  - Image: **Ubuntu Server 24.04 LTS**, 64-bit (x86).
  - Instance type: **t3.small**.
  - Key pair: pick yours, or create one (ED25519) and keep the `.pem` file safe.
    You sign in with it as `ubuntu`.
  - Network settings → Edit → create a security group named `chestlyace-web` with
    three inbound rules: **SSH (22)**, **HTTP (80)** and **HTTPS (443)**, each from
    `0.0.0.0/0` (and `::/0` for 80 and 443). SSH has to be open to anywhere because
    GitHub Actions connects from addresses that change; only keys can sign in
    (Ubuntu turns passwords off). **Never open 3000**: the app listens on every
    address (`deploy/chestlyace.service` says why), so the firewalls are what keep
    it behind Caddy.
  - Storage: **30 GB gp3** (the database and its dumps live here too). Under
    Advanced, add a tag to the volume: key `Backup`, value `chestlyace`. The daily
    snapshots (§3b) find the disk by it.
  - Advanced details → Credit specification: **Standard**. A `t3` in the default
    "Unlimited" mode bills extra for long bursts of CPU; Standard slows down
    instead, which a build every few merges never reaches.
- [ ] Give it a fixed address: EC2 → Network & Security → **Elastic IPs** →
      Allocate, then Actions → Associate with the `chestlyace` instance. Without it
      the address changes whenever the instance stops. Write it down: it's `<IP>`
      below.

Check that you can sign in: `ssh -i <your key> ubuntu@<IP>`. The steps below write
plain `ssh ubuntu@<IP>`; add `-i <your key>` if your key isn't the default one.

## 3. Install the software (on the server, as `ubuntu`)

A second firewall on the server itself, so port 3000 stays closed even if the
security group is ever edited by mistake:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw --force enable
```

A 4 GB swap file, so `next build` has room next to the running app and Postgres on
a 2 GB box:

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Updates, Node 24 (with pnpm through corepack) and Caddy:

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y curl unattended-upgrades caddy
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable
node --version   # v24.x
```

The `deploy` user, which runs the app and receives deploys:

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo mkdir -p /srv/chestlyace/shared /srv/chestlyace/releases /srv/chestlyace/incoming
sudo chown -R deploy:deploy /srv/chestlyace
```

From **your machine**, in this repository, copy the server files up:

```bash
scp deploy/chestlyace.service deploy/sudoers deploy/Caddyfile ubuntu@<IP>:
```

Back on the server:

```bash
sudo install -m 644 chestlyace.service /etc/systemd/system/chestlyace.service
sudo visudo -cf sudoers && sudo install -m 440 sudoers /etc/sudoers.d/chestlyace
sudo systemctl daemon-reload
sudo systemctl enable chestlyace
```

The `Caddyfile` waits on the server until §7: Caddy can only get certificates once
DNS points at the server.

## 3a. PostgreSQL and the nightly dump (on the server)

The site's database moves from Prisma Postgres onto this server (D94). Use the
same major version as Prisma's, so its dump restores cleanly. Check it first, with
the production `DATABASE_URL` from §4 (on your machine, or on the server once
Postgres is installed): `psql "<prisma DATABASE_URL>" -c 'select version()'`. The
steps say **17**; if Prisma reports another version, use that number wherever 17
appears, in the steps and in `deploy/postgresql.conf`'s path.

```bash
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-17
```

Size it for this box (from your machine, `scp deploy/postgresql.conf deploy/chestlyace-backup.* ubuntu@<IP>:` first):

```bash
sudo install -m 644 postgresql.conf /etc/postgresql/17/main/conf.d/chestlyace.conf
sudo systemctl restart postgresql
```

The site's user and database. Make a password and keep it for §4:

```bash
openssl rand -hex 24
sudo -u postgres createuser --pwprompt chestlyace   # paste the password twice
sudo -u postgres createdb --owner chestlyace chestlyace
```

Postgres listens on `localhost` only, as it does out of the box: nothing outside
the server can reach it, and the security group has no rule for 5432.

The nightly dump (02:30 UTC, the last 7 kept in `/var/backups/chestlyace`):

```bash
sudo install -d -o postgres -g postgres -m 700 /var/backups/chestlyace
sudo install -m 644 chestlyace-backup.service chestlyace-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now chestlyace-backup.timer
```

## 3b. Daily disk snapshots (AWS console)

A dump on the same disk doesn't survive losing the server, so AWS also keeps a
copy of the whole disk.

- [ ] EC2 → Elastic Block Store → **Lifecycle Manager** → Create lifecycle policy
      → EBS snapshot policy. Target resources: volumes with the tag
      `Backup = chestlyace` (§2). Schedule: every 24 hours at 03:00 UTC (after the
      dump), retain 7. Let it create its default IAM role.
- [ ] The next day, check EC2 → Snapshots shows one.

## 4. The environment file

The same variables Vercel had (`launch.md` §2), in one file on the server.

- [ ] On your machine, pull production's values:
      `vercel env pull --environment=production prod.env`
- [ ] Open `prod.env` and:
  - delete every `VERCEL_…` line (they describe Vercel, not this server);
  - fill in any value that came back empty (Vercel never returns variables marked
    *sensitive*): take it from its service again (`launch.md` §2 says where);
  - in `ADMIN_PASSWORD_HASH`, write every `$` as `\$`. Vercel took the hash as
    it was, but in a file Next reads `$name` as another variable;
  - check `SITE_INDEXING=on` is there;
  - **keep the current `DATABASE_URL` aside** (it's the Prisma database, which
    §4a copies from), then set it to the server's own database, with the password
    from §3a: `DATABASE_URL=postgresql://chestlyace:<password>@127.0.0.1:5432/chestlyace`.
    Delete `DIRECT_URL` if it's there, and add `DATABASE_POOL_MAX=5` (one server,
    so the pool can be bigger than Vercel's 2).
- [ ] Copy it up and lock it down, then delete both copies:

```bash
scp prod.env ubuntu@<IP>:
ssh ubuntu@<IP> 'sudo install -o deploy -g deploy -m 600 prod.env /srv/chestlyace/shared/env && rm prod.env'
rm prod.env
```

`deploy.sh` copies this file into each release as `.env.production.local`. Next
reads it at build time (`SITE_INDEXING`, `NEXT_PUBLIC_*`) and when it starts, so
**a change to it needs a deploy** (§6), not just a restart.

## 4a. Copy the data from Prisma (on the server)

The site is down while Vercel is paused, so nothing is written to the Prisma
database and the copy is complete. Do this just before the first deploy (§6).

```bash
pg_dump --format=custom --no-owner --no-privileges --file=/tmp/prisma.dump "<prisma DATABASE_URL>"
pg_restore --no-owner --no-privileges --dbname="postgresql://chestlyace:<password>@127.0.0.1:5432/chestlyace" /tmp/prisma.dump
```

`pg_restore` may print warnings about extensions or roles that exist only on
Prisma's side. That's fine as long as the tables arrive. Check that they did, by
comparing a few counts on both sides:

```bash
for url in "<prisma DATABASE_URL>" "postgresql://chestlyace:<password>@127.0.0.1:5432/chestlyace"; do
  psql "$url" -Atc "select (select count(*) from projects), (select count(*) from blog_posts), (select count(*) from drizzle.__drizzle_migrations)"
done
```

The two lines must match. Then `rm /tmp/prisma.dump`. The migrations table comes
across with the data, so the first deploy's migration step (§6) has nothing to do.

## 4b. Cover images: the Stability key (D95, D96)

Only needed for the cover generator (`design.md` §13.73). Without it the site works
and the Generate button says generation isn't set up.

- [ ] Make an account on Stability AI's developer platform (`platform.stability.ai`).
      New accounts get 25 free credits. Buy credits under **Billing**: Stable Image
      Ultra costs 8 credits ($0.08) per image, charged only when it returns one.
      Credits are prepaid, so the balance is a hard cap on spending, on top of
      `COVER_DAILY_LIMIT` (20 images, at most $1.60 a day).
- [ ] Create an API key for this site in the account's **API keys** page. On the
      server, open the environment file (§4) with `sudoedit /srv/chestlyace/shared/env`,
      add the line below with the key, and save. (Typing it into the editor keeps the
      secret out of the shell history.)

```
STABILITY_API_KEY=<the key>
```

- [ ] Deploy (§6): GitHub → Actions → **Deploy** → Run workflow. A restart is not
      enough: each deploy copies the environment file into its release (§4).
- [ ] Check it: in the admin, open a post with no cover and press **Generate**.

## 4c. AI translation: Bedrock access (D97)

Only needed for the Translate button (`design.md` §13.75, `i18n.md` §14). Without it
the site works and the button says translation isn't set up. Nothing secret is stored
for it: the server signs in to AWS with a role attached to the instance.

- [ ] Check that the account may use the model: AWS decides this account by account, and a
      model listed as active can still be refused. In the console's CloudShell, in
      `eu-north-1`:
      `aws bedrock-runtime converse --model-id eu.anthropic.claude-sonnet-4-6 --messages '[{"role":"user","content":[{"text":"Say hi"}]}]' --inference-config maxTokens=20`.
      On 2026-12-29 this account could use Claude Sonnet 4.6 and Haiku 4.5; Opus 5.5 and
      Opus 4.8 were refused, and so was every Claude model on the `bedrock-mantle`
      endpoint (D102).
- [ ] IAM → **Roles** → create `chestlyace-server` for the **EC2** service, with one
      inline policy (JSON tab) and nothing else attached. Put your region and your
      12-digit account id in it:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AskClaudeOnBedrock",
      "Effect": "Allow",
      "Action": "bedrock:InvokeModelWithResponseStream",
      "Resource": [
        "arn:aws:bedrock:<region>:<account id>:inference-profile/eu.anthropic.claude-sonnet-4-6",
        "arn:aws:bedrock:eu-*::foundation-model/anthropic.claude-sonnet-4-6"
      ]
    }
  ]
}
```

      It allows one thing: streamed answers from Claude Sonnet 4.6, in AWS's EU regions. The
      `eu.` inference profile passes a request to any of them, so the policy names the
      profile and the model behind it. Another model needs its own lines here. Tested from
      the server on 2026-12-29.
- [ ] EC2 → the instance → **Actions → Security → Modify IAM role** → choose
      `chestlyace-server`. No restart is needed for the role itself.
- [ ] On the server, open the environment file (§4) with
      `sudoedit /srv/chestlyace/shared/env` and add:

```
BEDROCK_REGION=eu-north-1
# only if the model is not Claude Sonnet 4.6 (the role's policy must then name it too):
# BEDROCK_TRANSLATION_MODEL=<a Bedrock model or inference profile id>
```

- [ ] Deploy (§6): GitHub → Actions → **Deploy** → Run workflow. A restart is not
      enough: each deploy copies the environment file into its release (§4).
- [ ] Check it: in the admin, open a blog post, switch to **Français** and press
      **Translate from English** (the other editors have the same button).
- [ ] Optional: AWS Budgets → a monthly budget with an email alert, as a second guard
      after `TRANSLATION_DAILY_LIMIT`.

On your own machine the role does not exist: translation stays off unless you set
`BEDROCK_REGION` in `.env.local` and have AWS credentials of your own in the
environment (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`).

## 4d. Draft with AI: finding faces (D101)

Only needed for "Draft with AI" and "Centre on faces" (`design.md` §13.89). Without it the
drafting still works and pictures stay centred on their middle. No key is stored: it uses
the same role as §4c.

- [ ] **Do §4c first**, unless Translate from English already works on the live admin. The
      model, the role and `BEDROCK_REGION` are then done.
- [ ] IAM → **Roles** → `chestlyace-server` → its inline policy → **Edit** (JSON). Add this
      statement to the `Statement` list, after a comma, and leave the first one as it is:

```json
{
  "Sid": "FindFacesInPictures",
  "Effect": "Allow",
  "Action": "rekognition:DetectFaces",
  "Resource": "*"
}
```

      AWS does not let this action be narrowed to one resource. It allows finding faces in a
      picture that is sent to it, and nothing that recognises a person.
- [ ] Check the region. Rekognition is not in every region: AWS lists them under
      "Amazon Rekognition endpoints". If `BEDROCK_REGION` is not there, add this to the
      environment file (`sudoedit /srv/chestlyace/shared/env`):

```
REKOGNITION_REGION=eu-west-1
# optional:
# BEDROCK_DRAFT_MODEL=<a Bedrock model id, if not the one translation uses>
# COMMUNITY_DRAFT_DAILY_LIMIT=20
```

- [ ] If you changed the environment file, deploy (§6): a restart is not enough. The
      permission alone needs no deploy.
- [ ] **Recommended: opt out of AWS using the pictures.** `DetectFaces` itself keeps
      nothing, but AWS's FAQ for Rekognition says it may store and use pictures to improve
      the service unless the account opts out. AWS Organizations → **Policies** → **AI
      services opt-out policies** → "Opt out from all services", from the management
      account. An account that is not in an organization creates one first (free).
- [ ] Optional: AWS Budgets → a small monthly budget with an email alert (one from §4c
      covers this too).
- [ ] Check it: admin → Community → an event with pictures → **Centre on faces**. "Finding
      faces isn't set up." means that the statement is missing or that the region has no
      Rekognition; the app's log (`sudo journalctl -u chestlyace -n 50`) says which.

**What it costs**, estimated for Claude Opus 5.5 from prices read on 2026-12-26 (Sonnet 4.6, D102, costs less); the real numbers are in
`community_draft_runs` after the first drafts, and this table is then corrected. Prices of
the models on Bedrock are on AWS's own list.

| One event | 40 pictures | 60 pictures |
|---|---|---|
| Finding faces, $0.001 a picture | $0.04 | $0.06 |
| Pictures and text sent, about 35,000 or 50,000 tokens at $4.40 a million | $0.15 | $0.22 |
| Thinking and writing, about 12,000 tokens at $22 a million | $0.26 | $0.26 |
| **About** | **$0.45** | **$0.55** |

At the limit of 20 a day that is $11 at most.

## 5. GitHub: the deploy key and secrets

- [ ] On your machine, make a key only GitHub Actions will use:
      `ssh-keygen -t ed25519 -N "" -C "github-actions-deploy" -f chestlyace-deploy`
- [ ] Let it sign in as `deploy`:

```bash
scp chestlyace-deploy.pub ubuntu@<IP>:
ssh ubuntu@<IP> 'sudo install -d -o deploy -g deploy -m 700 /home/deploy/.ssh && sudo install -o deploy -g deploy -m 600 chestlyace-deploy.pub /home/deploy/.ssh/authorized_keys && rm chestlyace-deploy.pub'
```

- [ ] Get the server's host key, so Actions knows it's talking to your server:
      `ssh-keyscan -t ed25519 <IP>`. Check that its fingerprint
      (`ssh-keyscan -t ed25519 <IP> | ssh-keygen -lf -`) matches what the server
      shows for `sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`.
- [ ] GitHub → the repository → Settings → Environments → **production** (create it
      if it isn't there) → add these secrets:

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | `<IP>` |
| `DEPLOY_USER` | `deploy` |
| `DEPLOY_SSH_KEY` | the whole contents of `chestlyace-deploy` (the private key) |
| `DEPLOY_KNOWN_HOSTS` | the line `ssh-keyscan` printed |

- [ ] Delete `chestlyace-deploy` and `chestlyace-deploy.pub` from your machine.

## 6. Deploys

Every push to `main` deploys (a merged pull request is a push). The first time, or
to deploy again by hand: GitHub → Actions → **Deploy** → Run workflow.

What happens (`deploy/deploy.sh`):

1. Actions sends the commit and the deploy script to the server. The server needs
   no access to GitHub.
2. The server unpacks it into `releases/<time>-<commit>`, adds the environment
   file and runs `pnpm install`.
3. **It runs the database migrations** (`drizzle-kit migrate`). If one fails, the
   run stops here and nothing switches. The live release keeps serving on the
   migrated database meanwhile, so a migration must not break the code before it.
4. It runs `pnpm build`, which reads the database. The live release keeps serving
   meanwhile. A build takes a few minutes on a `t3.small`.
5. `current` is pointed at the new release and the app restarts (a few seconds).
6. The script checks that the home page answers. **If it doesn't, `current` goes
   back to the previous release** and the run fails, so you see it in Actions. A
   rollback doesn't undo migrations.
7. The three newest releases are kept for rollbacks.

**Rolling back by hand:** in Actions, open an earlier successful Deploy run and
choose "Re-run all jobs": it deploys that run's commit again. Or on the server:

```bash
ls /srv/chestlyace/releases
sudo -u deploy ln -sfn /srv/chestlyace/releases/<release> /srv/chestlyace/current
sudo systemctl restart chestlyace
```

**Migrations** run in every deploy (step 3), so there's nothing to run by hand.
To look at the database from your machine (Drizzle Studio, `psql`), open a tunnel,
`ssh -L 5433:127.0.0.1:5432 ubuntu@<IP>`, and connect to
`postgresql://chestlyace:<password>@127.0.0.1:5433/chestlyace`.

## 7. Check it, then move DNS

- [ ] Run the first deploy (§6) and wait for it to pass.
- [ ] Look at it before anyone else can. From your machine:
      `ssh -L 3000:127.0.0.1:3000 ubuntu@<IP>`, then open `http://localhost:3000`,
      `http://admin.localhost:3000`, `http://blog.localhost:3000` and
      `http://creatives.localhost:3000`. Links between the sites go to the real
      domains; that's expected.
- [ ] Turn on Caddy's configuration. Until DNS points here it keeps retrying the
      certificates, which is harmless:

```bash
sudo install -m 644 Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

- [ ] Namecheap → Domain List → `chestlyace.me` → Manage → **Advanced DNS**.
      Replace the Vercel records with A records to `<IP>` (table below). Leave
      every mail record alone: MX, the SPF and DKIM TXT records, Resend's `send`
      records, and the Google site verification.
- [ ] Watch Caddy get the certificates: `sudo journalctl -u caddy -f` (look for
      "certificate obtained" for each host). If it gave up while DNS was still
      changing, `sudo systemctl reload caddy`.

| Type | Host | Value | Replaces |
|---|---|---|---|
| A | `@` | `<IP>` | the Vercel A record |
| A | `www` | `<IP>` | the CNAME to `…vercel-dns-….com` |
| A | `admin` | `<IP>` | the CNAME to Vercel |
| A | `blog` | `<IP>` | the CNAME to Vercel |
| A | `creatives` | `<IP>` | the CNAME to Vercel |

### 7a. Adding community.chestlyace.me (D98)

Do this after step 14b.3 is merged and its deploy has passed. The site is then open to you
at its address, but hidden from search engines and from the other sites' menus until 14b.5.

- [ ] Namecheap → Advanced DNS → add an **A record**: host `community`, value `<IP>`. Touch
      nothing else.
- [ ] Wait until `dig +short community.chestlyace.me` answers with that address.
- [ ] On the server, install the new Caddy file, check it and reload:

```bash
sudo install -m 644 /srv/chestlyace/current/deploy/Caddyfile /etc/caddy/Caddyfile
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
```

- [ ] Open `https://community.chestlyace.me` on your phone. If the certificate is late:
      `sudo journalctl -u caddy -f`.

### 7b. Adding darkroom.chestlyace.me (D104)

Do this after the pull request of issue #248 is merged and its deploy has passed.

- [ ] Namecheap → Advanced DNS → add an **A record**: host `darkroom`, value `<IP>`. Touch
      nothing else.
- [ ] Wait until `dig +short darkroom.chestlyace.me` answers with that address.
- [ ] On the server, install the new Caddy file, check it and reload:

```bash
sudo install -m 644 /srv/chestlyace/current/deploy/Caddyfile /etc/caddy/Caddyfile
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
```

- [ ] Open `https://darkroom.chestlyace.me` on your phone, send yourself a message, and find
      it in the admin under Darkroom → Messages.

## 8. After the switch

- [ ] `https://chestlyace.me`, `https://admin.chestlyace.me`,
      `https://blog.chestlyace.me` and `https://creatives.chestlyace.me` load, with
      a valid padlock.
- [ ] `https://www.chestlyace.me/anything` lands on `https://chestlyace.me/anything`.
- [ ] `https://chestlyace.me/?site=admin` shows the **main** site (the override
      is off in production).
- [ ] Sign in to the admin; save a small change and see it on the site.
- [ ] Send yourself a message with the contact form.
- [ ] On the blog, sign in with GitHub and with Google. The callback addresses are
      the same domains, so the OAuth apps need no change.
- [ ] `/robots.txt` on each public host still says `Allow: /`.
- [ ] In the Vercel project, remove the domains (Settings → Domains).
- [ ] **After 14 days** of the site running on its own database, and once the
      nightly dumps (§3a) and snapshots (§3b) have been seen working, remove the
      production Prisma database: Vercel → Storage, or the Prisma console. Keep the
      second Prisma database while local development still uses it.
- [ ] If the old site's EC2 instance is still running, stop it now and terminate it
      once you're sure nothing on it is needed (`launch.md` §8), and release its
      Elastic IP if it had one: an unused one is still billed.

## 9. Day to day

| To… | Run (on the server) |
|---|---|
| See the app's logs | `sudo journalctl -u chestlyace -f` |
| See whether it's running | `systemctl status chestlyace` |
| Restart it | `sudo systemctl restart chestlyace` |
| See Caddy's logs | `sudo journalctl -u caddy -f` |
| Change a setting | edit `/srv/chestlyace/shared/env` (`sudo -u deploy nano …`), then deploy (§6) |
| Open the database | `sudo -u postgres psql chestlyace` |
| Get every event picture ready (once, for events saved before issue #176 was merged) | `cd /srv/chestlyace/current && sudo -H -u deploy pnpm images:warm` |
| See the nightly dumps | `sudo ls -lh /var/backups/chestlyace` |
| Dump right now | `sudo systemctl start chestlyace-backup` |

- Security updates install themselves (`unattended-upgrades`). Every month or so:
  `sudo apt update && sudo apt full-upgrade -y && sudo reboot`. The app and Caddy
  start again by themselves.
- The server has no previews: check a change locally with `pnpm build && pnpm start`
  before merging.

**Restoring the database from a dump** (it replaces what's there):

```bash
sudo systemctl stop chestlyace
sudo -u postgres pg_restore --clean --if-exists --no-owner --role=chestlyace --dbname=chestlyace /var/backups/chestlyace/chestlyace-<date>.dump
sudo systemctl start chestlyace
```

Try it once on a scratch copy so you know it works:
`sudo -u postgres createdb restore_test`, restore into `restore_test` the same way,
look around, then `sudo -u postgres dropdb restore_test`.

**If the server itself is lost:** EC2 → Snapshots → the latest → Create volume (same
availability zone as a new instance), attach it, and the database and its dumps
are on it.

## 10. What changed from Vercel

- **No preview deployments.** `?site=` and the French override still work in
  development and on any remaining Vercel preview, never in production
  (`overridesAllowed()` in `lib/sites.ts`).
- **No automatic check on pull requests.** Vercel's build was the only one (D17).
  The quality bar (`instructions.md` §6) is run locally, as it already was.
- **No analytics.** `@vercel/analytics` was removed (D79 is superseded); a
  replacement is a separate decision.
- **The production database lives on the server** (PostgreSQL 17), not Prisma
  Postgres (D31 for production is superseded). Backups are yours: nightly dumps
  plus daily disk snapshots. Local development keeps the second Prisma database.
- **The data cache** is keyed on the deployed commit (`GIT_COMMIT_SHA`, written by
  `deploy.sh`) and lives in each release's `.next/cache`, so a deploy starts with
  a fresh cache. One server, so `revalidateTag` from the admin reaches everything.
