/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Application configuration which controls services, features, and database IDs.
export const appConfig = {
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
  },

  googleSheets: {
    // Teachers can paste their vocabulary sheet ID here
    sheetId: "1pM68eZcMWeGZAtPZ4b_R6VbIdvKGr_D6k-4V7iYvUoI", // standard demo sheet
    sheetName: "Vocabulary",
    range: "A2:I" // Columns: word, ipa, meaning, example, translation, audioURL, imageURL, lessonId, difficulty
  },

  features: {
    // Crucial: controls fallback data so the app runs out-of-the-box before the user provides keys.
    // If true, services use mock data and simulate network calls beautifully.
    // If false, it tries to connect to Real Google Sheets and Firebase.
    useMockData: true,
    enableGamification: true,
    enableSpeechAPI: true
  }
};
