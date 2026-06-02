# Cozilish English Tutors Platform (Classroom Guide)

Welcome to **Cozilish**, a premium, full-stack responsive web application configured for 1-on-1 English tutoring classrooms under a minimalist, eye-friendly "Black, White & Milk" aesthetic.

---

## 📋 Platform Q&A Answers (Core Specifications)

### 1. Is Google Sheets connected?
**Yes!** Cozilish implements **Google Sheets API v4** for real-time vocabulary synchronization. 
- Teachers can maintain their lessons in a standard Google Spreadsheet. 
- With a public sheet, clicking the **"Sync Vocabulary Sheet"** button parses the spreadsheet structure and loads the words instantly into the platform.

### 2. Which `sheetId` is used?
The default Google Sheet ID configured on initialization is:
`1pM68eZcMWeGZAtPZ4b_R6VbIdvKGr_D6k-4V7iYvUoI`
This connects to our pre-configured vocabulary spreadsheet with sample columns: `word`, `ipa`, `meaning`, `example`, `translation`, `audioURL`, `imageURL`, `lessonId`, and `difficulty`.

### 3. How to change `sheetId`?
There are two ways to specify a custom Google Sheets ID:
1. **Teacher Workspace Input (No technical skills needed)**: Log in as a Teacher, navigate to the Spreadsheet ID input box inside the "Google Sheets API Real Sync" widget, paste your new ID, and tap **"Sync"**.
2. **Hardcoded Code Config**: Open `/src/config/appConfig.ts` and replace the `sheetId` key:
   ```typescript
   googleSheets: {
     sheetId: "YOUR_SPREADSHEET_ID_HERE",
     sheetName: "Vocabulary",
     range: "A2:I"
   }
   ```

### 4. Is Firebase connected?
**Yes!** Real Firebase client services are bundled into `/src/lib/firebase.ts`, `/src/services/authService.ts`, `/src/services/vocabularyService.ts`, and `/src/services/homeworkService.ts` for registration, logins, homework reviews, and progression persistence.
*To prevent boot crashes before keys are supplied, the platform activates in offline **Simulator Mode** automatically if credentials are blank. Swapping is easy inside the top ribbon.*

### 5. Where are student accounts stored?
- In **Real Connected Mode**: They are stored within the Firebase Authentication database and synchronized inside the Cloud Firestore `/users` and `/progress` collections.
- In **Simulator Mode**: They are fully reactive inside modern memory structures block-mirrored with local storage caching for immediate, uninterrupted offline usage.

### 6. How to create new student?
To spawn a new student account:
1. Go to the main landing portal (or click **Log Out** to return there).
2. Click **"New student account? Register here"** under the student form.
3. Supply Name, Email, and select their personal colored Accent Theme, then tap **"Finalize Registration"**.

### 7. How to delete sample data?
- To reset or purge custom vocabulary items added during sessions, teachers can click the **"Rotate/Reset"** circular button next to Sync on their dashboard. It wipes temporal entries and restores default syllabus card modules.
- On Cloud Firestore, you can simply clear the `/vocabulary` or `/homework` collections via the Firebase Web Console.

### 8. Is role-based auth implemented?
**Absolutely.** Secure, server-authoritative role-restricting rules are declared in `/firestore.rules` and reflected through routing structures.
- **Students** can only access student dashboards, complete their homework tasks (and modify *only* answer keys while pending), browse lessons, and practice voice pronunciation.
- **Teachers** have total omnipotent controls: syncing worksheets, manually adding individual cards, managing student profiles, and grading submitted answers.

### 9. What is mock vs real data?
- **Mock Data**: Swapped on if `appConfig.features.useMockData` is `true`. Standard mock database arrays (Linh, Minh, Alex) with correct profiles, pre-filled homework assignments, and streaking logs are supplied so you can play and interact with full features immediately.
- **Real Data**: When `useMockData` is set to `false`, the platform connects to real cloud Firestore and Sheets servers to execute actual writes, queries, and authentication checks.

---

## 🛠️ Deployment Instructions

### Vercel Deployment Guide
To deploy this application onto [Vercel](https://vercel.com):
1. Import your repository into the Vercel Dashboard.
2. In **Environment Variables**, add:
   - `VITE_FIREBASE_API_KEY`: *(Your key)*
   - `VITE_FIREBASE_AUTH_DOMAIN`: *(Your auth domain)*
   - `VITE_FIREBASE_PROJECT_ID`: *(Your project ID)*
   - `VITE_GOOGLE_SHEETS_API_KEY`: *(Optional Sheets Developer API v4 token)*
3. Click **Deploy**. Vercel will bundle the Vite assets into a production bundle and host it at a custom domain.

### Google Sheets Configuration
To get your vocabulary spreadsheet ready to sync:
1. Open Google Sheets and design a worksheet.
2. Insert headers matching standard keys in the first row.
3. Click **File > Share > Publish to Web** (Select **Web Page / Entire Document**). This enables the public CSV API.
4. Set the share permissions to **"Anyone with the link can view"** (this handles CSV reads without demanding client OAuth approvals!).

---

## 🎨 UI Architecture Overview
* **Black / White / Milk Aesthetic**: Soft, comfortable twilight/milk contrast backgrounds, fine borders (`border-zinc-250`), glassmorphic blur filters, and micro hover zooms.
* **Custom Student Accents**: Pastel pink, pastel blue, pastel green, or pastel yellow chosen by students. Changing their theme instantly recolors:
  - SVG Progress Rings
  - Achievement Badges
  - Highlighted UI elements and buttons.
