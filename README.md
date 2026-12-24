# TECHNOVIZA 2K27 — Registration Website

Official symposium registration website for **TECHNOVIZA 2K27: Where Ideas Meet Intelligence**  
Organized by the **Department of AIML, Shree Venkateshwara Hi-Tech Engineering College**

- **Date:** 29/01/2027 (Friday)
- **Venue:** College Auditorium
- **Last Date to Register:** 27/01/2027 (11:59 PM IST — enforced on both frontend and server)
- **Registration Fee:** ₹300 per person (Leader + each team member)
- **UPI ID:** `8073911926@nyes`
- **Technical Events:** Paper Presentation, Project Presentation, Technical Quiz, Web Design
- **Staff Coordinator:** Mathiyalagan — 80725 82882
- **Student Coordinator:** Rajesh A — 63805 15896

---

## Files in This Folder

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and sections (hero banner, events, form, payment, contacts) |
| `style.css` | Dark AI-themed styling, animations, and mobile-friendly responsive layout |
| `script.js` | Editable events/rules/timings, AI neural animation, fee calculator, dynamic UPI QR, validation, upload preview, and submission |
| `Code.gs` | Google Apps Script backend (saves rows to Google Sheet & screenshots to a private Google Drive folder) |
| `README.md` | This beginner setup guide |

---

## 1. Run Locally (Preview on Your Computer)

You do **not** need Node.js or any build tools!

### Option A: Quickest way
1. Double-click `index.html` to open it in Chrome, Edge, or Firefox.

### Option B: Recommended local server (matches live hosting)
- **VS Code:** Install the **Live Server** extension, right-click `index.html`, and click **Open with Live Server**.
- **Python (if installed):** Open a terminal inside this folder and run:
  ```bash
  python -m http.server 8000
  ```
  Then open `http://localhost:8000` in your browser.

> **Note:** The registration form will show a friendly setup notice until you deploy `Code.gs` and paste the Web App URL into `script.js` (Step 2 below). Everything else—animations, event rules, team calculator, UPI QR code, and validation—works immediately!

---

## 2. How to Edit Event Rules, Timings, or Details

Open `script.js` in any text editor (Notepad or VS Code). Near the top you will see:

1. **`CONFIG`** — Update `FEE_PER_PERSON`, `UPI_ID`, `DEADLINE_ISO`, `MAX_TEAM_MEMBERS`, `MAX_FILE_SIZE_MB`, or add an optional `STATIC_QR_IMAGE_URL` (e.g., if you want to display your own FamPay QR screenshot image like `my-qr.png`).
2. **`EVENTS_CONFIG`** — Edit each event's `name`, `tagline`, `timing`, `teamSize`, `venue`, and `rules` array. The website cards, rules popup modal, and form checkboxes update automatically!

*(If you change event names, fee, team size limit, file size limit, or deadline, update the matching values in `Code.gs` too.)*

---

## 3. Deploy the Google Apps Script Backend (`Code.gs`)

This gives you a **free, private backend** connected to your own Google Sheet and Google Drive.

