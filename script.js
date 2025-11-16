// Application state
let state = {
    currentView: 'vocabList',
    selectedLessons: new Set(),
    currentMode: 'chinese',
    currentCardIndex: 0,
    currentDeck: [],
    vocabularyData: [],
    showMeanings: false,
    quizState: {
        currentQuestion: 0,
        score: 0,
        totalQuestions: 0,
        questions: [],
        selectedOption: null,
        answered: false
    }
};

// DOM elements
const views = {
    vocabList: document.getElementById('vocabListView'),
    flashcard: document.getElementById('flashcardView'),
    quiz: document.getElementById('quizView')
};

const modeButtons = {
    vocabList: document.getElementById('vocabListBtn'),
    flashcard: document.getElementById('flashcardBtn'),
    quiz: document.getElementById('quizBtn')
};

// Initialize the application
async function init() {
    showLoading(true);
    try {
        await loadCSVData();
        renderLessonLists();
        setupEventListeners();
        showView('vocabList');
        showLoading(false);
    } catch (error) {
        console.error('Initialization error:', error);
        showError('Failed to load vocabulary data. Please check the console for details.');
        showLoading(false);
    }
}

// Load CSV data using PapaParse
async function loadCSVData() {
    return new Promise((resolve, reject) => {
        console.log('Starting CSV load...');

        Papa.parse('cj_vocab.csv', {
            download: true,
            header: true,
            delimiter: ',',
            skipEmptyLines: true,
            complete: function (results) {
                console.log('CSV parsing completed');
                console.log('Raw results:', results);

                if (results.errors.length > 0) {
                    console.error('CSV parsing errors:', results.errors);
                    reject(new Error('CSV parsing failed: ' + results.errors[0].message));
                    return;
                }

                if (results.data.length === 0) {
                    console.error('No data found in CSV file');
                    reject(new Error('No data found in CSV file'));
                    return;
                }

                // Log the first few rows to verify parsing
                console.log('First 3 rows of parsed data:');
                for (let i = 0; i < Math.min(3, results.data.length); i++) {
                    console.log(`Row ${i}:`, results.data[i]);
                }

                processCSVData(results.data, resolve, reject);
            },
            error: function (error) {
                console.error('Error loading CSV:', error);
                reject(new Error(`Failed to load CSV file: ${error.message}`));
            }
        });
    });
}

function processCSVData(data, resolve, reject) {
    try {
        // Filter out empty rows and map to our format
        state.vocabularyData = data
            .filter(row => row.id && row.課程)
            .map(row => {
                console.log('Processing row:', row);

                return {
                    id: parseInt(row.id),
                    lesson: row.課程,
                    chinese: row.生詞,
                    pinyin: row.漢拼,
                    english: row.英譯,
                    vietnamese: row.越譯,
                    burmese: row.緬譯,
                    notes: row.備註
                };
            });

        console.log('Final processed vocabulary data:', state.vocabularyData);

        if (state.vocabularyData.length === 0) {
            reject(new Error('No valid vocabulary data found after processing'));
            return;
        }

        console.log(`Successfully loaded ${state.vocabularyData.length} vocabulary items`);
        resolve();
    } catch (error) {
        console.error('Error processing CSV data:', error);
        reject(error);
    }
}

// Show/hide loading indicator
function showLoading(show) {
    document.getElementById('loadingIndicator').style.display = show ? 'block' : 'none';
}

// Show error message
function showError(message) {
    const existingError = document.querySelector('.error-message');
    if (existingError) {
        existingError.remove();
    }

    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.innerHTML = `
        <strong>Error:</strong> ${message}
        <br><small>Check the browser console (F12) for detailed error information.</small>
    `;
    document.querySelector('.container').insertBefore(errorDiv, document.querySelector('.mode-selection'));
}

