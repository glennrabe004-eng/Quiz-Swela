import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { t } from "./i18n.js";

// Centralized PDF.js configuration: API & Worker loaded from the EXACT SAME installed package version (pdfjs-dist v6.3.289)
if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

/**
 * Filter out PDF binary syntax, control characters, and raw stream markers
 * while preserving legitimate academic text, equations, and lists.
 */
export function sanitizeText(text) {
    if (!text) return "";

    return text
        // 1. Remove non-printable control characters
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, "")
        // 2. Remove PDF internal stream syntax markers & Canva metadata tags
        .replace(/%PDF-\d\.\d/gi, "")
        .replace(/stream[\s\S]*?endstream/gi, "")
        .replace(/\/Filter\s*\/[A-Za-z0-9]+/g, "")
        .replace(/\b(endobj|obj|xref|trailer|startxref|FlateDecode|FontDescriptor|MediaBox|FontName|StructTreeRoot|FontFile\d?|BitsPerComponent|CreationDate|ModDate|Canva)\b/gi, "")
        // 3. Normalize multiple spaces & excessive blank lines
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s*\n+/g, "\n\n")
        .trim();
}

/**
 * Check if a text string is actual PDF binary stream garbage or internal structural markers.
 */
export function isBinaryGarbage(str) {
    if (!str || typeof str !== "string") return true;
    const s = str.trim();
    if (s.length < 2) return true;

    // Strict PDF binary structural patterns only
    const pdfSyntaxPattern = /^%PDF-\d\.\d|^\d+\s+\d+\s+obj\b|^\bendobj\b|^\bxref\b|^\btrailer\b|^\bstartxref\b|^\/FlateDecode/i;
    if (pdfSyntaxPattern.test(s)) {
        return true;
    }

    // High symbol ratio filter (>45% unprintable/special symbols)
    const symbols = s.replace(/[a-zA-Z0-9\s.,?!:;\-–—'"()ñÑàáâäèéêëìíîïòóôöùúûü]/g, "");
    if (s.length > 20 && (symbols.length / s.length) > 0.45) {
        return true;
    }

    return false;
}

/**
 * Helper to obtain a fresh, un-detached Uint8Array backed by an exclusively-owned ArrayBuffer
 * created directly from the original File object for each independent PDF.js parsing attempt.
 */
async function getFreshFileBytes(file) {
    if (!file) throw new Error("No File object provided to getFreshFileBytes");
    const arrayBuffer = await file.arrayBuffer();
    if (!arrayBuffer) {
        throw new Error("file.arrayBuffer() returned null or undefined");
    }
    const byteLength = arrayBuffer.byteLength;
    if (byteLength === 0) {
        throw new Error("File ArrayBuffer is 0 bytes or detached");
    }
    return {
        bytes: new Uint8Array(arrayBuffer),
        byteLength
    };
}

/**
 * Extract structured lesson text page by page using PDF.js ArrayBuffer decoding.
 * Features byte verification, stage-by-stage diagnostic telemetry, non-blocking page iteration,
 * and robust image/visual content detection (e.g. Canva slide decks & Page 9 diagrams).
 */
export async function extractDocumentContent(file, onProgress) {
    const name = file.name || "Document";
    const fileSize = file.size || 0;
    const isPdf = file.type === "application/pdf" || name.toLowerCase().endsWith(".pdf");
    const isDoc = name.toLowerCase().endsWith(".docx") || name.toLowerCase().endsWith(".doc");

    const telemetry = {
        filename: name,
        fileSize,
        byteLength: 0,
        stage: "INIT",
        error: null,
        stack: null
    };

    console.log(`[PDF Extraction Telemetry] Stage 1: File Selected -> "${name}" (${(fileSize / (1024 * 1024)).toFixed(2)} MB)`);

    // --- 1. PDF File Processing via Verified ArrayBuffer ---
    if (isPdf) {
        let loadingTask = null;
        try {
            // Stage 2: Initial Byte Verification
            telemetry.stage = "ARRAY_BUFFER_READ";
            const initialCheck = await getFreshFileBytes(file);
            telemetry.byteLength = initialCheck.byteLength;

            console.log(`[PDF Extraction Telemetry] Stage 2: ArrayBuffer Read -> Expected: ${fileSize} bytes, Got: ${initialCheck.byteLength} bytes.`);

            if (fileSize > 0 && initialCheck.byteLength !== fileSize) {
                console.warn(`[PDF Byte Mismatch] File size ${fileSize} != ArrayBuffer ${initialCheck.byteLength}`);
                return {
                    success: false,
                    errorType: "BYTE_TRUNCATION",
                    message: `Byte mismatch error: Expected ${fileSize} bytes, but read ${initialCheck.byteLength} bytes. File may be truncated during upload.`,
                    filename: name,
                    fileSize,
                    byteLength: initialCheck.byteLength,
                    telemetry
                };
            }

            // Verify binary header isn't an HTML/JSON error response
            if (initialCheck.byteLength > 10) {
                const head = initialCheck.bytes.subarray(0, 100);
                const headStr = Array.from(head).map(b => String.fromCharCode(b)).join("");
                if (headStr.startsWith("<!DOCTYPE") || headStr.startsWith("<html") || headStr.startsWith("{\"error\"")) {
                    return {
                        success: false,
                        errorType: "HTML_JSON_RESPONSE",
                        message: "The uploaded file is an HTML or JSON error page rather than a valid binary PDF document.",
                        filename: name,
                        fileSize,
                        byteLength: initialCheck.byteLength,
                        telemetry
                    };
                }
            }

            // Stage 3: PDF.js Worker Initialization with Exclusive Bytes per Attempt
            telemetry.stage = "PDFJS_INIT";
            let pdf = null;

            pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
            const cMapUrl = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version || "6.3.289"}/cmaps/`;

            try {
                // Read FRESH un-detached bytes for Attempt 1
                const attempt1 = await getFreshFileBytes(file);
                console.log(`[PDF Extraction Telemetry] Stage 3 Attempt 1 (Package Worker v${pdfjsLib.version}): Buffer byteLength = ${attempt1.bytes.byteLength} bytes.`);

                loadingTask = pdfjsLib.getDocument({
                    data: attempt1.bytes,
                    cMapUrl,
                    cMapPacked: true,
                    stopAtErrors: false,
                    disableFontFace: false,
                    verbosity: 0
                });
                pdf = await loadingTask.promise;
                console.log(`[PDF Extraction Telemetry] Stage 3: Package Worker v${pdfjsLib.version} Loaded. Total Pages: ${pdf.numPages}`);
            } catch (primaryErr) {
                console.warn(`[PDF Extraction Telemetry] Attempt 1 failed (${primaryErr.name}: ${primaryErr.message}). Destroying task & requesting FRESH bytes for Attempt 2...`);
                if (loadingTask && typeof loadingTask.destroy === "function") {
                    try { await loadingTask.destroy(); } catch { }
                }

                if (primaryErr.name === "DataCloneError" || (primaryErr.message && primaryErr.message.includes("detached"))) {
                    console.error("[PDF Extraction Telemetry] DataCloneError detected! Original buffer was transferred/detached.");
                }

                // Read BRAND NEW fresh bytes for Attempt 2 directly from original File blob
                const attempt2 = await getFreshFileBytes(file);
                console.log(`[PDF Extraction Telemetry] Stage 3 Attempt 2 (CDN Fallback Worker v${pdfjsLib.version}): Buffer byteLength = ${attempt2.bytes.byteLength} bytes.`);

                pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version || "6.3.289"}/build/pdf.worker.min.mjs`;

                loadingTask = pdfjsLib.getDocument({
                    data: attempt2.bytes,
                    cMapUrl,
                    cMapPacked: true,
                    stopAtErrors: false,
                    disableFontFace: false,
                    verbosity: 0
                });
                pdf = await loadingTask.promise;
                console.log(`[PDF Extraction Telemetry] Stage 3: Fallback Worker v${pdfjsLib.version} Loaded. Total Pages: ${pdf.numPages}`);
            }

            const totalPages = pdf.numPages || 0;
            const pages = [];
            let totalWordCount = 0;

            // Stage 4: Non-Blocking Page-by-Page Extraction
            telemetry.stage = "PAGE_ITERATION";

            for (let i = 1; i <= totalPages; i++) {
                if (typeof onProgress === "function") {
                    onProgress({ current: i, total: totalPages, percentage: Math.round((i / totalPages) * 100) });
                }

                // Yield to browser UI thread every 3 pages to maintain responsiveness on large PDFs (~14MB)
                if (i % 3 === 0) {
                    await new Promise((r) => setTimeout(r, 0));
                }

                try {
                    const page = await pdf.getPage(i);
                    const content = await page.getTextContent({ disableCombineTextItems: false });
                    const items = content.items || [];

                    let pageRawText = "";
                    if (items.length > 0) {
                        // Group text items by Y coordinate (4px tolerance for reading lines)
                        const linesMap = new Map();
                        for (const item of items) {
                            if (!item.str) continue;
                            const y = item.transform ? Math.round(item.transform[5] / 4) * 4 : 0;
                            if (!linesMap.has(y)) linesMap.set(y, []);
                            linesMap.get(y).push(item);
                        }

                        // Sort lines top-to-bottom
                        const sortedYKeys = Array.from(linesMap.keys()).sort((a, b) => b - a);

                        const pageLines = [];
                        for (const yKey of sortedYKeys) {
                            const lineItems = linesMap.get(yKey);
                            // Sort items left-to-right by X coordinate
                            lineItems.sort((a, b) => (a.transform ? a.transform[4] : 0) - (b.transform ? b.transform[4] : 0));
                            const lineText = lineItems.map((it) => it.str).join(" ").trim();
                            if (lineText) pageLines.push(lineText);
                        }
                        pageRawText = pageLines.join("\n");
                    }

                    const cleanPageText = sanitizeText(pageRawText);
                    const words = cleanPageText.split(/\s+/).filter(Boolean);
                    const isLowTextOrImage = words.length < 6;

                    // Preserve ALL pages dynamically (even title pages or image-heavy pages like Page 9)
                    pages.push({
                        pageNumber: i,
                        text: cleanPageText || `[Image / Visual Content on Page ${i}]`,
                        wordCount: words.length,
                        hasImageContent: isLowTextOrImage,
                        note: isLowTextOrImage ? "Visual or diagram-dominated content detected on this page" : null
                    });
                    totalWordCount += words.length;
                } catch (pageErr) {
                    console.warn(`[PDF Extraction Telemetry] Page ${i} warning:`, pageErr);
                    pages.push({
                        pageNumber: i,
                        text: `[Page ${i} Content]`,
                        wordCount: 0,
                        hasImageContent: true,
                        note: "Skipped or non-textual layout"
                    });
                }
            }

            console.log(`[PDF Extraction Telemetry] Stage 5: Extraction Completed -> ${pages.length}/${totalPages} pages processed. Total Words: ${totalWordCount}`);

            const fullText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join("\n\n");

            if (!fullText || (pages.length === 0 && totalWordCount === 0)) {
                return {
                    success: false,
                    errorType: "SCANNED_PDF",
                    message: "No extractable text found in this PDF. It may be a scanned document or image file without selectable text.",
                    filename: name,
                    totalPages,
                    processedPages: 0,
                    wordCount: 0,
                    pages: [],
                    telemetry
                };
            }

            return {
                success: true,
                filename: name,
                fileSize,
                byteLength: telemetry.byteLength,
                totalPages,
                processedPages: pages.length,
                fullText,
                wordCount: totalWordCount,
                pages,
                fileType: "pdf",
                telemetry
            };
        } catch (err) {
            telemetry.error = err.message;
            telemetry.stack = err.stack;
            console.error("[PDF Extraction Failure]", telemetry, err);

            if (err.name === "PasswordException" || (err.message && err.message.includes("password"))) {
                return {
                    success: false,
                    errorType: "PASSWORD_PROTECTED",
                    message: "This PDF is password-protected. Please remove the password and try again.",
                    filename: name,
                    fileSize,
                    byteLength: telemetry.byteLength,
                    totalPages: 0,
                    processedPages: 0,
                    wordCount: 0,
                    pages: [],
                    telemetry
                };
            }

            return {
                success: false,
                errorType: "CORRUPTED_PDF",
                message: `${t("failedParsePdf")} (${err.name || "Error"}: ${err.message || "Invalid PDF structure"})`,
                filename: name,
                fileSize,
                byteLength: telemetry.byteLength,
                totalPages: 0,
                processedPages: 0,
                wordCount: 0,
                pages: [],
                telemetry
            };
        }
    }

    // --- 2. Word DOCX / DOC File Processing ---
    if (isDoc) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const decoder = new TextDecoder("utf-8");
            const rawString = decoder.decode(arrayBuffer);

            // Extract text inside Word XML tags <w:t>
            const xmlMatches = rawString.match(/<w:t[^>]*>(.*?)<\/w:t>/g);
            let extractedText = "";
            if (xmlMatches && xmlMatches.length > 0) {
                extractedText = xmlMatches.map((m) => m.replace(/<[^>]+>/g, "")).join(" ");
            } else {
                const cleanPhrases = rawString.match(/[A-Za-z0-9\s,.?!:;\-="'()]{6,}/g);
                if (cleanPhrases) extractedText = cleanPhrases.join(" ");
            }

            const fullText = sanitizeText(extractedText);
            if (fullText.length < 20 || isBinaryGarbage(fullText)) {
                return {
                    success: false,
                    errorType: "EMPTY_DOCX",
                    message: "Could not extract readable text from this Word document.",
                    filename: name,
                    totalPages: 1,
                    processedPages: 0,
                    wordCount: 0,
                    pages: []
                };
            }

            const words = fullText.split(/\s+/).filter(Boolean);
            const pageData = [{ pageNumber: 1, text: fullText, wordCount: words.length }];

            return {
                success: true,
                filename: name,
                totalPages: 1,
                processedPages: 1,
                fullText,
                wordCount: words.length,
                pages: pageData,
                fileType: "docx"
            };
        } catch (err) {
            return {
                success: false,
                errorType: "CORRUPTED_DOCX",
                message: "Failed to process Word document: " + err.message,
                filename: name,
                totalPages: 0,
                processedPages: 0,
                wordCount: 0,
                pages: []
            };
        }
    }

    // --- 3. Plain Text / CSV / JSON / Markdown Processing ---
    try {
        const rawText = await file.text();
        if (isBinaryGarbage(rawText.slice(0, 500))) {
            return {
                success: false,
                errorType: "UNSUPPORTED_BINARY",
                message: "File contains unsupported binary data.",
                filename: name,
                totalPages: 0,
                processedPages: 0,
                wordCount: 0,
                pages: []
            };
        }

        const fullText = sanitizeText(rawText);
        if (!fullText || fullText.length < 10) {
            return {
                success: false,
                errorType: "EMPTY_FILE",
                message: "The uploaded file is empty or contains no readable text.",
                filename: name,
                totalPages: 0,
                processedPages: 0,
                wordCount: 0,
                pages: []
            };
        }

        const words = fullText.split(/\s+/).filter(Boolean);
        const pageData = [{ pageNumber: 1, text: fullText, wordCount: words.length }];

        return {
            success: true,
            filename: name,
            totalPages: 1,
            processedPages: 1,
            fullText,
            wordCount: words.length,
            pages: pageData,
            fileType: "text"
        };
    } catch (err) {
        return {
            success: false,
            errorType: "READ_ERROR",
            message: "Could not read file text: " + err.message,
            filename: name,
            totalPages: 0,
            processedPages: 0,
            wordCount: 0,
            pages: []
        };
    }
}

