# Monday Lead-to-Deal Automation

Automatically creates a Deal when a Lead's status changes to "Relevent after meeting".

## Deploy to Render

1. **Create a new Cron Job on Render:**
   - Go to [render.com](https://render.com) and sign in
   - Click **New** → **Cron Job**
   - Connect your GitHub repo (or use "Public Git repository")

2. **Configure the Cron Job:**
   - **Name:** `monday-lead-to-deal`
   - **Region:** Pick closest to you
   - **Branch:** `main`
   - **Root Directory:** `care-collaboration/_scripts/monday-automation-render`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Command:** `node index.js`
   - **Schedule:** `*/5 * * * *` (every 5 minutes)

3. **Add Environment Variable:**
   - Click **Environment** tab
   - Add: `MONDAY_API_TOKEN` = your Monday.com API token

4. **Create Cron Job** and you're done!

## Get your Monday API Token

1. Go to Monday.com
2. Click your avatar (bottom left)
3. Select **Developers**
4. Click **My Access Tokens**
5. Copy or create a token

## What it does

- Checks for Leads with "Relevent after meeting" status
- Creates a Deal with the same name
- Links the Lead to the Deal (bidirectional)
- Mirror columns on Deals auto-populate: Agencies, Brokers, Lead date