// Render lesson lists for all views
function renderLessonLists() {
    if (state.vocabularyData.length === 0) {
        showError('No vocabulary data available. Please check if cj_vocab.csv is accessible.');
        return;
    }

    const lessonContainers = [
        { id: 'vocabLessonList', type: 'vocab' },
        { id: 'flashcardLessonList', type: 'flashcard' },
        { id: 'quizLessonList', type: 'quiz' }
    ];

    lessonContainers.forEach(container => {
        const element = document.getElementById(container.id);
        if (element) {
            element.innerHTML = generateLessonListHTML();
        }
    });
}

// Generate HTML for lesson list
function generateLessonListHTML() {
    if (state.vocabularyData.length === 0) {
        return '<div class="error-message">No vocabulary data available</div>';
    }

    const lessons = [...new Set(state.vocabularyData.map(item => {
        const lessonParts = item.lesson.split('-');
        return lessonParts[0];
    }))].sort((a, b) => parseInt(a) - parseInt(b));

    let html = '';

    lessons.forEach(lesson => {
        const subLessons = [...new Set(state.vocabularyData
            .filter(item => item.lesson.startsWith(lesson + '-'))
            .map(item => item.lesson)
        )].sort((a, b) => {
            const aParts = a.split('-').map(Number);
            const bParts = b.split('-').map(Number);
            return aParts[0] - bParts[0] || aParts[1] - bParts[1];
        });

        html += `
            <div class="lesson-group">
                <div class="lesson-main">Lesson ${lesson}</div>
                <div class="sub-lessons">
                    ${subLessons.map(subLesson => `
                        <div class="sub-lesson-item" data-lesson="${subLesson}">
                            ${subLesson}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    });

    return html;
}

// Set up event listeners
function setupEventListeners() {
    // Mode selection
    modeButtons.vocabList.addEventListener('click', () => showView('vocabList'));
    modeButtons.flashcard.addEventListener('click', () => showView('flashcard'));
    modeButtons.quiz.addEventListener('click', () => showView('quiz'));

    // Lesson selection (delegated)
    document.addEventListener('click', (e) => {
        const subLessonItem = e.target.closest('.sub-lesson-item');
        if (subLessonItem) {
            const lesson = subLessonItem.dataset.lesson;
            toggleLessonSelection(lesson, subLessonItem);
        }
    });

    // Vocabulary list
    document.getElementById('showVocabBtn').addEventListener('click', showVocabularyList);

    // Flashcards
    document.getElementById('modeChinese').addEventListener('click', () => setFlashcardMode('chinese'));
    document.getElementById('modeTranslations').addEventListener('click', () => setFlashcardMode('translations'));
    document.getElementById('startFlashcardsBtn').addEventListener('click', startFlashcards);
    document.getElementById('prevBtn').addEventListener('click', showPreviousCard);
    document.getElementById('nextBtn').addEventListener('click', showNextCard);

    // Quiz
    document.getElementById('startQuizBtn').addEventListener('click', startQuiz);
    document.getElementById('submitAnswerBtn').addEventListener('click', submitAnswer);
    document.getElementById('nextQuestionBtn').addEventListener('click', nextQuestion);
    document.getElementById('restartQuizBtn').addEventListener('click', restartQuiz);

    // Keyboard navigation
    document.addEventListener('keydown', handleKeyPress);
}

// Show specific view
function showView(viewName) {
    // Hide all views
    Object.values(views).forEach(view => {
        if (view) view.style.display = 'none';
    });

    // Remove active class from all mode buttons
    Object.values(modeButtons).forEach(btn => {
        if (btn) btn.classList.remove('active');
    });

    // Show selected view and activate button
    if (views[viewName]) {
        views[viewName].style.display = 'block';
    }
    if (modeButtons[viewName]) {
        modeButtons[viewName].classList.add('active');
    }

    // Clear selections when switching views
    state.selectedLessons.clear();
    document.querySelectorAll('.sub-lesson-item.selected').forEach(item => {
        item.classList.remove('selected');
    });

    // Reset any active practice sessions
    if (viewName !== 'flashcard') {
        const flashcardContainer = document.getElementById('flashcardContainer');
        if (flashcardContainer) flashcardContainer.style.display = 'none';
    }
    if (viewName !== 'quiz') {
        const quizContainer = document.getElementById('quizContainer');
        if (quizContainer) quizContainer.style.display = 'none';
    }
}

