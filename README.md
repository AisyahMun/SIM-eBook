# SIM eBook workshop completion

The participant site keeps the existing workshop content and sequential modules. Participants use the IDs P1 through P25, each with a different passcode. The facilitator signs in as `ADMIN` to preview the workshop or view the 25-person roster. A completion records a participant's **Mark Module Complete** action.

## 1. Set up a Supabase project

1. Create or use a dedicated project at https://supabase.com/dashboard.
2. In **SQL Editor**, run the entire `setup/workshop.sql` file. It creates the roster, access rules, completion function, and Realtime publication.
3. In project authentication settings, keep email/password enabled and turn off **Allow new users to sign up**. The provisioning script creates the accounts with pre-confirmed internal addresses. Participants do not need to enter an email address.
4. Copy the **Project URL** and **Publishable key** into `public/workshop-config.js`. Leave the secret key out of that file.
5. Use a **secret key** only in the provisioning environment below.

## 2. Generate the participant and facilitator passcodes

Use Node.js 22 or later. Open a terminal in the extracted `setup` directory and install the dependency.

```sh
npm install --no-save @supabase/supabase-js@2
```

Set `WORKSHOP_SUPABASE_URL`, `WORKSHOP_SUPABASE_PUBLISHABLE`, and `WORKSHOP_SUPABASE_SECRET` in that terminal's environment. Use the same project URL and publishable key as the browser configuration. Enter the secret locally, without posting it in chat or saving it in the public repository. Then run:

```sh
node provision-workshop.mjs
```

The script creates `setup/workshop-private-credentials.json` when run from `setup`. Keep it private. Give each participant only their assigned ID and passcode. The entry labelled `FACILITATOR` contains the passcode used to sign in as `ADMIN`. If a run stops partway, keep the same private file and rerun with the same project after fixing the error. If a terminated process leaves a `.lock` file, remove that lock only after confirming that no provisioning process is running.

## 3. Publish the participant site and live dashboard

Upload **the files inside `public/`** to the root of the SIM-eBook repository on the branch published by GitHub Pages. This replaces the current `index.html` on that branch. Keep the same filenames and upload together. The setup files and credentials stay outside the public repository.

- Participants use https://aisyahmun.github.io/SIM-eBook/
- The facilitator enters `ADMIN` on the workshop page, then opens **Live Completion Dashboard** from the sidebar. The dashboard is also at https://aisyahmun.github.io/SIM-eBook/facilitator.html.

## Admin controls

- **Unlock All (Preview Mode)** opens all modules for the admin's preview.
- **Reset Progress** restarts only the admin preview and requires confirmation.
- **Lock Cover Screen** signs out the admin and returns to the sign-in screen.

P1–P25 have an ordinary **Sign out** button. Their accounts cannot use these admin actions or read the roster. Admin preview completions do not affect participant records.

## Verify the deployment

To verify with a fresh project before distributing credentials, sign in as P1 and P2 in two separate browser profiles, plus the facilitator in a third tab or profile. Mark Module 1 complete for P1. Confirm the facilitator dashboard shows P1 at 1/6 and P2 at 0/6. Refresh P1 and confirm that Module 2 remains unlocked. On the facilitator page the connection indicator shows whether updates are live or refreshed every 15 seconds. The table tracks completion records and last progress update, not who is currently online.

Test on a separate project before the live workshop if you need all 25 production accounts to remain at zero. A participant can sign back in on another device to recover their saved module completion. The presentation starts at the introduction on reopening. Tab visits and simulation feedback stay in the open page.
