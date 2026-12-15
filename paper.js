
const answerKey = document.getElementById("answerKey");
const questionPaper = document.getElementById("questionPaper");
const answerSheet = document.getElementById("answerSheet");
const totalMarks = document.getElementById("totalMarks");
const gradingMode = document.getElementById("gradingMode");
const checkBtn = document.getElementById("checkBtn");
const result = document.getElementById("result");
const changeDocumentsBtn = document.getElementById("changeDocumentsBtn");
const documentStatus = document.getElementById("documentStatus");
changeDocumentsBtn.addEventListener("click", function() {
    savedQuestionPaper = [];
    savedAnswerKey = [];
    const DB_NAME = "PaperCheckDB";
const STORE_NAME = "documents";

function openDocumentDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = function() {
            const db = request.result;
            db.createObjectStore(STORE_NAME);
        };

        request.onsuccess = function() {
            resolve(request.result);
        };

        request.onerror = function() {
            reject(request.error);
        };
    });
}

async function saveDocuments() {
    const db = await openDocumentDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);

        store.put(savedQuestionPaper, "questionPaper");
        store.put(savedAnswerKey, "answerKey");

        transaction.oncomplete = function() {
            db.close();
            resolve();
        };

        transaction.onerror = function() {
            db.close();
            reject(transaction.error);
        };
    });
}

async function restoreDocuments() {
    try {
        const db = await openDocumentDB();

        const transaction = db.transaction(STORE_NAME, "readonly");
        const store = transaction.objectStore(STORE_NAME);

        const questionRequest = store.get("questionPaper");
        const answerRequest = store.get("answerKey");

        transaction.oncomplete = function() {
            savedQuestionPaper = questionRequest.result || [];
            savedAnswerKey = answerRequest.result || [];

            updateDocumentStatus();
            db.close();
        };

        transaction.onerror = function() {
            db.close();
            console.error("Could not restore documents.");
        };

    } catch (error) {
        console.error("Storage error:", error);
    }
}

window.addEventListener("load", restoreDocuments);

    questionPaper.value = "";
    answerKey.value = "";

    documentStatus.textContent = "Select a new question paper and answer key.";

    questionPaper.click();
});
let savedQuestionPaper = [];
let savedAnswerKey = [];

// Display uploaded image previews
function showImages(input, title) {
    const section = document.createElement("div");
    section.innerHTML = `<h3>${title}</h3>`;

    for (let file of input.files) {
        if (!file.type.startsWith("image/")) continue;

        const image = document.createElement("img");
        image.src = URL.createObjectURL(file);
        image.style.width = "100%";
        image.style.marginTop = "12px";
        image.style.borderRadius = "10px";

        section.appendChild(image);
    }

    return section;
}