// Toggle lesson selection
function toggleLessonSelection(lesson, element) {
    if (state.selectedLessons.has(lesson)) {
        state.selectedLessons.delete(lesson);
        element.classList.remove('selected');
    } else {
        state.selectedLessons.add(lesson);
        element.classList.add('selected');
    }
}

// Show vocabulary list
function showVocabularyList() {
    if (state.selectedLessons.size === 0) {
        alert('Please select at least one lesson');
        return;
    }

    const selectedVocab = state.vocabularyData.filter(item =>
        state.selectedLessons.has(item.lesson)
    );

    const tableBody = document.getElementById('vocabTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    selectedVocab.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${item.chinese}</strong></td>
            <td>${item.pinyin}</td>
            <td>${item.english}</td>
            <td>${item.vietnamese}</td>
            <td>${item.burmese}</td>
        `;
        tableBody.appendChild(row);
    });

    const vocabTableContainer = document.getElementById('vocabTableContainer');
    if (vocabTableContainer) {
        vocabTableContainer.style.display = 'block';
    }
}

// Flashcard functions
function setFlashcardMode(mode) {
    state.currentMode = mode;
    const modeChineseBtn = document.getElementById('modeChinese');
    const modeTranslationsBtn = document.getElementById('modeTranslations');

    if (modeChineseBtn) modeChineseBtn.classList.toggle('active', mode === 'chinese');
    if (modeTranslationsBtn) modeTranslationsBtn.classList.toggle('active', mode === 'translations');
}

function startFlashcards() {
    if (state.selectedLessons.size === 0) {
        alert('Please select at least one lesson');
        return;
    }

    state.currentDeck = state.vocabularyData.filter(item =>
        state.selectedLessons.has(item.lesson)
    );

    if (state.currentDeck.length === 0) {
        alert('No vocabulary found for selected lessons');
        return;
    }

    state.currentCardIndex = 0;
    state.showMeanings = false;
    const flashcardContainer = document.getElementById('flashcardContainer');
    if (flashcardContainer) {
        flashcardContainer.style.display = 'block';
    }
    showCurrentCard();
}

function showCurrentCard() {
    if (state.currentDeck.length === 0) return;

    const card = state.currentDeck[state.currentCardIndex];
    const flashcard = document.getElementById('flashcard');
    if (flashcard) {
        flashcard.classList.remove('flipped');
    }

    state.showMeanings = false;

    const progress = document.getElementById('progress');
    if (progress) {
        progress.textContent = `Card ${state.currentCardIndex + 1} of ${state.currentDeck.length}`;
    }

    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    if (prevBtn) prevBtn.disabled = state.currentCardIndex === 0;
    if (nextBtn) nextBtn.disabled = state.currentCardIndex === state.currentDeck.length - 1;

    const frontContent = document.getElementById('frontContent');
    const backContent = document.getElementById('backContent');

    if (!frontContent || !backContent) return;

    if (state.currentMode === 'chinese') {
        // Front: Only Chinese character
        frontContent.innerHTML = `
            <div class="card-content">
                <div class="chinese">${card.chinese}</div>
            </div>
        `;

        // Back: Pinyin + Show Meanings button + Meanings (hidden initially)
        backContent.innerHTML = `
            <div class="card-content">
                <div class="pinyin-large">${card.pinyin}</div>
                <button class="show-meanings-btn" id="showMeaningsBtn">Show Meanings</button>
                <div class="meanings-container" id="meaningsContainer" style="display: none;">
                    <div class="meaning-box">
                        <div class="meaning-item"><span class="meaning-label">English:</span> ${card.english}</div>
                        <div class="meaning-item"><span class="meaning-label">Vietnamese:</span> ${card.vietnamese}</div>
                        <div class="meaning-item"><span class="meaning-label">Burmese:</span> ${card.burmese}</div>
                    </div>
                </div>
            </div>
        `;

        // Add event listener for the show meanings button
        setTimeout(() => {
            const showMeaningsBtn = document.getElementById('showMeaningsBtn');
            const meaningsContainer = document.getElementById('meaningsContainer');
            if (showMeaningsBtn) {
                showMeaningsBtn.onclick = function (e) {
                    e.stopPropagation();
                    state.showMeanings = !state.showMeanings;
                    if (meaningsContainer) {
                        meaningsContainer.style.display = state.showMeanings ? 'block' : 'none';
                        showMeaningsBtn.textContent = state.showMeanings ? 'Hide Meanings' : 'Show Meanings';
                    }
                };
            }
        }, 100);

    } else {
        // Meaning → Chinese mode
        frontContent.innerHTML = `
            <div class="meaning-box">
                <div class="meaning-item"><span class="meaning-label">Pinyin:</span> ${card.pinyin}</div>
                <div class="meaning-item"><span class="meaning-label">English:</span> ${card.english}</div>
                <div class="meaning-item"><span class="meaning-label">Vietnamese:</span> ${card.vietnamese}</div>
                <div class="meaning-item"><span class="meaning-label">Burmese:</span> ${card.burmese}</div>
            </div>
        `;
        backContent.innerHTML = `
            <div class="card-content">
                <div class="chinese">${card.chinese}</div>
            </div>
        `;
    }

    // Re-attach flip card event listener
    const newFlashcard = document.getElementById('flashcard');
    if (newFlashcard) {
        newFlashcard.onclick = flipCard;
    }
}

function flipCard() {
    const flashcard = document.getElementById('flashcard');
    if (flashcard) {
        flashcard.classList.toggle('flipped');
        if (!flashcard.classList.contains('flipped')) {
            state.showMeanings = false;
        }
    }
}

function showPreviousCard() {
    if (state.currentCardIndex > 0) {
        state.currentCardIndex--;
        state.showMeanings = false;
        showCurrentCard();
    }
}

function showNextCard() {
    if (state.currentCardIndex < state.currentDeck.length - 1) {
        state.currentCardIndex++;
        state.showMeanings = false;
        showCurrentCard();
    }
}

// Quiz functions
function startQuiz() {
    if (state.selectedLessons.size === 0) {
        alert('Please select at least one lesson');
        return;
    }

    const selectedVocab = state.vocabularyData.filter(item =>
        state.selectedLessons.has(item.lesson)
    );

    if (selectedVocab.length < 4) {
        alert('Need at least 4 vocabulary items for the quiz');
        return;
    }

    const questionCount = parseInt(document.getElementById('questionCount').value);
    state.quizState.questions = generateQuizQuestions(selectedVocab, questionCount);
    state.quizState.currentQuestion = 0;
    state.quizState.score = 0;
    state.quizState.totalQuestions = state.quizState.questions.length;

    const quizContainer = document.getElementById('quizContainer');
    if (quizContainer) {
        quizContainer.style.display = 'block';
        document.getElementById('quizResults').style.display = 'none';
        document.querySelector('.question-container').style.display = 'block';
        document.querySelector('.quiz-controls').style.display = 'flex';
    }
    showCurrentQuestion();
}

// ------------------ generateQuizQuestions (fixed) ------------------
function generateQuizQuestions(vocabulary, count) {
    const questions = [];
    const usedIndices = new Set();

    const makeCombined = (item) => {
        // ensure safe strings even if some translations are missing
        const en = item.english || '';
        const vi = item.vietnamese || '';
        const my = item.burmese || '';
        return `${en}  |  ${vi}  |  ${my}`;
    };

    while (questions.length < count && questions.length < vocabulary.length) {
        const questionIndex = Math.floor(Math.random() * vocabulary.length);
        if (usedIndices.has(questionIndex)) continue;

        usedIndices.add(questionIndex);
        const correctItem = vocabulary[questionIndex];

        // Get 3 random wrong answers
        const wrongAnswers = [];
        const wrongIndices = new Set();

        while (wrongAnswers.length < 3) {
            const wrongIndex = Math.floor(Math.random() * vocabulary.length);
            if (wrongIndex !== questionIndex && !wrongIndices.has(wrongIndex)) {
                wrongIndices.add(wrongIndex);
                wrongAnswers.push(vocabulary[wrongIndex]);
            }
        }

        // Determine question type (50% chance for each)
        const questionType = Math.random() > 0.5 ? 'chinese' : 'meaning';

        if (questionType === 'chinese') {
            // Options are combined strings: "English  |  Vietnamese  |  Burmese"
            const correctCombined = makeCombined(correctItem);
            const optionStrings = [
                correctCombined,
                makeCombined(wrongAnswers[0]),
                makeCombined(wrongAnswers[1]),
                makeCombined(wrongAnswers[2])
            ];

            questions.push({
                type: 'chinese',
                question: `${correctItem.chinese}`,
                // store exact option string as correctAnswer
                correctAnswer: correctCombined,
                options: shuffleArray(optionStrings),
                vocabulary: correctItem
            });
        } else {
            // meaning -> chinese (options are Chinese words)
            const optionChars = [
                correctItem.chinese,
                wrongAnswers[0].chinese,
                wrongAnswers[1].chinese,
                wrongAnswers[2].chinese
            ];
            questions.push({
                type: 'meaning',
                question: `${correctItem.english}  |  ${correctItem.vietnamese}  |  ${correctItem.burmese}"?`,
                correctAnswer: correctItem.chinese,
                options: shuffleArray(optionChars),
                vocabulary: correctItem
            });
        }
    }

    return questions;
}