### Step 3.1 — Create a Private Google Drive Folder
1. Go to [Google Drive](https://drive.google.com/) and sign in with the college/organizer Google account.
2. Click **+ New → New folder** and name it `TECHNOVIZA 2K27 Payment Proofs`.
3. **Keep it private!** Do NOT change sharing to "Anyone with the link" — leave it as **Restricted**.
4. Open the folder and copy the **Folder ID** from the browser address bar:
   ```text
   https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz123456
                                          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                                          Copy only this part
   ```

### Step 3.2 — Create a Google Sheet
1. Go to [Google Sheets](https://sheets.google.com/) and click **Blank spreadsheet**.
2. Name it `TECHNOVIZA 2K27 Registrations`.
3. *(Optional)* Copy the **Sheet ID** from its URL (you can also leave `SPREADSHEET_ID` empty if you open Apps Script directly from this Sheet):
   ```text
   https://docs.google.com/spreadsheets/d/1XyZ987654321AbCdEfGhIjKlMnOpQrSt/edit
                                          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                                          Copy only this part
   ```

### Step 3.3 — Add `Code.gs`
1. Inside your Google Sheet, click **Extensions → Apps Script** in the top menu.
2. Delete the sample `myFunction` code inside `Code.gs`.
3. Open `Code.gs` from this folder, copy **all** its contents, and paste it into the Apps Script editor.
4. Near the top of `Code.gs`, update:
   - `DRIVE_FOLDER_ID`: paste the **private Drive folder ID** from Step 3.1.
   - `SPREADSHEET_ID`: leave empty (`''`) since the script is attached to the Sheet (or paste the Sheet ID).
5. Press **Ctrl + S** (or Cmd + S) to save.

### Step 3.4 — Run One-Time Setup & Grant Permissions
1. In the Apps Script toolbar, select the function **`setup`** from the dropdown next to **Run**.
2. Click **Run**.
3. Google will ask for permission:
   - Click **Review permissions** → choose your Google account.
   - If you see *"Google hasn't verified this app"*, click **Advanced → Go to ... (unsafe) → Allow**. *(This is normal because you wrote the script yourself.)*
4. Check the **Execution log** — you should see `"Setup complete!"`.
5. Look back at your Google Sheet — the `Registrations` tab will now have formatted header columns ready to go!

### Step 3.5 — Deploy as a Web App
1. Click the blue **Deploy** button (top right) → **New deployment**.
2. Click the gear icon next to *Select type* → choose **Web app**.
3. Fill in:
   - **Description:** `TECHNOVIZA 2K27 Registration v1`
   - **Execute as:** `Me (your-email@gmail.com)`
   - **Who has access:** `Anyone` *(This only allows students to submit the form; they **cannot** read your Sheet or private Drive folder!)*
4. Click **Deploy**.
5. Copy the **Web app URL** (it looks like `https://script.google.com/macros/s/.../exec`).

### Step 3.6 — Connect the Website to the Backend
1. Open `script.js`.
2. Paste your copied Web App URL into `SCRIPT_URL`:
   ```js
   SCRIPT_URL: 'https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec',
   ```
3. Save `script.js`.
4. Open `index.html` and submit a test registration with a small test screenshot to confirm:
   - A new row appears in your Google Sheet with total = `₹300 × participant count`
   - Payment Status reads **`Pending verification`**
   - The screenshot appears inside your **private** Google Drive folder
   - The Drive link works when opened by you, and stays inaccessible to the public

*(Remember to delete your test row and test image after checking!)*

---

## 4. Host the Website for Free on GitHub Pages

1. Sign in (or create a free account) at [github.com](https://github.com/).
2. Click **+** (top right) → **New repository**.
3. Give it a name like `technoviza-2k27`, choose **Public**, and click **Create repository**.
4. Click **uploading an existing file** (or **Add file → Upload files**).
5. Drag and drop:
   - `index.html`
   - `style.css`
   - `script.js`
   - `README.md` *(optional)*
   > **Tip:** You don't need to upload `Code.gs` to GitHub Pages (it only runs inside Google Apps Script). Your private Drive folder ID and Sheet stay safe inside Google Apps Script!
6. Click **Commit changes**.
7. Go to your repository's **Settings → Pages** (left sidebar).
8. Under **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` and folder `/ (root)`
   - Click **Save**.
9. Wait 1–2 minutes and refresh the **Settings → Pages** screen. Your live public link will appear at the top, for example:
   ```text
   https://<your-username>.github.io/technoviza-2k27/
   ```
10. Open that link on a mobile phone, test the tap-to-call buttons, UPI deep link, QR scan, and screenshot upload!

---

## 5. How Organizers Verify Payments

1. Open your **TECHNOVIZA 2K27 Registrations** Google Sheet.
2. Every submission arrives with **`Payment Status = Pending verification`**.
3. Click the **Screenshot Drive Link (Private)** in that row (must be signed in to the organizer Google account).
4. Cross-check the amount received in your UPI app (`8073911926@nyes`) against the **Total Amount (₹)** column (`₹300 × Participant Count`).
5. Update **Payment Status** from `Pending verification` to `Verified` (or `Rejected` if proof is invalid).

> **Note:** This website intentionally asks **only** for a payment screenshot — no transaction ID is requested or stored.

---

## 6. Updating `Code.gs` Later

If you ever edit `Code.gs` (for example, changing the deadline or fee), the old Web App URL will keep running the old version until you publish a new version:

1. In Apps Script, click **Deploy → Manage deployments**.
2. Click the pencil (Edit) icon next to your active deployment.
3. Change **Version** to **New version**.
4. Click **Deploy**. Your URL stays the same!

---

## 7. Quick Troubleshooting

- **"Backend is not connected yet" message:** Make sure `SCRIPT_URL` in `script.js` starts with `https://script.google.com/macros/s/` and ends with `/exec`.
- **Upload fails or shows server error:** Confirm you chose **Execute as: Me** and **Who has access: Anyone** when deploying `Code.gs`, and that you ran `setup()` once to grant Drive & Sheet permissions.
- **Screenshot rejected:** Only PNG, JPG, and WebP images up to **3 MB** are accepted. Very large phone photos can be cropped or compressed slightly before uploading.
- **How to test the deadline closure:** Temporarily set `DEADLINE_ISO` in `Code.gs` (and `script.js`) to a past date, deploy a new version, confirm the form refuses submissions, then change it back to `'2027-01-27T23:59:59+05:30'` and deploy again.
- **QR code not visible offline:** When viewed with internet, `qrcode-generator` creates a crisp vector QR for the exact total amount. If offline or a network blocks the CDN, the page still shows `8073911926@nyes` with a Copy button and mobile UPI app button.