// Update both previews
function updatePreviews() {
    result.innerHTML = "<h2>Uploaded Images</h2>";

    if (answerKey.files.length > 0) {
        result.appendChild(
            showImages(answerKey, "Answer Key")
        );
    }

    if (answerSheet.files.length > 0) {
        result.appendChild(
            showImages(answerSheet, "Student Answer Sheets")
        );
    }
    function updateDocumentStatus() {
    if (savedQuestionPaper.length > 0 && savedAnswerKey.length > 0) {
        documentStatus.textContent = "Question paper and answer key saved!";
    } else if (savedQuestionPaper.length > 0) {
        documentStatus.textContent = "Question paper saved. Select the answer key.";
    } else if (savedAnswerKey.length > 0) {
        documentStatus.textContent = "Answer key saved. Select the question paper.";
    } else {
        documentStatus.textContent = "No documents saved yet.";
    }
}

questionPaper.addEventListener("change", function() {
    savedQuestionPaper = Array.from(questionPaper.files);
    updateDocumentStatus();
    saveDocuments().catch(error => console.error("Save error:", error));
});

answerKey.addEventListener("change", function() {
    savedAnswerKey = Array.from(answerKey.files);
    updatePreviews();
    updateDocumentStatus();
    saveDocuments().catch(error => console.error("Save error:", error));
});



answerSheet.addEventListener("change", updatePreviews);


// Send photographs to Flask
checkBtn.addEventListener("click", async function() {
    if (savedQuestionPaper.length === 0) {
    alert("Upload the question paper first!");
    return;
    }

    if (savedAnswerKey.length === 0) {
    alert("Upload the answer key first!");
    return;
    }

    if (answerSheet.files.length === 0) {
        alert("Upload student answer sheets!");
        return;
    }

    if (!totalMarks.value || Number(totalMarks.value) <= 0) {
        alert("Enter valid total marks!");
        return;
    }

    for (let file of savedAnswerKey) {
    formData.append("answerKey", file);
}

for (let file of savedQuestionPaper) {
    formData.append("questionPaper", file);
}

    const studentFiles = [];

for (let file of answerSheet.files) {

    if (file.name.toLowerCase().endsWith(".zip")) {

        const zip = await JSZip.loadAsync(file);

        const images = Object.values(zip.files)
            .filter(item =>
                !item.dir && /\.(jpg|jpeg|png|webp)$/i.test(item.name)
            )
            .sort((a, b) =>
                a.name.localeCompare(b.name, undefined, { numeric: true })
            );

        for (let item of images) {
            const blob = await item.async("blob");

            studentFiles.push(
                new File([blob], item.name.split("/").pop(), {
                    type: blob.type || "image/jpeg"
                })
            );
        }

    } else {
        studentFiles.push(file);
    }
}

for (let file of studentFiles) {
    formData.append("answerSheet", file);
}
    

    formData.append("totalMarks", totalMarks.value);
    formData.append("gradingMode", gradingMode.value);

    checkBtn.disabled = true;
    checkBtn.textContent = "Uploading...";

    try {
        const response = await fetch(
            "https://papercheck-backend.onrender.com/upload",
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Upload failed");
        }
        checkBtn.textContent = "Preparing documents for Gemini...";

result.innerHTML = "<h2>Preparing documents...</h2>";

const gradingPrompt = `
You are a strict but fair examination evaluator.

TOTAL MARKS: ${document.getElementById("totalMarks").value}


DOCUMENT READING INSTRUCTIONS:

The attached images are provided in this exact order:

1. Question paper pages: The first ${questionPaper.files.length} images.
2. Teacher's answer key pages: The next ${answerKey.files.length} images.
3. Student answer sheets: All remaining images, in page order.

Read ALL pages of the question paper together.
Do not ignore later pages.

Identify every question, sub-question and its maximum marks.

Next, read ALL pages of the teacher's answer key together.
Use them as the primary reference for evaluating answers.

Finally, read ALL student answer-sheet pages in order.
Match each answer to its corresponding question, even when
the answer continues onto another page.

Do not confuse question-paper or answer-key pages with
student answer sheets.

If any text is unclear, do not guess. Mark it for review.


IMPORTANT GRADING RULES:

1. Evaluate every question and sub-question separately.
2. Match answers by question number wherever possible.
3. Award marks only for information that is relevant
   and supported by the student's answer.
4. Completely unrelated or irrelevant answers receive
   ZERO marks.
5. Do not award marks simply because the student wrote
   something or used similar words.
6. Accept different wording if the meaning is correct.
7. Award partial marks for correct individual points.
8. Never award more than the maximum marks for a question.
9. Do not invent missing answers or marking criteria.
10. If handwriting or OCR makes an answer uncertain,
    use status "review" and set needs_review to true.
11. Preserve the original question numbering.
12. Treat Q1(a), Q1(b), Q1(c), etc. separately.
13. Use the teacher's answer key as the main reference.
14. For long answers, award marks according to the
    relevant factual points demonstrated by the student.
15. Do not give full marks to an answer that only
    partially addresses the question.

STATUS RULES:
- correct: Fully correct answer.
- partial: Some correct content, but incomplete.
- incorrect: Incorrect or irrelevant answer.
- review: Cannot confidently evaluate the answer.

Use the marks specified in the question paper.
Do not invent maximum marks.
The sum of maximum marks must match the paper's
total marks wherever the paper provides that information.

Return valid JSON only.
Do not use Markdown code fences.
Do not include explanations outside the JSON.

Use exactly this structure:

{
  "results": [
    {
      "question": "1",
      "part": "a",
      "marks_awarded": 2,
      "maximum_marks": 3,
      "status": "partial",
      "reason": "One important point is missing.",
      "needs_review": false
    }
  ]
}
`;


const allFiles = [
    ...questionPaper.files,
    ...answerKey.files,
    ...studentFiles
];

const images = await Promise.all(
    allFiles.map(file => {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const url = URL.createObjectURL(file);

            img.onload = () => {
                const maxSize = 1800;

                const scale = Math.min(
                    1,
                    maxSize / Math.max(img.width, img.height)
                );

                const canvas = document.createElement("canvas");

                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);

                const ctx = canvas.getContext("2d");

                ctx.drawImage(
                    img, 0, 0,
                    canvas.width, canvas.height
                );

                canvas.toBlob(blob => {
                    URL.revokeObjectURL(url);

                    if (!blob) {
                        reject(new Error("Image compression failed"));
                        return;
                    }

                    const reader = new FileReader();

                    reader.onload = () => {
                        resolve({
                            mime_type: "image/jpeg",
                            data: reader.result.split(",")[1]
                        });
                    };

                    reader.onerror = () => reject(reader.error);

                    reader.readAsDataURL(blob);

                }, "image/jpeg", 0.82);
            };

            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error("Could not load image"));
            };

            img.src = url;
        });
    })
);



                    
            