function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// ------------------ showCurrentQuestion (small score tweak) ------------------
function showCurrentQuestion() {
    const question = state.quizState.questions[state.quizState.currentQuestion];
    state.quizState.selectedOption = null;
    state.quizState.answered = false;

    const questionText = document.getElementById('questionText');
    const quizProgress = document.getElementById('quizProgress');
    const quizScore = document.getElementById('quizScore');

    if (questionText) questionText.textContent = question.question;
    if (quizProgress) {
        quizProgress.textContent = `Question ${state.quizState.currentQuestion + 1} of ${state.quizState.totalQuestions}`;
    }
    if (quizScore) {
        // show score out of totalQuestions for clarity
        quizScore.textContent = `Score: ${state.quizState.score}/${state.quizState.totalQuestions}`;
    }

    const optionsContainer = document.getElementById('optionsContainer');
    if (!optionsContainer) return;

    optionsContainer.innerHTML = '';

    question.options.forEach((option, index) => {
        const optionElement = document.createElement('div');
        optionElement.className = 'option';
        optionElement.textContent = option;
        optionElement.dataset.index = index;
        optionElement.addEventListener('click', () => selectOption(optionElement));
        optionsContainer.appendChild(optionElement);
    });

    const submitBtn = document.getElementById('submitAnswerBtn');
    const nextBtn = document.getElementById('nextQuestionBtn');

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.style.display = 'block';
    }
    if (nextBtn) {
        nextBtn.style.display = 'none';
    }
}

