0
const answerKey = document.getElementById("answerKey");
const questionPaper = document.getElementById("questionPaper");
const answerSheet = document.getElementById("answerSheet");
const totalMarks = document.getElementById("totalMarks");
const gradingMode = document.getElementById("gradingMode");
const checkBtn = document.getElementById("checkBtn");
const result = document.getElementById("result");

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
}

answerKey.addEventListener("change", updatePreviews);
answerSheet.addEventListener("change", updatePreviews);


// Send photographs to Flask
checkBtn.addEventListener("click", async function() {
    if (questionPaper.files.length === 0) {
    alert("Upload the question paper first!");
    return;
}

    if (answerKey.files.length === 0) {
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

    const formData = new FormData();

    formData.append("answerKey", answerKey.files[0]);
    formData.append("questionPaper", questionPaper.files[0]);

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
            "http://127.0.0.1:5000/upload",
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Upload failed");
        }
        checkBtn.textContent = "Reading question paper...";

const questionText = await Tesseract.recognize(
    questionPaper.files[0],
    "eng"
);

checkBtn.textContent = "Reading answer key...";

const keyText = await Tesseract.recognize(
    answerKey.files[0],
    "eng"
);

let studentText = "";

for (let i = 0; i < studentFiles.length; i++) {
    checkBtn.textContent =
        `Reading student page ${i + 1}...`;

    const page = await Tesseract.recognize(
        studentFiles[i],
        "eng"
    );

    studentText +=
        `\n--- Page ${i + 1} ---\n` +
        page.data.text;
}
    result.innerHTML = "<h2>OCR Extraction Complete</h2>";

function showText(title, text) {
    const heading = document.createElement("h3");
    heading.textContent = title;

    const output = document.createElement("pre");
    output.style.whiteSpace = "pre-wrap";
    output.textContent = text;

    result.appendChild(heading);
    result.appendChild(output);
}

showText("Question Paper", questionText.data.text);
showText("Answer Key", keyText.data.text);
showText("Student Answers", studentText);

const gradingPrompt = `
You are a strict but fair examination evaluator.

TOTAL MARKS: ${document.getElementById("totalMarks").value}

QUESTION PAPER:
${questionText.data.text}

TEACHER'S ANSWER KEY:
${keyText.data.text}

STUDENT'S ANSWERS:
${studentText}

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


const gradingResponse = await fetch(
    "http://127.0.0.1:5000/ask-gemini",
    {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            prompt: gradingPrompt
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

showText(
    "Final Marks",
    totalAwarded + "/" + totalPossible
);showText(
    "Question-wise Results",
    gradingResult.results.map(item =>
        item.question +
        (item.part ? item.part : "") +
        ": " + item.marks_awarded +
        "/" + item.maximum_marks +
        " - " + item.status +
        "\n" + item.reason
    ).join("\n\n")
);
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
document.getElementById("testGemini").addEventListener("click", async function() {

    const output = document.getElementById("geminiResult");

    output.textContent = "Connecting to Gemini...";

    try {
        const response = await fetch(
            "http://127.0.0.1:5000/ask-gemini",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    prompt: `
You are an exam evaluator.

Question: What is photosynthesis?
Maximum marks: 3

Answer key:
Photosynthesis is the process by which green plants use sunlight,
carbon dioxide and water to produce glucose and oxygen.

Student answer:
Plants make their food using sunlight.

Evaluate the student's answer.

Award partial marks fairly.

Return valid JSON only.
Do not use Markdown or code fences.
Do not write anything before or after the JSON object.
{
  "marks_awarded": 0,
  "maximum_marks": 3,
  "reason": "Explain the marking briefly",
  "needs_review": false
}
`
            })
        });
          
        



        const data = await response.json();

        if (!response.ok) {
    throw new Error(data.error || "Gemini request failed");
}

const grade = JSON.parse(data.answer);

output.textContent =
    "Marks: " + grade.marks_awarded + "/" + grade.maximum_marks +
    "\nReason: " + grade.reason +
    "\nNeeds review: " + grade.needs_review;
        

    } catch (error) {
        output.textContent = "Error: " + error.message;
    }

});