const gradingResponse = await fetch(
    "https://papercheck-backend.onrender.com/ask-gemini",
    {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            prompt: gradingPrompt,
            images: images
        })
    }
);
 const gradingData = await gradingResponse.json();

if (!gradingResponse.ok) {
    throw new Error(
        gradingData.error || "Grading failed"
    );
}

const cleanAnswer = gradingData.answer
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

const gradingResult = JSON.parse(cleanAnswer);

const totalAwarded = gradingResult.results.reduce(
    (sum, item) => sum + (Number(item.marks_awarded) || 0),
    0
);

const totalPossible = gradingResult.results.reduce(
    (sum, item) => sum + (Number(item.maximum_marks) || 0),
    0
);

gradingResult.total_awarded = totalAwarded;
gradingResult.total_possible = totalPossible;

result.innerHTML = "";

const marksHeading = document.createElement("h2");
marksHeading.textContent =
    "Final Marks: " + totalAwarded + "/" + totalPossible;

result.appendChild(marksHeading);

const resultsHeading = document.createElement("h3");
resultsHeading.textContent = "Question-wise Results";

result.appendChild(resultsHeading);

const resultsOutput = document.createElement("pre");

resultsOutput.style.whiteSpace = "pre-wrap";

resultsOutput.textContent = gradingResult.results.map(item =>
    item.question +
    (item.part ? item.part : "") +
    ": " + item.marks_awarded +
    "/" + item.maximum_marks +
    " - " + item.status +
    "\n" + item.reason
).join("\n\n");

result.appendChild(resultsOutput);
const answerPhotos = document.getElementById("answerPhotos");

answerPhotos.innerHTML = "";

const studentPages = studentFiles;

Array.from(studentPages).forEach((file, index) => {
    const image = document.createElement("img");

    image.src = URL.createObjectURL(file);
    image.alt = "Student answer sheet page " + (index + 1);

    image.style.maxWidth = "100%";
    image.style.height = "auto";
    image.style.marginBottom = "15px";
    image.style.borderRadius = "8px";

    const heading = document.createElement("h3");
    heading.textContent = "Page " + (index + 1);

    answerPhotos.appendChild(heading);
    answerPhotos.appendChild(image);
});
    } catch (error) {
        alert("Processing error: " + error.message);
    } finally {
        checkBtn.disabled = false;
        checkBtn.textContent = "Check Answers";
    }

});
window.addEventListener("load", function() {
    if (typeof Tesseract !== "undefined") {
        alert("OCR engine loaded successfully!");
    } else {
        alert("OCR engine failed to load.");
    }
});