function selectOption(optionElement) {
    if (state.quizState.answered) return;

    // Remove selection from all options
    document.querySelectorAll('.option').forEach(opt => {
        opt.classList.remove('selected');
    });

    // Select clicked option
    optionElement.classList.add('selected');
    state.quizState.selectedOption = parseInt(optionElement.dataset.index);

    const submitBtn = document.getElementById('submitAnswerBtn');
    if (submitBtn) {
        submitBtn.disabled = false;
    }
}

function submitAnswer() {
    if (state.quizState.selectedOption === null || state.quizState.answered) return;

    const question = state.quizState.questions[state.quizState.currentQuestion];
    const selectedOption = question.options[state.quizState.selectedOption];

    // Compare trimmed strings to avoid whitespace mismatch
    const isCorrect = String(selectedOption).trim() === String(question.correctAnswer).trim();

    // Mark correct/incorrect answers
    document.querySelectorAll('.option').forEach(option => {
        // compare textContent trimmed
        if (option.textContent.trim() === String(question.correctAnswer).trim()) {
            option.classList.add('correct');
        } else if (option.textContent.trim() === String(selectedOption).trim() && !isCorrect) {
            option.classList.add('incorrect');
        }
    });

    if (isCorrect) {
        state.quizState.score++;
    }

    state.quizState.answered = true;

    const submitBtn = document.getElementById('submitAnswerBtn');
    const nextBtn = document.getElementById('nextQuestionBtn');
    const quizScore = document.getElementById('quizScore');

    if (submitBtn) submitBtn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'block';
    if (quizScore) {
        quizScore.textContent = `Score: ${state.quizState.score}/${state.quizState.totalQuestions}`;
    }
}


