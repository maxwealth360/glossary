# MAXWEALTH360 Glossary

An interactive money-words glossary that turns readers into tracked enquiries.

| File | What it does |
|---|---|
| `public/index.html` | The website: search, A to Z, flashcards, quiz, calculators, enquiry form |
| `public/terms.json` | All words |
| `public/config.js` | Your WhatsApp number, email and lead-sheet link |
| `public/privacy.html` | Privacy notice |
| `.github/workflows/add-word.yml` | The "Add a word" form |
| `crm/Code.gs` | Lead tracker code for Google Sheets |
| `wrangler.jsonc` | Cloudflare settings |

## Setup (once)

### A. GitHub
1. Create a **private** repository named `maxwealth360-glossary`.
2. Unzip the download. Choose **Add file > Upload files** and drag in everything inside the folder, including `.github`. Commit.
3. Check that `.github/workflows/add-word.yml` is listed. If it is missing, choose **Add file > Create new file**, type that full path as the name, and paste in the file's contents.

### B. Cloudflare (free hosting)
1. Create a Cloudflare account and open **Workers & Pages > Create application**.
2. Connect GitHub and select only this repository.
3. Keep the project name `maxwealth360-glossary`, leave the build command empty, keep the deploy command `npx wrangler deploy`, and deploy.
4. Open the `workers.dev` address it gives you.

### C. Lead tracker
1. Create a Google Sheet named `MAXWEALTH360 Leads`. Keep it private.
2. Open **Extensions > Apps Script**, replace the code with `crm/Code.gs`, and put your website address in `SITE_URL`. Save.
3. Select `setup`, click **Run**, and approve the permissions. Two tabs appear: Leads and Dashboard.
4. Choose **Deploy > New deployment > Web app**. Execute as **Me**. Who has access: **Anyone**. Copy the link ending in `/exec`.
5. In GitHub, edit `public/config.js`, paste the link into `leadEndpoint`, and commit.
6. Send a test enquiry from the site, check that it appears in the sheet, then delete it.

If you change `Code.gs` later, use **Deploy > Manage deployments > Edit > New version**, which keeps the same link.

## Add a word
1. **Actions > Add a word > Run workflow**.
2. Fill in the form and run it. Leave the date blank to use the next free day.

To correct a word, run the form again with the same name. To delete one, remove its `{ ... }` block from `public/terms.json`.

## Lead score (maximum 100)
| Signal | Points |
|---|---|
| Timing: this month / within 3 months / just learning | 40 / 25 / 5 |
| Cover: none / unsure / well covered | 25 / 20 / 5 |
| Words viewed | 5 each, up to 20 |
| Used a calculator or finished a quiz | 15 |

Hot is 70 or more, Warm is 40 to 69, Cold is below 40.

## Track where leads come from
Add `?src=` to the links you share, for example `https://your-site/?src=instagram` or `https://your-site/?src=whatsapp#inflation`.
