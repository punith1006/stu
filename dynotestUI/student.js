// Student Dashboard JavaScript

// Make userId accessible globally - will be set on page load
let userId = null;
let currentAssessment = null;
let currentPractice = null;
let currentQuestionIndex = 0;
let selectedAnswer = null;
let selectedDifficulty = null;

// CLIENT_ID is defined in api.js - we can access it via API.CLIENT_ID if needed
// For now, we'll use the API class methods which already use the correct CLIENT_ID

// Initialize userId when DOM is ready
if (typeof window !== 'undefined') {
    userId = localStorage.getItem('studentUserId');
    // Make it globally accessible
    window.studentUserId = userId;
    // Note: All functions are registered at the end of the file after they are defined
    // Function declarations are hoisted, so they'll be available when registered
}

// Dashboard
async function loadDashboard() {
    if (!userId) {
        userId = localStorage.getItem('studentUserId') || window.studentUserId;
    }
    if (!userId) {
        showAlert('User ID not found. Please login again.', 'error');
        return;
    }
    showLoading();
    try {
        const [user, assessments, practice, upcoming] = await Promise.all([
            API.getUser(userId),
            API.getUserAssessments(userId),
            API.getUserPractice(userId),
            API.getUserUpcoming(userId)
        ]);

        const stats = document.getElementById('dashboardStats');
        stats.innerHTML = `
            <div class="stat-card">
                <div class="stat-value">${assessments?.length || 0}</div>
                <div class="stat-label">Assessments</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${practice?.length || 0}</div>
                <div class="stat-label">Practice Sessions</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${upcoming?.length || 0}</div>
                <div class="stat-label">Upcoming Reviews</div>
            </div>
        `;
    } catch (error) {
        showAlert('Failed to load dashboard: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// Assessments
async function loadAssessments() {
    if (!userId) {
        userId = localStorage.getItem('studentUserId') || window.studentUserId;
    }
    if (!userId) {
        showAlert('User ID not found. Please login again.', 'error');
        return;
    }
    showLoading();
    try {
        const assessments = await API.getUserAssessments(userId);
        console.log('Assessments response:', assessments);
        const list = document.getElementById('assessmentsList');
        if (!list) {
            console.error('Assessments list element not found');
            showAlert('Page element not found. Please refresh the page.', 'error');
            hideLoading();
            return;
        }
        list.innerHTML = '';

        if (assessments && Array.isArray(assessments) && assessments.length > 0) {
            const active = assessments.filter(a => a.status !== 'Finished');
            const completed = assessments.filter(a => a.status === 'Finished');

            if (active.length > 0) {
                list.innerHTML += '<h2 style="margin-bottom: 16px; color: var(--gold);">Active Assessments</h2>';
                active.forEach(assessment => {
                    const card = document.createElement('div');
                    card.className = 'card';
                    card.innerHTML = `
                        <div class="flex-between">
                            <div>
                                <h3 style="margin-bottom: 8px; color: var(--gold);">${assessment.bank}</h3>
                                <p style="color: var(--text-gray); margin-bottom: 4px;">Status: <span class="badge badge-warning">${assessment.status}</span></p>
                                <p style="color: var(--text-gray);">Dynamic: ${assessment.dynamic ? 'Yes' : 'No'}</p>
                            </div>
                            <button class="btn btn-primary" onclick="startAssessment('${assessment._id.replace(/'/g, "\\'")}')">Start</button>
                        </div>
                    `;
                    list.appendChild(card);
                });
            }

            if (completed.length > 0) {
                list.innerHTML += '<h2 style="margin: 32px 0 16px 0; color: var(--gold);">Completed Assessments</h2>';
                completed.forEach(assessment => {
                    const card = document.createElement('div');
                    card.className = 'card';
                    card.innerHTML = `
                        <div class="flex-between">
                            <div>
                                <h3 style="margin-bottom: 8px; color: var(--gold);">${assessment.bank}</h3>
                                <p style="color: var(--text-gray); margin-bottom: 4px;">Score: ${assessment.total_score || 0} / ${assessment.max_score || 0}</p>
                                ${assessment.performance_score ? `<p style="color: var(--text-gray); margin-bottom: 4px;">Performance: ${assessment.performance_score.toFixed(2)}%</p>` : ''}
                                <p style="color: var(--text-gray);">Time: ${formatDuration(assessment.time_taken)}</p>
                            </div>
                            <button class="btn btn-secondary" onclick="viewAssessmentResults('${assessment._id.replace(/'/g, "\\'")}')">View Results</button>
                        </div>
                    `;
                    list.appendChild(card);
                });
            }

            if (active.length === 0 && completed.length === 0) {
                list.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No assessments available</p></div>';
            }
        } else {
            list.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No assessments available</p></div>';
        }
    } catch (error) {
        showAlert('Failed to load assessments: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

async function startAssessment(sessionId) {
    showLoading();
    try {
        currentAssessment = { id: sessionId, questions: [], answers: [], isDynamic: false, currentIndex: 0 };
        
        // Start the assessment
        const result = await API.startAssessment(sessionId, false);
        
        if (Array.isArray(result)) {
            // Static assessment - all questions at once
            currentAssessment.questions = result;
            currentAssessment.isDynamic = false;
            showStaticAssessment();
        } else {
            // Dynamic assessment - one question at a time
            currentAssessment.questions = [result];
            currentAssessment.isDynamic = true;
            showDynamicAssessment(result);
        }
        
        // Switch to assessment page
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('takeAssessment').classList.add('active');
    } catch (error) {
        showAlert('Failed to start assessment: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showStaticAssessment() {
    const content = document.getElementById('assessmentContent');
    content.innerHTML = `
        <div class="assessment-progress">
            <div class="flex-between">
                <span>Progress: ${currentAssessment.answers.length} / ${currentAssessment.questions.length}</span>
                <span>Question ${currentAssessment.currentIndex + 1} of ${currentAssessment.questions.length}</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${((currentAssessment.currentIndex + 1) / currentAssessment.questions.length) * 100}%"></div>
            </div>
        </div>
        <div class="question-container">
            <div class="question-text">${currentAssessment.questions[currentAssessment.currentIndex].question_content}</div>
            <div class="options-grid">
                ${Object.entries(currentAssessment.questions[currentAssessment.currentIndex].question_options || {}).map(([key, value]) => `
                    <div class="option-button" onclick="selectAnswer('${key.replace(/'/g, "\\'")}', this)">
                        <span class="option-label">${key.toUpperCase()}</span>${(value || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}
                    </div>
                `).join('')}
            </div>
            <div style="text-align: center; margin-top: 24px;">
                <button class="btn btn-primary" onclick="nextStaticQuestion()" ${selectedAnswer ? '' : 'disabled'}>Next</button>
            </div>
        </div>
    `;
    selectedAnswer = null;
}

function selectAnswer(answer, element) {
    selectedAnswer = answer;
    document.querySelectorAll('.option-button').forEach(btn => btn.classList.remove('selected'));
    if (element) {
        element.classList.add('selected');
    } else if (event && event.target) {
        event.target.classList.add('selected');
    }
    // Enable the next/submit button (works for both static and dynamic assessments)
    const nextBtn = document.querySelector('button[onclick*="nextStaticQuestion"], button[onclick*="nextDynamicQuestion"]');
    if (nextBtn) nextBtn.disabled = false;
}

function nextStaticQuestion() {
    if (!selectedAnswer) return;
    
    currentAssessment.answers.push({
        questionid: currentAssessment.questions[currentAssessment.currentIndex]._id,
        option: selectedAnswer
    });
    
    currentAssessment.currentIndex++;
    
    if (currentAssessment.currentIndex >= currentAssessment.questions.length) {
        submitStaticAssessment();
    } else {
        showStaticAssessment();
    }
}

async function submitStaticAssessment() {
    showLoading();
    try {
        const results = await API.submitAssessment(currentAssessment.id, currentAssessment.answers);
        showAssessmentResults(results);
    } catch (error) {
        showAlert('Failed to submit assessment: ' + error.message, 'error');
        hideLoading();
    }
}

function showDynamicAssessment(question) {
    const content = document.getElementById('assessmentContent');
    content.innerHTML = `
        <div class="assessment-progress">
            <div class="flex-between">
                <span>Dynamic Assessment</span>
                <span>Question ${currentAssessment.answers.length + 1}</span>
            </div>
        </div>
        <div class="question-container">
            <div class="question-text">${question.question_content}</div>
            <div class="options-grid">
                ${Object.entries(question.question_options || {}).map(([key, value]) => `
                    <div class="option-button" onclick="selectAnswer('${key.replace(/'/g, "\\'")}', this)">
                        <span class="option-label">${key.toUpperCase()}</span>${(value || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}
                    </div>
                `).join('')}
            </div>
            <div style="text-align: center; margin-top: 24px;">
                <button class="btn btn-primary" onclick="nextDynamicQuestion()" ${selectedAnswer ? '' : 'disabled'}>Submit Answer</button>
            </div>
        </div>
    `;
    selectedAnswer = null;
}

async function nextDynamicQuestion() {
    if (!selectedAnswer) return;
    
    showLoading();
    try {
        const result = await API.nextAssessmentQuestion(currentAssessment.id, {
            question_id: currentAssessment.questions[0]._id,
            answer_selection: selectedAnswer
        });
        
        currentAssessment.answers.push({
            questionid: currentAssessment.questions[0]._id,
            option: selectedAnswer
        });
        
        // Check if assessment is complete
        if (result.message && result.message.includes('Complete')) {
            showAssessmentResults(result);
        } else {
            // Next question
            currentAssessment.questions[0] = result;
            showDynamicAssessment(result);
        }
    } catch (error) {
        showAlert('Failed to submit answer: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showAssessmentResults(results) {
    const content = document.getElementById('assessmentContent');
    content.innerHTML = `
        <div class="results-container">
            <div class="results-score">${results.total_score || 0} / ${results.max_score || 0}</div>
            <div class="results-label">Final Score</div>
            ${results.relative_score ? `
                <div style="margin-top: 24px;">
                    <div style="font-size: 24px; color: var(--gold); margin-bottom: 8px;">${results.relative_score.toFixed(1)}%</div>
                    <div style="color: var(--text-gray);">Relative Score</div>
                </div>
            ` : ''}
            ${results.efficiency_score ? `
                <div style="margin-top: 24px;">
                    <div style="font-size: 24px; color: var(--gold); margin-bottom: 8px;">${results.efficiency_score.toFixed(1)}%</div>
                    <div style="color: var(--text-gray);">Efficiency Score</div>
                </div>
            ` : ''}
            ${results.performance_score ? `
                <div style="margin-top: 24px;">
                    <div style="font-size: 24px; color: var(--gold); margin-bottom: 8px;">${results.performance_score.toFixed(1)}%</div>
                    <div style="color: var(--text-gray);">Performance Score</div>
                </div>
            ` : ''}
            <div style="margin-top: 40px;">
                <button class="btn btn-primary" onclick="exitAssessment()">Back to Assessments</button>
            </div>
        </div>
    `;
    hideLoading();
}

function exitAssessment() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('assessments').classList.add('active');
    document.querySelector('[data-page="assessments"]').classList.add('active');
    loadAssessments();
}

async function viewAssessmentResults(sessionId) {
    if (!userId) {
        userId = localStorage.getItem('studentUserId') || window.studentUserId;
    }
    if (!userId) {
        showAlert('User ID not found. Please login again.', 'error');
        return;
    }
    showLoading();
    try {
        // Get assessment details - we need to find it from user's assessments
        const assessments = await API.getUserAssessments(userId);
        const assessment = assessments?.find(a => a._id === sessionId);
        
        if (assessment) {
            showAssessmentResults({
                total_score: assessment.total_score || 0,
                max_score: assessment.max_score || 0,
                relative_score: assessment.relative_score,
                efficiency_score: assessment.efficiency_score,
                performance_score: assessment.performance_score
            });
            
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('takeAssessment').classList.add('active');
        } else {
            showAlert('Assessment not found', 'error');
            hideLoading();
        }
    } catch (error) {
        showAlert('Failed to load results: ' + error.message, 'error');
        hideLoading();
    }
}

// Practice
async function loadPracticeSessions() {
    if (!userId) {
        userId = localStorage.getItem('studentUserId') || window.studentUserId;
    }
    if (!userId) {
        showAlert('User ID not found. Please login again.', 'error');
        return;
    }
    showLoading();
    try {
        const practice = await API.getUserPractice(userId);
        console.log('Practice sessions response:', practice);
        const list = document.getElementById('practiceList');
        if (!list) {
            console.error('Practice list element not found');
            showAlert('Page element not found. Please refresh the page.', 'error');
            hideLoading();
            return;
        }
        list.innerHTML = '';

        if (practice && Array.isArray(practice) && practice.length > 0) {
            practice.forEach(session => {
                const card = document.createElement('div');
                card.className = 'card';
                
                // Format courses and modules for display
                const courses = session.courses && session.courses.length > 0 
                    ? session.courses.join(', ') 
                    : 'No courses specified';
                const modules = session.modules && session.modules.length > 0 
                    ? session.modules.join(', ') 
                    : 'No modules specified';
                
                card.innerHTML = `
                    <div class="flex-between">
                        <div style="flex: 1;">
                            <h3 style="margin-bottom: 4px; color: var(--gold); font-size: 20px;">${courses}</h3>
                            <p style="color: var(--text-gray); margin-bottom: 8px; font-size: 14px; font-style: italic;">${modules}</p>
                            <p style="color: var(--text-gray); margin-bottom: 4px; font-size: 12px;">Bank: ${session.bank}</p>
                            <p style="color: var(--text-gray); margin-bottom: 4px;">Questions: ${session.question_list?.length || 0}</p>
                            <p style="color: var(--text-gray);">Status: <span class="badge ${session.status === 'Finished' ? 'badge-success' : 'badge-warning'}">${session.status}</span></p>
                        </div>
                        <button class="btn btn-primary" onclick="startPractice('${session._id.replace(/'/g, "\\'")}')">Start Practice</button>
                    </div>
                `;
                list.appendChild(card);
            });
        } else {
            list.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No practice sessions available. Create a new one or ask your teacher to create one.</p></div>';
        }
    } catch (error) {
        console.error('Error loading practice sessions:', error);
        showAlert('Failed to load practice sessions: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

async function startPractice(sessionId) {
    showLoading();
    try {
        currentPractice = { id: sessionId };
        const question = await API.startPractice(sessionId);
        
        if (typeof question === 'string') {
            showAlert(question, 'info');
            hideLoading();
            return;
        }
        
        // Check if question is valid
        if (!question || !question.question_content) {
            showAlert('Invalid question received from server', 'error');
            hideLoading();
            return;
        }
        
        showPracticeQuestion(question);
        hideLoading(); // Hide loading after successfully showing the question
        
        // Switch to practice page
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('takePractice').classList.add('active');
    } catch (error) {
        showAlert('Failed to start practice: ' + error.message, 'error');
        hideLoading();
    }
}

function showPracticeQuestion(question) {
    // Reset selections for new question
    selectedAnswer = null;
    selectedDifficulty = null;
    
    const content = document.getElementById('practiceContent');
    content.innerHTML = `
        <div class="question-container">
            <div class="question-text">${question.question_content || 'No question content'}</div>
            <div class="options-grid">
                ${Object.entries(question.question_options || {}).map(([key, value]) => `
                    <div class="option-button" onclick="selectPracticeAnswer('${key.replace(/'/g, "\\'")}', '${(question.question_answer || '').replace(/'/g, "\\'")}', this)">
                        <span class="option-label">${key.toUpperCase()}</span>${(value || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}
                    </div>
                `).join('')}
            </div>
            <div class="difficulty-selector">
                <div class="difficulty-btn" onclick="selectDifficulty(1, this)">Easy</div>
                <div class="difficulty-btn" onclick="selectDifficulty(2, this)">Good</div>
                <div class="difficulty-btn" onclick="selectDifficulty(3, this)">Hard</div>
                <div class="difficulty-btn" onclick="selectDifficulty(4, this)">Again</div>
            </div>
            <div style="text-align: center; margin-top: 24px;">
                <button id="practiceSubmitBtn" class="btn btn-primary" onclick="nextPracticeQuestion()" disabled>Submit</button>
            </div>
        </div>
    `;
}

function selectPracticeAnswer(answer, correctAnswer, element) {
    selectedAnswer = answer;
    document.querySelectorAll('.option-button').forEach(btn => btn.classList.remove('selected'));
    if (element) {
        element.classList.add('selected');
    } else if (event && event.target) {
        event.target.classList.add('selected');
    }
    
    // Auto-set difficulty to 4 (Again) if incorrect
    if (answer !== correctAnswer) {
        selectedDifficulty = 4;
        document.querySelectorAll('.difficulty-btn').forEach(btn => btn.classList.remove('selected'));
        const againBtn = document.querySelectorAll('.difficulty-btn')[3];
        if (againBtn) {
            againBtn.classList.add('selected');
        }
    }
    // If answer is correct, don't auto-set difficulty - user must choose
    // But don't clear if they already selected one
    
    updatePracticeButton();
}

function selectDifficulty(difficulty, element) {
    selectedDifficulty = difficulty;
    document.querySelectorAll('.difficulty-btn').forEach(btn => btn.classList.remove('selected'));
    if (element) {
        element.classList.add('selected');
    } else if (event && event.target) {
        event.target.classList.add('selected');
    }
    updatePracticeButton();
}

function updatePracticeButton() {
    // Try multiple selectors to find the button
    let btn = document.getElementById('practiceSubmitBtn');
    if (!btn) {
        btn = document.querySelector('button[onclick*="nextPracticeQuestion"]');
    }
    if (!btn) {
        btn = document.querySelector('#practiceContent button.btn-primary');
    }
    
    if (btn) {
        const shouldEnable = !!(selectedAnswer && selectedDifficulty);
        btn.disabled = !shouldEnable;
        
        // Visual feedback
        if (shouldEnable) {
            btn.style.opacity = '1';
            btn.style.cursor = 'pointer';
        } else {
            btn.style.opacity = '0.6';
            btn.style.cursor = 'not-allowed';
        }
    } else {
        console.warn('Practice submit button not found');
    }
}

async function nextPracticeQuestion() {
    // Validate inputs
    if (!selectedAnswer) {
        showAlert('Please select an answer', 'warning');
        return;
    }
    if (!selectedDifficulty) {
        showAlert('Please select a difficulty rating', 'warning');
        return;
    }
    
    if (!currentPractice || !currentPractice.id) {
        showAlert('Practice session not found. Please start a new practice session.', 'error');
        return;
    }
    
    // Disable button to prevent double submission
    const btn = document.getElementById('practiceSubmitBtn') || document.querySelector('button[onclick*="nextPracticeQuestion"]');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Submitting...';
    }
    
    showLoading();
    try {
        const result = await API.nextPracticeQuestion(currentPractice.id, {
            answer_selection: selectedAnswer,
            answer_difficulty_selection: selectedDifficulty
        });
        
        // Check if practice is complete
        if (result && result.message && (result.message.toLowerCase().includes('complete') || result.message.toLowerCase().includes('all cards'))) {
            showPracticeResults(result);
        } else if (result && result.question_content) {
            // Next question - validate it has question content
            showPracticeQuestion(result);
        } else {
            // Unexpected response
            showAlert('Unexpected response from server. Practice may be complete.', 'info');
            showPracticeResults(result || { total_cards_covered: 0 });
        }
    } catch (error) {
        showAlert('Failed to submit answer: ' + error.message, 'error');
        // Re-enable button on error
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Submit';
            updatePracticeButton();
        }
    } finally {
        hideLoading();
    }
}

function showPracticeResults(results) {
    const content = document.getElementById('practiceContent');
    content.innerHTML = `
        <div class="results-container">
            <div class="results-score">${results.total_cards_covered || 0}</div>
            <div class="results-label">Cards Completed</div>
            <div style="margin-top: 32px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px;">
                <div>
                    <div style="font-size: 24px; color: var(--gold); margin-bottom: 8px;">${results.easy_cards_covered || 0}</div>
                    <div style="color: var(--text-gray);">Easy</div>
                </div>
                <div>
                    <div style="font-size: 24px; color: var(--gold); margin-bottom: 8px;">${results.medium_cards_covered || 0}</div>
                    <div style="color: var(--text-gray);">Medium</div>
                </div>
                <div>
                    <div style="font-size: 24px; color: var(--gold); margin-bottom: 8px;">${results.hard_cards_covered || 0}</div>
                    <div style="color: var(--text-gray);">Hard</div>
                </div>
            </div>
            <div style="margin-top: 40px;">
                <button class="btn btn-primary" onclick="exitPractice()">Back to Practice</button>
            </div>
        </div>
    `;
}

function exitPractice() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('practice').classList.add('active');
    document.querySelector('[data-page="practice"]').classList.add('active');
    loadPracticeSessions();
}

// Upcoming
async function loadUpcoming() {
    if (!userId) {
        userId = localStorage.getItem('studentUserId') || window.studentUserId;
    }
    if (!userId) {
        showAlert('User ID not found. Please login again.', 'error');
        return;
    }
    showLoading();
    try {
        const upcoming = await API.getUserUpcoming(userId);
        const list = document.getElementById('upcomingList');
        list.innerHTML = '';

        if (upcoming && upcoming.length > 0) {
            upcoming.forEach(card => {
                const item = document.createElement('div');
                const dueDate = new Date(card.due);
                const now = new Date();
                const isDue = dueDate <= now;
                
                item.className = `upcoming-card ${isDue ? 'due' : ''}`;
                item.innerHTML = `
                    <div class="flex-between">
                        <div>
                            <div style="font-weight: 600; margin-bottom: 4px;">Question ID: ${card.id || 'Unknown'}</div>
                            <div style="font-size: 12px; color: var(--text-gray);">
                                Due: ${formatDate(card.due)}
                            </div>
                        </div>
                        ${isDue ? '<span class="badge badge-warning">Due Now</span>' : '<span class="badge badge-info">Upcoming</span>'}
                    </div>
                `;
                list.appendChild(item);
            });
        } else {
            list.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No upcoming reviews</p></div>';
        }
    } catch (error) {
        showAlert('Failed to load upcoming: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// History
let historyTab = 'assessments';
async function loadHistory() {
    if (!userId) {
        userId = localStorage.getItem('studentUserId') || window.studentUserId;
    }
    if (!userId) {
        showAlert('User ID not found. Please login again.', 'error');
        return;
    }
    showLoading();
    try {
        const [assessments, practice] = await Promise.all([
            API.getUserAssessments(userId),
            API.getUserPractice(userId)
        ]);
        
        const content = document.getElementById('historyContent');
        
        if (historyTab === 'assessments') {
            content.innerHTML = '';
            if (assessments && assessments.length > 0) {
                assessments.forEach(assessment => {
                    const card = document.createElement('div');
                    card.className = 'card';
                    card.innerHTML = `
                        <div class="flex-between">
                            <div>
                                <h3 style="margin-bottom: 8px; color: var(--gold);">${assessment.bank}</h3>
                                <p style="color: var(--text-gray); margin-bottom: 4px;">Score: ${assessment.total_score || 0} / ${assessment.max_score || 0}</p>
                                <p style="color: var(--text-gray); margin-bottom: 4px;">Status: ${assessment.status}</p>
                                <p style="color: var(--text-gray);">Time: ${formatDuration(assessment.time_taken)}</p>
                            </div>
                            <button class="btn btn-small btn-secondary" onclick="viewAssessmentResults('${assessment._id.replace(/'/g, "\\'")}')">View</button>
                        </div>
                    `;
                    content.appendChild(card);
                });
            } else {
                content.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No assessment history</p></div>';
            }
        } else {
            content.innerHTML = '';
            if (practice && practice.length > 0) {
                practice.forEach(session => {
                    const card = document.createElement('div');
                    card.className = 'card';
                    card.innerHTML = `
                        <div class="flex-between">
                            <div>
                                <h3 style="margin-bottom: 8px; color: var(--gold);">${session.bank}</h3>
                                <p style="color: var(--text-gray); margin-bottom: 4px;">Status: ${session.status}</p>
                                <p style="color: var(--text-gray);">Cards: ${session.practice_new_cards || 0} new, ${session.practice_easy_cards || 0} easy, ${session.practice_medium_cards || 0} medium, ${session.practice_hard_cards || 0} hard</p>
                            </div>
                        </div>
                    `;
                    content.appendChild(card);
                });
            } else {
                content.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No practice history</p></div>';
            }
        }
    } catch (error) {
        showAlert('Failed to load history: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showHistoryTab(tab, element) {
    historyTab = tab;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    if (element) {
        element.classList.add('active');
    } else if (event && event.target) {
        event.target.classList.add('active');
    }
    loadHistory();
}

// Create Practice Session Functions
let availableBanks = [];
let bankQuestions = {}; // Store questions by bank for course/module extraction
let modulesByCourseData = {}; // Store modules by course for the current bank

async function showCreatePracticeModal() {
    try {
        const modal = document.getElementById('createPracticeModal');
        if (!modal) {
            console.error('Modal element not found');
            showAlert('Modal element not found. Please refresh the page.', 'error');
            return;
        }
        modal.classList.add('active');
        
        // Load banks
        showLoading();
        try {
            availableBanks = await API.getAllBanks();
            const bankSelect = document.getElementById('practiceBankSelect');
            if (!bankSelect) {
                console.error('Bank select element not found');
                showAlert('Form elements not found. Please refresh the page.', 'error');
                hideLoading();
                return;
            }
            bankSelect.innerHTML = '<option value="">Select a bank...</option>';
            
            if (availableBanks && availableBanks.length > 0) {
                availableBanks.forEach(bank => {
                    const option = document.createElement('option');
                    // Bank is an object with a 'name' property, not a string
                    const bankName = bank.name || bank;
                    option.value = bankName;
                    option.textContent = bankName;
                    bankSelect.appendChild(option);
                });
            } else {
                bankSelect.innerHTML = '<option value="">No banks available</option>';
            }
            
            // Reset form
            const courseCheckboxes = document.getElementById('courseCheckboxes');
            const moduleCheckboxes = document.getElementById('moduleCheckboxes');
            if (courseCheckboxes) {
                courseCheckboxes.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">Select a bank first to see available courses</p>';
            }
            if (moduleCheckboxes) {
                moduleCheckboxes.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">Select courses to see available modules</p>';
            }
            
            // Add event listener for bank selection
            bankSelect.onchange = async function() {
                if (this.value) {
                    await loadBankCoursesAndModules(this.value);
                } else {
                    if (courseCheckboxes) {
                        courseCheckboxes.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">Select a bank first to see available courses</p>';
                    }
                    if (moduleCheckboxes) {
                        moduleCheckboxes.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">Select courses to see available modules</p>';
                    }
                }
            };
        } catch (error) {
            console.error('Error loading banks:', error);
            showAlert('Failed to load banks: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    } catch (error) {
        console.error('Error showing modal:', error);
        showAlert('Failed to open modal: ' + error.message, 'error');
    }
}

async function loadBankCoursesAndModules(bankName) {
    showLoading();
    try {
        // Get all questions from the bank to extract courses and modules
        const bank = await API.getBank(bankName);
        
        if (!bank || !bank.question_list || bank.question_list.length === 0) {
            document.getElementById('courseCheckboxes').innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">No questions found in this bank</p>';
            document.getElementById('moduleCheckboxes').innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">No modules available</p>';
            hideLoading();
            return;
        }
        
        // Extract unique courses and modules
        const courses = new Set();
        modulesByCourseData = {}; // Reset and store globally
        
        bank.question_list.forEach(q => {
            if (q.course) {
                courses.add(q.course);
                if (!modulesByCourseData[q.course]) {
                    modulesByCourseData[q.course] = new Set();
                }
                if (q.module) {
                    modulesByCourseData[q.course].add(q.module);
                }
            }
        });
        
        // Display courses
        const courseContainer = document.getElementById('courseCheckboxes');
        if (courses.size > 0) {
            courseContainer.innerHTML = '';
            Array.from(courses).sort().forEach(course => {
                const label = document.createElement('label');
                label.style.cssText = 'display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 8px; border-radius: 4px; transition: background 0.2s;';
                label.onmouseover = () => label.style.background = 'rgba(255, 255, 255, 0.1)';
                label.onmouseout = () => label.style.background = 'transparent';
                
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.value = course;
                checkbox.id = `course-${course}`;
                checkbox.style.cssText = 'width: 18px; height: 18px; cursor: pointer;';
                checkbox.onchange = () => updateModuleCheckboxes();
                
                const span = document.createElement('span');
                span.textContent = course;
                
                label.appendChild(checkbox);
                label.appendChild(span);
                courseContainer.appendChild(label);
            });
        } else {
            courseContainer.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">No courses found in this bank</p>';
        }
        
        // Initialize modules (will be updated when courses are selected)
        updateModuleCheckboxes();
        
    } catch (error) {
        showAlert('Failed to load bank data: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function updateModuleCheckboxes() {
    const moduleContainer = document.getElementById('moduleCheckboxes');
    const selectedCourses = Array.from(document.querySelectorAll('#courseCheckboxes input[type="checkbox"]:checked'))
        .map(cb => cb.value);
    
    if (selectedCourses.length === 0) {
        moduleContainer.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">Select courses to see available modules</p>';
        return;
    }
    
    // Get all modules for selected courses
    const availableModules = new Set();
    selectedCourses.forEach(course => {
        if (modulesByCourseData[course]) {
            modulesByCourseData[course].forEach(module => availableModules.add(module));
        }
    });
    
    if (availableModules.size > 0) {
        moduleContainer.innerHTML = '';
        Array.from(availableModules).sort().forEach(module => {
            const label = document.createElement('label');
            label.style.cssText = 'display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 8px; border-radius: 4px; transition: background 0.2s;';
            label.onmouseover = () => label.style.background = 'rgba(255, 255, 255, 0.1)';
            label.onmouseout = () => label.style.background = 'transparent';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = module;
            checkbox.id = `module-${module}`;
            checkbox.style.cssText = 'width: 18px; height: 18px; cursor: pointer;';
            
            const span = document.createElement('span');
            span.textContent = module;
            
            label.appendChild(checkbox);
            label.appendChild(span);
            moduleContainer.appendChild(label);
        });
    } else {
        moduleContainer.innerHTML = '<p style="color: var(--text-gray); grid-column: 1 / -1;">No modules found for selected courses</p>';
    }
}

async function createPracticeSession() {
    const bankSelect = document.getElementById('practiceBankSelect');
    const bank = bankSelect.value;
    
    if (!bank) {
        showAlert('Please select a question bank', 'warning');
        return;
    }
    
    // Get selected courses
    const selectedCourses = Array.from(document.querySelectorAll('#courseCheckboxes input[type="checkbox"]:checked'))
        .map(cb => cb.value);
    
    if (selectedCourses.length === 0) {
        showAlert('Please select at least one course', 'warning');
        return;
    }
    
    // Get selected modules
    const selectedModules = Array.from(document.querySelectorAll('#moduleCheckboxes input[type="checkbox"]:checked'))
        .map(cb => cb.value);
    
    // Get selected difficulties
    const selectedDifficulties = [];
    for (let i = 1; i <= 5; i++) {
        const checkbox = document.getElementById(`diff${i}`);
        if (checkbox && checkbox.checked) {
            selectedDifficulties.push(parseInt(checkbox.value));
        }
    }
    
    showLoading();
    try {
        // Search for questions matching the criteria
        const query = {
            course: selectedCourses,
            module: selectedModules.length > 0 ? selectedModules : undefined,
            difficulty: selectedDifficulties.length > 0 ? selectedDifficulties : undefined
        };
        
        const questions = await API.searchQuestions(bank, query);
        
        if (!questions || questions.length === 0) {
            showAlert('No questions found matching your criteria. Please try different selections.', 'warning');
            hideLoading();
            return;
        }
        
        // Create practice session
        const session = {
            bank: bank,
            client: 'testertest', // CLIENT_ID from api.js
            user: userId,
            question_list: questions,
            assessment: false,
            courses: selectedCourses,
            modules: selectedModules.length > 0 ? selectedModules : []
        };
        
        const sessionId = await API.createPractice(userId, session);
        
        showAlert('Practice session created successfully!', 'success');
        closeCreatePracticeModal();
        loadPracticeSessions();
        
    } catch (error) {
        showAlert('Failed to create practice session: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function closeCreatePracticeModal() {
    const modal = document.getElementById('createPracticeModal');
    modal.classList.remove('active');
}

// Make all functions globally accessible for onclick handlers
// Register immediately - function declarations are hoisted so they're available
if (typeof window !== 'undefined') {
    window.loadDashboard = loadDashboard;
    window.loadAssessments = loadAssessments;
    window.loadPracticeSessions = loadPracticeSessions;
    window.loadUpcoming = loadUpcoming;
    window.loadHistory = loadHistory;
    window.startAssessment = startAssessment;
    window.startPractice = startPractice;
    window.selectAnswer = selectAnswer;
    window.selectPracticeAnswer = selectPracticeAnswer;
    window.selectDifficulty = selectDifficulty;
    window.nextStaticQuestion = nextStaticQuestion;
    window.nextDynamicQuestion = nextDynamicQuestion;
    window.nextPracticeQuestion = nextPracticeQuestion;
    window.exitAssessment = exitAssessment;
    window.exitPractice = exitPractice;
    window.viewAssessmentResults = viewAssessmentResults;
    window.showHistoryTab = showHistoryTab;
    window.showCreatePracticeModal = showCreatePracticeModal;
    window.closeCreatePracticeModal = closeCreatePracticeModal;
    window.createPracticeSession = createPracticeSession;
}