function nextQuestion() {
    state.quizState.currentQuestion++;

    if (state.quizState.currentQuestion < state.quizState.totalQuestions) {
        showCurrentQuestion();
    } else {
        showQuizResults();
    }
}

function showQuizResults() {
    const score = state.quizState.score;
    const total = state.quizState.totalQuestions;
    const percentage = Math.round((score / total) * 100);

    const finalScore = document.getElementById('finalScore');
    const questionContainer = document.querySelector('.question-container');
    const quizControls = document.querySelector('.quiz-controls');
    const quizResults = document.getElementById('quizResults');

    if (finalScore) finalScore.textContent = `${score}/${total} (${percentage}%)`;
    if (questionContainer) questionContainer.style.display = 'none';
    if (quizControls) quizControls.style.display = 'none';
    if (quizResults) quizResults.style.display = 'block';
}

function restartQuiz() {
    const quizResults = document.getElementById('quizResults');
    const questionContainer = document.querySelector('.question-container');
    const quizControls = document.querySelector('.quiz-controls');
    const quizContainer = document.getElementById('quizContainer');

    if (quizResults) quizResults.style.display = 'none';
    if (questionContainer) questionContainer.style.display = 'block';
    if (quizControls) quizControls.style.display = 'flex';
    if (quizContainer) quizContainer.style.display = 'none';

    // Reset quiz state
    state.quizState.currentQuestion = 0;
    state.quizState.score = 0;
    state.quizState.selectedOption = null;
    state.quizState.answered = false;
}

// Keyboard navigation
function handleKeyPress(e) {
    if (state.currentView === 'flashcard') {
        const flashcardContainer = document.getElementById('flashcardContainer');
        if (flashcardContainer && flashcardContainer.style.display === 'block') {
            switch (e.key) {
                case 'ArrowLeft':
                    e.preventDefault();
                    const prevBtn = document.getElementById('prevBtn');
                    if (prevBtn && !prevBtn.disabled) showPreviousCard();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    const nextBtn = document.getElementById('nextBtn');
                    if (nextBtn && !nextBtn.disabled) showNextCard();
                    break;
                case ' ':
                case 'Enter':
                    e.preventDefault();
                    flipCard();
                    break;
            }
        }
    }

    // Also handle quiz navigation
    if (state.currentView === 'quiz') {
        const quizContainer = document.getElementById('quizContainer');
        if (quizContainer && quizContainer.style.display === 'block') {
            switch (e.key) {
                case '1':
                case '2':
                case '3':
                case '4':
                    if (!state.quizState.answered) {
                        const optionIndex = parseInt(e.key) - 1;
                        const options = document.querySelectorAll('.option');
                        if (options[optionIndex]) {
                            selectOption(options[optionIndex]);
                        }
                    }
                    break;
                case 'Enter':
                    if (state.quizState.answered && document.getElementById('nextQuestionBtn').style.display === 'block') {
                        nextQuestion();
                    } else if (!state.quizState.answered && !document.getElementById('submitAnswerBtn').disabled) {
                        submitAnswer();
                    }
                    break;
            }
        }
    }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', init);