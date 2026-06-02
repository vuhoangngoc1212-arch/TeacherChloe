/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VocabularyItem } from '../types/database';
import { appConfig } from '../config/appConfig';
import { vocabularyService } from './vocabularyService';
import { db, isFirebaseSupported } from '../lib/firebase';
import { collection, doc, setDoc } from 'firebase/firestore';

class GoogleSheetsService {
  /**
   * 1. fetchVocabularyFromSheet()
   * Downloads sheet data using public query endpoint or the v4 Sheets API
   */
  public async fetchVocabularyFromSheet(sheetIdToUse?: string): Promise<string[][]> {
    const activeSheetId = sheetIdToUse || appConfig.googleSheets.sheetId;
    if (!activeSheetId || activeSheetId === 'CHANGE_ME') {
      throw new Error("Invalid Sheet ID! Please configure a valid Google Spreadsheet ID in the settings or config.");
    }

    // A. If Sheets API Key is configured, use official Google Sheets v4 API endpoint
    const apiKey = (import.meta as any).env.VITE_GOOGLE_SHEETS_API_KEY;
    if (apiKey) {
      const range = appConfig.googleSheets.range || "A2:I";
      const sheetName = appConfig.googleSheets.sheetName || "Vocabulary";
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${activeSheetId}/values/${sheetName}!${range}?key=${apiKey}`;
      
      console.log(`[GoogleSheetsService] Fetching via Sheets API v4 from: ${url}`);
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Sheets API responded with error code: ${res.status}`);
      }
      const data = await res.json();
      return data.values || [];
    }

    // B. Real fallback: Fetch via Google Sheets Web Visualization CSV Export (Crucial for public sheets without API Keys!)
    // This parses actual realtime spreadsheet cells securely.
    const url = `https://docs.google.com/spreadsheets/d/${activeSheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(appConfig.googleSheets.sheetName)}`;
    console.log(`[GoogleSheetsService] Fetching via CSV Visualization Bridge from: ${url}`);
    
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Google Sheets responded with error code: ${res.status}. Is the sheet published to web?`);
    }

    const csvText = await res.text();
    return this.parseCSV(csvText);
  }

  /**
   * Helper: Parse CSV formatted string from fetch response
   */
  private parseCSV(text: string): string[][] {
    const lines = text.split(/\r?\n/);
    const result: string[][] = [];
    
    for (const line of lines) {
      if (!line.trim()) continue;
      
      // Clean quotes and parse columns
      const row: string[] = [];
      let inQuotes = false;
      let currentVal = '';
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          row.push(currentVal.trim().replace(/^"|"$/g, ''));
          currentVal = '';
        } else {
          currentVal += char;
        }
      }
      row.push(currentVal.trim().replace(/^"|"$/g, ''));
      result.push(row);
    }

    // Skip Header row if values resemble keys "word", "ipa" etc.
    if (result.length > 0 && result[0][0].toLowerCase().includes("word")) {
      return result.slice(1);
    }
    return result;
  }

  /**
   * 2. transformSheetData()
   * Maps Google Spreadsheet rows into clean VocabularyItem model structures using Task 1 schema
   */
  public transformSheetData(rawRows: string[][], studentIds?: string[]): VocabularyItem[] {
    console.log(`[GoogleSheetsService] Transforming ${rawRows.length} rows with target student profiles:`, studentIds);
    
    return rawRows.map((row, index) => {
      // Data Schema Structure (Task 1):
      // row[0]: Vocabulary (String)
      // row[1]: Pronunciation (IPA) (String)
      // row[2]: Definition (String)
      // row[3]: Example (String)
      // row[4]: Meaning [tiếng Việt] (String)
      // row[5]: Part of Speech (String)
      // row[6]: Difficulty Level / độ khó (String/Integer)
      // row[7]: Image / hình (URL/String)
      
      const word = row[0]?.trim() || `UnknownWord_${index}`;
      const ipa = row[1]?.trim() || "";
      const meaning = row[2]?.trim() || "No definition given";
      const example = row[3]?.trim() || "";
      const translation = row[4]?.trim() || "";
      const partOfSpeech = row[5]?.trim() || "";
      
      let rawDiff = row[6]?.trim().toLowerCase() || "easy";
      let difficulty: 'easy' | 'medium' | 'hard' = 'easy';
      if (rawDiff === '1' || rawDiff === 'easy' || rawDiff === 'đơn giản' || rawDiff === 'đễ') {
        difficulty = 'easy';
      } else if (rawDiff === '2' || rawDiff === 'medium' || rawDiff === 'trung bình' || rawDiff === 'vừa') {
        difficulty = 'medium';
      } else if (rawDiff === '3' || rawDiff === 'hard' || rawDiff === 'khó') {
        difficulty = 'hard';
      } else if (rawDiff.includes('easy')) {
        difficulty = 'easy';
      } else if (rawDiff.includes('medium')) {
        difficulty = 'medium';
      } else if (rawDiff.includes('hard')) {
        difficulty = 'hard';
      }

      const imageURL = row[7]?.trim() || "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&q=80";
      const lessonId = "lesson-01"; // Default parent fallback
      
      return {
        id: `sheets-sync-${word.toLowerCase().replace(/\s+/g, '-')}`,
        word,
        ipa,
        meaning,
        example,
        translation,
        audioURL: "",
        imageURL,
        lessonId,
        difficulty,
        partOfSpeech,
        studentIds: studentIds && studentIds.length > 0 ? studentIds : undefined
      };
    });
  }

  /**
   * 3. syncToFirestore()
   * Write vocabulary list directly into Firebase Firestore (/vocabulary collection)
   * Implements Caching/Delta checks and Chunk/Batch processing
   */
  public async syncToFirestore(
    items: VocabularyItem[],
    onProgress?: (processed: number, total: number) => void
  ): Promise<VocabularyItem[]> {
    console.log(`[GoogleSheetsService] Caching filter running for ${items.length} items...`);
    
    // Fetch existing cache for delta analysis
    const localVocabs = await vocabularyService.getVocabulary();
    
    const updatedOrNewItems = items.filter(item => {
      const existing = localVocabs.find(v => v.word.toLowerCase() === item.word.toLowerCase());
      if (!existing) return true; // new item
      
      // check delta differences
      return (
        existing.ipa !== item.ipa ||
        existing.meaning !== item.meaning ||
        existing.translation !== item.translation ||
        existing.example !== item.example ||
        existing.partOfSpeech !== item.partOfSpeech ||
        existing.difficulty !== item.difficulty ||
        existing.imageURL !== item.imageURL ||
        JSON.stringify(existing.studentIds) !== JSON.stringify(item.studentIds)
      );
    });

    console.log(`[GoogleSheetsService] Identified ${updatedOrNewItems.length} changes out of ${items.length} fetched items.`);

    if (updatedOrNewItems.length === 0) {
      if (onProgress) onProgress(0, 0);
      return [];
    }

    const chunkSize = 15; // chunking / batching to prevent system overload
    const totalCount = updatedOrNewItems.length;

    if (appConfig.features.useMockData || !isFirebaseSupported || !db) {
      console.log(`[GoogleSheetsService] Mock Mode Syncing in chunks...`);
      for (let i = 0; i < totalCount; i += chunkSize) {
        const chunk = updatedOrNewItems.slice(i, i + chunkSize);
        
        // short delay to show smooth chunked rendering on progress bars
        await new Promise(resolve => setTimeout(resolve, 150));
        
        for (const item of chunk) {
          const found = localVocabs.findIndex(v => v.word.toLowerCase() === item.word.toLowerCase());
          if (found !== -1) {
            localVocabs[found] = { ...localVocabs[found], ...item };
          } else {
            localVocabs.unshift(item);
          }
        }
        
        if (onProgress) {
          const processed = Math.min(i + chunkSize, totalCount);
          onProgress(processed, totalCount);
        }
      }
      return updatedOrNewItems;
    }

    // Write to Real Firestore in chunks
    try {
      const colRef = collection(db, 'vocabulary');
      for (let i = 0; i < totalCount; i += chunkSize) {
        const chunk = updatedOrNewItems.slice(i, i + chunkSize);
        
        await Promise.all(
          chunk.map(async (item) => {
            const docId = item.id || `sheets-${item.word.toLowerCase().replace(/\s+/g, '-')}`;
            await setDoc(doc(colRef, docId), {
              word: item.word,
              ipa: item.ipa,
              meaning: item.meaning,
              example: item.example,
              translation: item.translation,
              audioURL: item.audioURL || "",
              imageURL: item.imageURL,
              lessonId: item.lessonId,
              difficulty: item.difficulty,
              partOfSpeech: item.partOfSpeech || "",
              studentIds: item.studentIds || []
            }, { merge: true });
          })
        );
        
        if (onProgress) {
          const processed = Math.min(i + chunkSize, totalCount);
          onProgress(processed, totalCount);
        }
        
        // anti-timeout pause
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      console.log(`[GoogleSheetsService] Successfully batched and synced ${totalCount} records to database.`);
      return updatedOrNewItems;
    } catch (e) {
      console.error("[GoogleSheetsService] Caching/Firestore Sync Error:", e);
      throw e;
    }
  }

  /**
   * Combined sync handler called by interface button
   */
  public async executeSheetToFirestoreSync(
    sheetIdToUse?: string,
    studentIds?: string[],
    onProgress?: (processed: number, total: number) => void
  ): Promise<{ allCount: number; changedCount: number; data: VocabularyItem[] }> {
    const raw = await this.fetchVocabularyFromSheet(sheetIdToUse);
    const transformed = this.transformSheetData(raw, studentIds);
    if (transformed.length === 0) {
      throw new Error("No data found or parsed in spreadsheet columns.");
    }
    const changed = await this.syncToFirestore(transformed, onProgress);
    return {
      allCount: transformed.length,
      changedCount: changed.length,
      data: transformed
    };
  }
}

export const googleSheetsService = new GoogleSheetsService();