/**
 * Intelligent Flashcard & Quiz Generator
 * Generates meaningful, source-grounded Q&A items linked to exact page numbers.
 */
export function generateItemsFromText(fullText, options = {}) {
    const { targetCount = 20, pages = [] } = options;

    if (!fullText || fullText.trim().length < 20) return [];

    const validCards = [];
    const seenFronts = new Set();

    // Helper to find supporting page number for a given snippet/text
    function findPageNumber(textSnippet) {
        if (!pages || pages.length === 0) return 1;
        const lowerSnippet = textSnippet.toLowerCase().slice(0, 40);
        for (const p of pages) {
            if (p.text.toLowerCase().includes(lowerSnippet)) {
                return p.pageNumber;
            }
        }
        return 1;
    }

    function addCard(front, back, pageNum = 1) {
        if (!front || !back) return;
        const cleanFront = front.trim().replace(/^[-•*1-9.]+\s*/, "");
        const cleanBack = back.trim();

        if (cleanFront.length < 4 || cleanBack.length < 5) return;
        if (cleanFront.toLowerCase() === cleanBack.toLowerCase()) return;

        // Strict Metadata & Binary Garbage Filter
        if (isBinaryGarbage(cleanFront) || isBinaryGarbage(cleanBack)) return;

        const normalizedFront = cleanFront.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (seenFronts.has(normalizedFront)) return;

        seenFronts.add(normalizedFront);
        validCards.push({
            front: cleanFront,
            back: cleanBack,
            source: `Page ${pageNum}`,
            pageNumber: pageNum
        });
    }

    // Build page-grounded extraction list
    const pageDataList = pages.length > 0
        ? pages
        : [{ pageNumber: 1, text: sanitizeText(fullText) }];

    // --- Strategy 1: Explicit Definitions & Key Concepts ---
    for (const pData of pageDataList) {
        const lines = pData.text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l.length > 0 && !isBinaryGarbage(l));

        for (const line of lines) {
            // Term: Definition or Term - Definition
            if (line.includes(":") || line.includes(" - ") || line.includes(" – ") || line.includes(" = ")) {
                const parts = line.split(/[:=]|\s+[-–—]\s+/);
                if (parts.length >= 2) {
                    const term = parts[0].trim();
                    const definition = parts.slice(1).join(" ").trim();

                    const termWords = term.split(/\s+/).length;
                    if (termWords >= 1 && termWords <= 8 && definition.length >= 8 && !isBinaryGarbage(term) && !isBinaryGarbage(definition)) {
                        addCard(`What is ${term}?`, definition, pData.pageNumber);
                    }
                }
            }
        }
    }

    // --- Strategy 2: Definitional & Conceptual Sentences ---
    if (validCards.length < targetCount) {
        for (const pData of pageDataList) {
            const sentences = pData.text
                .split(/(?<=[.?!])\s+/)
                .map((s) => s.trim())
                .filter((s) => s.length >= 20 && s.length <= 350 && !isBinaryGarbage(s));

            for (const sentence of sentences) {
                if (validCards.length >= targetCount * 2) break;

                // Match pattern: "Subject is defined as / refers to / is ..."
                const match = sentence.match(/(^.+?)\s+(is defined as|refers to|is a|is an|are|means|consists of|involves)\s+(.+)/i);
                if (match) {
                    const subject = match[1].trim();
                    const predicate = match[3].trim();
                    const subWords = subject.split(/\s+/).length;
                    if (subWords >= 1 && subWords <= 7 && predicate.length >= 10) {
                        addCard(`What is ${subject}?`, sentence, pData.pageNumber);
                    }
                } else {
                    // Question from key sentence lead
                    const words = sentence.split(/\s+/);
                    if (words.length >= 6) {
                        const keyConcept = words.slice(0, 4).join(" ");
                        addCard(`What is the main concept regarding "${keyConcept}..."?`, sentence, pData.pageNumber);
                    }
                }
            }
        }
    }

    // --- Strategy 3: Section Headings & Content ---
    if (validCards.length < targetCount) {
        for (const pData of pageDataList) {
            const lines = pData.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            for (let i = 0; i < lines.length - 1; i++) {
                const current = lines[i];
                const next = lines[i + 1];

                if (current.length >= 5 && current.length <= 60 && !current.endsWith(".") && !isBinaryGarbage(current)) {
                    if (next.length >= 15 && !isBinaryGarbage(next)) {
                        addCard(`What is the principle of "${current}"?`, next, pData.pageNumber);
                    }
                }
            }
        }
    }

    // Return exact target count requested (or maximum source-grounded cards available)
    return validCards.slice(0, Math.max(targetCount, 15));
}
