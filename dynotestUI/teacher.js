// Teacher Dashboard JavaScript

let currentBank = null;
let selectedQuestions = new Set();
let currentUser = null;

// Dashboard
async function loadDashboard() {
    showLoading();
    try {
        const [banks, users, drafts] = await Promise.all([
            API.getAllBanks(),
            API.getUsers({}),
            API.getAllDrafts()
        ]);

        const stats = document.getElementById('dashboardStats');
        stats.innerHTML = `
            <div class="stat-card">
                <div class="stat-value">${banks?.length || 0}</div>
                <div class="stat-label">Question Banks</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${users?.length || 0}</div>
                <div class="stat-label">Users</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${drafts?.length || 0}</div>
                <div class="stat-label">Drafts</div>
            </div>
        `;

        // Load recent activity
        const activity = document.getElementById('recentActivity');
        activity.innerHTML = '<p style="color: var(--text-gray);">No recent activity</p>';
    } catch (error) {
        showAlert('Failed to load dashboard: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// Users
async function loadUsers() {
    showLoading();
    try {
        const users = await API.getUsers({});
        const tbody = document.getElementById('usersTable');
        tbody.innerHTML = '';

        if (users && users.length > 0) {
            users.forEach(user => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${user.user_name || user._id}</td>
                    <td>${user.courses?.join(', ') || 'None'}</td>
                    <td>${user.modules?.join(', ') || 'None'}</td>
                    <td>
                        <button class="btn btn-small btn-secondary" onclick="editUser('${user._id}')">Edit</button>
                        <button class="btn btn-small btn-danger" onclick="deleteUserConfirm('${user._id}')">Delete</button>
                    </td>
                `;
                tbody.appendChild(row);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: var(--text-gray);">No users found</td></tr>';
        }
    } catch (error) {
        showAlert('Failed to load users: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showCreateUserModal() {
    // Load all banks to get all courses and modules
    API.getAllBanks().then(banks => {
        const allCourses = new Set();
        const allModules = new Set();
        
        // Collect all courses and modules from all banks
        Promise.all(banks.map(bank => API.getBank(bank.name))).then(bankDetails => {
            bankDetails.forEach(bank => {
                if (bank.courses) bank.courses.forEach(c => allCourses.add(c));
                if (bank.modules) bank.modules.forEach(m => allModules.add(m));
            });
            
            const modal = createModal('Create User', `
                <form id="createUserForm">
                    <div class="form-group">
                        <label class="form-label">User Name</label>
                        <input type="text" class="form-input" id="userName" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Courses (hold Ctrl/Cmd to select multiple)</label>
                        <select class="form-select" id="userCourses" multiple style="height: 120px;">
                            ${Array.from(allCourses).map(course => `<option value="${course}">${course}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Modules (hold Ctrl/Cmd to select multiple)</label>
                        <select class="form-select" id="userModules" multiple style="height: 120px;">
                            ${Array.from(allModules).map(module => `<option value="${module}">${module}</option>`).join('')}
                        </select>
                    </div>
                    <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                        <button type="submit" class="btn btn-primary">Create</button>
                    </div>
                </form>
            `);
            
            document.getElementById('createUserForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const courseSelect = document.getElementById('userCourses');
                const moduleSelect = document.getElementById('userModules');
                const courses = Array.from(courseSelect.selectedOptions).map(opt => opt.value);
                const modules = Array.from(moduleSelect.selectedOptions).map(opt => opt.value);
                
                showLoading();
                try {
                    await API.createUser({
                        user_name: document.getElementById('userName').value,
                        client: 'testertest',
                        user_courses: courses,
                        user_modules: modules
                    });
                    showAlert('User created successfully', 'success');
                    closeModal();
                    loadUsers();
                } catch (error) {
                    showAlert('Failed to create user: ' + error.message, 'error');
                } finally {
                    hideLoading();
                }
            });
        }).catch(error => {
            showAlert('Failed to load bank details: ' + error.message, 'error');
        });
    }).catch(error => {
        showAlert('Failed to load banks: ' + error.message, 'error');
    });
}

async function editUser(userId) {
    showLoading();
    try {
        const user = await API.getUser(userId);
        currentUser = user;
        
        // Load all banks to get all courses and modules
        const banks = await API.getAllBanks();
        const allCourses = new Set();
        const allModules = new Set();
        
        // Collect all courses and modules from all banks
        try {
            const bankDetails = await Promise.all(banks.map(bank => API.getBank(bank.name)));
            bankDetails.forEach(bank => {
                if (bank.courses) bank.courses.forEach(c => allCourses.add(c));
                if (bank.modules) bank.modules.forEach(m => allModules.add(m));
            });
            
            const modal = createModal('Edit User', `
                <form id="editUserForm">
                    <div class="form-group">
                        <label class="form-label">User Name</label>
                        <input type="text" class="form-input" id="editUserName" value="${user.user_name || ''}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Courses (hold Ctrl/Cmd to select multiple)</label>
                        <select class="form-select" id="editUserCourses" multiple style="height: 120px;">
                            ${Array.from(allCourses).map(course => 
                                `<option value="${course}" ${user.courses?.includes(course) ? 'selected' : ''}>${course}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Modules (hold Ctrl/Cmd to select multiple)</label>
                        <select class="form-select" id="editUserModules" multiple style="height: 120px;">
                            ${Array.from(allModules).map(module => 
                                `<option value="${module}" ${user.modules?.includes(module) ? 'selected' : ''}>${module}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                        <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                        <button type="submit" class="btn btn-primary">Update</button>
                    </div>
                </form>
            `);
            
            document.getElementById('editUserForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const courseSelect = document.getElementById('editUserCourses');
                const moduleSelect = document.getElementById('editUserModules');
                const courses = Array.from(courseSelect.selectedOptions).map(opt => opt.value);
                const modules = Array.from(moduleSelect.selectedOptions).map(opt => opt.value);
                
                showLoading();
                try {
                    await API.updateUser(userId, {
                        user_name: document.getElementById('editUserName').value,
                        courses: courses,
                        modules: modules
                    });
                    showAlert('User updated successfully', 'success');
                    closeModal();
                    loadUsers();
                } catch (error) {
                    showAlert('Failed to update user: ' + error.message, 'error');
                } finally {
                    hideLoading();
                }
            });
            
            hideLoading(); // Hide loading after modal is created
        } catch (error) {
            showAlert('Failed to load bank details: ' + error.message, 'error');
            hideLoading();
        }
    } catch (error) {
        showAlert('Failed to load user: ' + error.message, 'error');
        hideLoading();
    }
}

async function deleteUserConfirm(userId) {
    if (confirm('Are you sure you want to delete this user?')) {
        showLoading();
        try {
            await API.deleteUser(userId);
            showAlert('User deleted successfully', 'success');
            loadUsers();
        } catch (error) {
            showAlert('Failed to delete user: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
}

function filterUsers() {
    const search = document.getElementById('userSearch').value.toLowerCase();
    const rows = document.querySelectorAll('#usersTable tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(search) ? '' : 'none';
    });
}

// Question Banks
async function loadBanks() {
    showLoading();
    try {
        const banks = await API.getAllBanks();
        const grid = document.getElementById('banksGrid');
        grid.innerHTML = '';

        if (banks && banks.length > 0) {
            banks.forEach(bank => {
                const card = document.createElement('div');
                card.className = 'card';
                card.innerHTML = `
                    <h3 style="margin-bottom: 12px; color: var(--gold);">${bank.name}</h3>
                    <p style="color: var(--text-gray); margin-bottom: 8px;">Questions: ${bank.question_count || 0}</p>
                    <p style="color: var(--text-gray); margin-bottom: 16px; font-size: 12px;">Created: ${formatDate(bank.created)}</p>
                    <div class="flex gap-2">
                        <button class="btn btn-small btn-secondary" onclick="viewBank('${bank.name}')">View</button>
                        <button class="btn btn-small btn-secondary" onclick="editBank('${bank.name}')">Edit</button>
                        <button class="btn btn-small btn-danger" onclick="deleteBankConfirm('${bank.name}')">Delete</button>
                    </div>
                `;
                grid.appendChild(card);
            });
        } else {
            grid.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No question banks found</p></div>';
        }
    } catch (error) {
        showAlert('Failed to load banks: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showCreateBankModal() {
    const modal = createModal('Create Question Bank', `
        <form id="createBankForm">
            <div class="form-group">
                <label class="form-label">Bank Name</label>
                <input type="text" class="form-input" id="bankName" required>
            </div>
            <div class="form-group">
                <label class="form-label">Positive Weights (comma-separated, 5 values)</label>
                <input type="text" class="form-input" id="positiveWeights" value="1, 1.5, 2, 2.5, 3" placeholder="1, 1.5, 2, 2.5, 3">
            </div>
            <div class="form-group">
                <label class="form-label">Negative Weights (comma-separated, 5 values)</label>
                <input type="text" class="form-input" id="negativeWeights" value="0.75, 1.25, 1.75, 2.25, 2.75" placeholder="0.75, 1.25, 1.75, 2.25, 2.75">
            </div>
            <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Create</button>
            </div>
        </form>
    `);
    
    document.getElementById('createBankForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const posWeights = document.getElementById('positiveWeights').value.split(',').map(s => parseFloat(s.trim()));
        const negWeights = document.getElementById('negativeWeights').value.split(',').map(s => parseFloat(s.trim()));
        
        showLoading();
        try {
            await API.createBank({
                name: document.getElementById('bankName').value,
                positive_weights: posWeights,
                negative_weights: negWeights,
                client: 'testertest'
            });
            showAlert('Bank created successfully', 'success');
            closeModal();
            loadBanks();
        } catch (error) {
            showAlert('Failed to create bank: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    });
}

async function viewBank(bankName) {
    showLoading();
    try {
        const bank = await API.getBank(bankName);
        const modal = createModal(`Bank: ${bankName}`, `
            <div class="mb-2"><strong>Questions:</strong> ${bank.question_count || 0}</div>
            <div class="mb-2"><strong>Created:</strong> ${formatDate(bank.created)}</div>
            <div class="mb-2"><strong>Updated:</strong> ${formatDate(bank.updated_last)}</div>
            <div class="mb-3"><strong>Courses:</strong> ${bank.courses?.join(', ') || 'None'}</div>
            <button class="btn btn-primary" onclick="navigateToQuestionsPage('${bankName}')">Manage Questions</button>
        `);
    } catch (error) {
        showAlert('Failed to load bank: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function navigateToQuestionsPage(bankName) {
    currentBank = bankName;
    closeModal();
    
    // Navigate to questions page
    document.querySelectorAll('.sidebar-nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    
    const questionsNavItem = document.querySelector('[data-page="questions"]');
    if (questionsNavItem) {
        questionsNavItem.classList.add('active');
        document.getElementById('questions').classList.add('active');
        loadBanksForQuestions();
    }
}

async function editBank(bankName) {
    showLoading();
    try {
        const bank = await API.getBank(bankName);
        const modal = createModal('Edit Bank', `
            <form id="editBankForm">
                <div class="form-group">
                    <label class="form-label">Bank Name</label>
                    <input type="text" class="form-input" id="editBankName" value="${bank.name}" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Positive Weights</label>
                    <input type="text" class="form-input" id="editPositiveWeights" value="${bank.positive_weights?.join(', ') || ''}">
                </div>
                <div class="form-group">
                    <label class="form-label">Negative Weights</label>
                    <input type="text" class="form-input" id="editNegativeWeights" value="${bank.negative_weights?.join(', ') || ''}">
                </div>
                <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Update</button>
                </div>
            </form>
        `);
        
        document.getElementById('editBankForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const posWeights = document.getElementById('editPositiveWeights').value.split(',').map(s => parseFloat(s.trim()));
            const negWeights = document.getElementById('editNegativeWeights').value.split(',').map(s => parseFloat(s.trim()));
            
            showLoading();
            try {
                await API.updateBank(bankName, {
                    name: document.getElementById('editBankName').value,
                    positive_weights: posWeights,
                    negative_weights: negWeights
                });
                showAlert('Bank updated successfully', 'success');
                closeModal();
                loadBanks();
            } catch (error) {
                showAlert('Failed to update bank: ' + error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    } catch (error) {
        showAlert('Failed to load bank: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

async function deleteBankConfirm(bankName) {
    if (confirm(`Are you sure you want to delete "${bankName}"? This will delete all questions in the bank.`)) {
        showLoading();
        try {
            await API.deleteBank(bankName);
            showAlert('Bank deleted successfully', 'success');
            loadBanks();
        } catch (error) {
            showAlert('Failed to delete bank: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
}

async function loadBanksForQuestions() {
    try {
        const banks = await API.getAllBanks();
        const select = document.getElementById('questionBankSelect');
        if (!select) {
            console.error('questionBankSelect element not found');
            return;
        }
        
        select.innerHTML = '<option value="">Select Bank...</option>';
        select.disabled = false; // Ensure it's not disabled
        
        if (banks && banks.length > 0) {
            banks.forEach(bank => {
                const option = document.createElement('option');
                option.value = bank.name;
                option.textContent = bank.name;
                select.appendChild(option);
            });
        } else {
            select.innerHTML = '<option value="">No banks available</option>';
        }
        
        if (currentBank) {
            select.value = currentBank;
            loadQuestions();
            currentBank = null;
        }
    } catch (error) {
        showAlert('Failed to load banks: ' + error.message, 'error');
        console.error('Error loading banks for questions:', error);
    }
}

// Questions
async function loadQuestions() {
    const bankName = document.getElementById('questionBankSelect').value;
    if (!bankName) {
        document.getElementById('questionsList').innerHTML = '<p style="color: var(--text-gray); text-align: center;">Please select a bank</p>';
        return;
    }
    
    showLoading();
    try {
        const bank = await API.getBank(bankName);
        const list = document.getElementById('questionsList');
        list.innerHTML = '';
        selectedQuestions.clear();
        
        if (bank.question_list && bank.question_list.length > 0) {
            bank.question_list.forEach(question => {
                const item = document.createElement('div');
                item.className = 'question-item';
                item.id = `question-${question._id}`;
                item.innerHTML = `
                    <div class="flex-between">
                        <div style="flex: 1;">
                            <div style="font-weight: 600; margin-bottom: 8px;">${question.question_content}</div>
                            <div class="question-options">
                                ${Object.entries(question.question_options || {}).map(([key, value]) => `
                                    <div class="option-item ${key === question.question_answer ? 'correct' : ''}">
                                        <strong>${key.toUpperCase()}:</strong> ${value}
                                    </div>
                                `).join('')}
                            </div>
                            <div style="margin-top: 12px; font-size: 12px; color: var(--text-gray);">
                                Difficulty: ${question.difficulty_rating} | 
                                Course: ${question.course} | 
                                Module: ${question.module} |
                                Subjects: ${question.question_subjects?.join(', ') || 'None'}
                            </div>
                        </div>
                        <div style="margin-left: 16px;">
                            <input type="checkbox" onchange="toggleQuestionSelection('${question._id}')">
                        </div>
                    </div>
                `;
                list.appendChild(item);
            });
        } else {
            list.innerHTML = '<p style="color: var(--text-gray); text-align: center;">No questions in this bank</p>';
        }
    } catch (error) {
        showAlert('Failed to load questions: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function toggleQuestionSelection(questionId) {
    if (selectedQuestions.has(questionId)) {
        selectedQuestions.delete(questionId);
        document.getElementById(`question-${questionId}`).classList.remove('selected');
    } else {
        selectedQuestions.add(questionId);
        document.getElementById(`question-${questionId}`).classList.add('selected');
    }
}

function selectAllQuestions() {
    document.querySelectorAll('.question-item').forEach(item => {
        const questionId = item.id.replace('question-', '');
        selectedQuestions.add(questionId);
        item.classList.add('selected');
        item.querySelector('input[type="checkbox"]').checked = true;
    });
}

function deselectAllQuestions() {
    selectedQuestions.clear();
    document.querySelectorAll('.question-item').forEach(item => {
        item.classList.remove('selected');
        item.querySelector('input[type="checkbox"]').checked = false;
    });
}

async function deleteSelectedQuestions() {
    const bankName = document.getElementById('questionBankSelect').value;
    if (!bankName) {
        showAlert('Please select a bank', 'error');
        return;
    }
    
    if (selectedQuestions.size === 0) {
        showAlert('Please select questions to delete', 'error');
        return;
    }
    
    if (confirm(`Delete ${selectedQuestions.size} question(s)?`)) {
        showLoading();
        try {
            await API.deleteQuestions(bankName, Array.from(selectedQuestions));
            showAlert('Questions deleted successfully', 'success');
            loadQuestions();
        } catch (error) {
            showAlert('Failed to delete questions: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
}

function showAddQuestionModal() {
    const bankName = document.getElementById('questionBankSelect').value;
    if (!bankName) {
        showAlert('Please select a bank first', 'error');
        return;
    }
    
    // Load bank details to populate course/module dropdowns
    API.getBank(bankName).then(bank => {
        const modal = createModal('Add Question', `
        <form id="addQuestionForm">
            <div class="form-group">
                <label class="form-label">Question Content</label>
                <textarea class="form-textarea" id="questionContent" required></textarea>
            </div>
            <div class="form-group">
                <label class="form-label">Option A</label>
                <input type="text" class="form-input" id="optionA" required>
            </div>
            <div class="form-group">
                <label class="form-label">Option B</label>
                <input type="text" class="form-input" id="optionB" required>
            </div>
            <div class="form-group">
                <label class="form-label">Option C</label>
                <input type="text" class="form-input" id="optionC" required>
            </div>
            <div class="form-group">
                <label class="form-label">Option D</label>
                <input type="text" class="form-input" id="optionD" required>
            </div>
            <div class="form-group">
                <label class="form-label">Correct Answer</label>
                <select class="form-select" id="correctAnswer" required>
                    <option value="a">A</option>
                    <option value="b">B</option>
                    <option value="c">C</option>
                    <option value="d">D</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Difficulty (1-5)</label>
                <input type="number" class="form-input" id="difficulty" min="1" max="5" value="3" required>
            </div>
            <div class="form-group">
                <label class="form-label">Subjects (comma-separated)</label>
                <input type="text" class="form-input" id="subjects" placeholder="Physics, Optics">
            </div>
            <div class="form-group">
                <label class="form-label">Course</label>
                <select class="form-select" id="course" required disabled>
                    <option value="" disabled>Loading courses...</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Module</label>
                <select class="form-select" id="module" required disabled>
                    <option value="" disabled>Loading modules...</option>
                </select>
            </div>
            <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Add Question</button>
            </div>
        </form>
    `);
    
        // Populate course and module dropdowns
        const courseSelect = document.getElementById('course');
        const moduleSelect = document.getElementById('module');
        
        if (bank.courses && bank.courses.length > 0) {
            bank.courses.forEach(course => {
                const option = document.createElement('option');
                option.value = course;
                option.textContent = course;
                courseSelect.appendChild(option);
            });
        }
        
        if (bank.modules && bank.modules.length > 0) {
            bank.modules.forEach(module => {
                const option = document.createElement('option');
                option.value = module;
                option.textContent = module;
                moduleSelect.appendChild(option);
            });
        }
        
        courseSelect.disabled = false;
        moduleSelect.disabled = false;
    
    document.getElementById('addQuestionForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const subjects = document.getElementById('subjects').value.split(',').map(s => s.trim()).filter(s => s);
        
        showLoading();
        try {
            await API.addQuestions(bankName, [{
                question_content: document.getElementById('questionContent').value,
                question_options: {
                    a: document.getElementById('optionA').value,
                    b: document.getElementById('optionB').value,
                    c: document.getElementById('optionC').value,
                    d: document.getElementById('optionD').value
                },
                question_answer: document.getElementById('correctAnswer').value,
                difficulty_rating: parseInt(document.getElementById('difficulty').value),
                question_subjects: subjects.length > 0 ? subjects : ['General'],
                course: document.getElementById('course').value,
                module: document.getElementById('module').value
            }]);
            showAlert('Question added successfully', 'success');
            closeModal();
            loadQuestions();
        } catch (error) {
            showAlert('Failed to add question: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    });
    }).catch(error => {
        showAlert('Failed to load bank details: ' + error.message, 'error');
    });
}

function showUploadModal() {
    const bankName = document.getElementById('questionBankSelect').value;
    if (!bankName) {
        showAlert('Please select a bank first', 'error');
        return;
    }
    
    const modal = createModal('Upload Questions', `
        <form id="uploadForm">
            <div class="form-group">
                <label class="form-label">Select File (CSV or XLSX)</label>
                <input type="file" class="form-input" id="uploadFile" accept=".csv,.xlsx" required>
            </div>
            <div class="alert alert-info">
                <strong>File Format:</strong> Question_content, a, b, c, d, Question_answer, Diff, Subject1, Subject2, Course_id, Module_id
            </div>
            <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Upload</button>
            </div>
        </form>
    `);
    
    document.getElementById('uploadForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = document.getElementById('uploadFile').files[0];
        if (!file) return;
        
        showLoading();
        try {
            const result = await API.uploadQuestions(bankName, file);
            showAlert(result || 'Questions uploaded successfully', 'success');
            closeModal();
            loadQuestions();
        } catch (error) {
            showAlert('Failed to upload questions: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    });
}

// Assessments
let assessmentTab = 'active';
async function loadAssessments() {
    showLoading();
    try {
        const users = await API.getUsers({});
        const allAssessments = [];
        
        for (const user of users || []) {
            try {
                const assessments = await API.getUserAssessments(user._id);
                if (assessments) {
                    assessments.forEach(a => {
                        a.user_name = user.user_name;
                        allAssessments.push(a);
                    });
                }
            } catch (e) {
                console.error('Error loading assessments for user:', e);
            }
        }
        
        const list = document.getElementById('assessmentsList');
        list.innerHTML = '';
        
        const filtered = allAssessments.filter(a => {
            if (assessmentTab === 'active') return a.status !== 'Finished';
            return a.status === 'Finished';
        });
        
        if (filtered.length > 0) {
            filtered.forEach(assessment => {
                const card = document.createElement('div');
                card.className = 'card';
                card.innerHTML = `
                    <div class="flex-between">
                        <div>
                            <h3 style="margin-bottom: 8px; color: var(--gold);">${assessment.user_name || 'Unknown'}</h3>
                            <p style="color: var(--text-gray); margin-bottom: 4px;">Status: <span class="badge ${assessment.status === 'Finished' ? 'badge-success' : 'badge-warning'}">${assessment.status}</span></p>
                            <p style="color: var(--text-gray); margin-bottom: 4px;">Bank: ${assessment.bank}</p>
                            ${assessment.status === 'Finished' ? `
                                <p style="color: var(--text-gray); margin-bottom: 4px;">Score: ${assessment.total_score || 0} / ${assessment.max_score || 0}</p>
                                <p style="color: var(--text-gray);">Time: ${formatDuration(assessment.time_taken)}</p>
                            ` : ''}
                        </div>
                        <button class="btn btn-small btn-secondary" onclick="viewAssessment('${assessment._id}')">View</button>
                    </div>
                `;
                list.appendChild(card);
            });
        } else {
            list.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No assessments found</p></div>';
        }
    } catch (error) {
        showAlert('Failed to load assessments: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showAssessmentTab(tab) {
    assessmentTab = tab;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    loadAssessments();
}

async function viewAssessment(sessionId) {
    showLoading();
    try {
        // Get assessment details - we'll need to find which user it belongs to
        const users = await API.getUsers({});
        let assessment = null;
        
        for (const user of users || []) {
            try {
                const assessments = await API.getUserAssessments(user._id);
                const found = assessments?.find(a => a._id === sessionId);
                if (found) {
                    assessment = found;
                    break;
                }
            } catch (e) {}
        }
        
        if (!assessment) {
            showAlert('Assessment not found', 'error');
            return;
        }
        
        const modal = createModal('Assessment Details', `
            <div class="mb-2"><strong>User:</strong> ${assessment.user_name || 'Unknown'}</div>
            <div class="mb-2"><strong>Status:</strong> ${assessment.status}</div>
            <div class="mb-2"><strong>Bank:</strong> ${assessment.bank}</div>
            <div class="mb-2"><strong>Score:</strong> ${assessment.total_score || 0} / ${assessment.max_score || 0}</div>
            <div class="mb-2"><strong>Answered:</strong> ${assessment.answered || 0}</div>
            ${assessment.performance_score ? `<div class="mb-2"><strong>Performance Score:</strong> ${assessment.performance_score.toFixed(2)}%</div>` : ''}
            <div class="mb-3"><strong>Time:</strong> ${formatDuration(assessment.time_taken)}</div>
        `);
    } catch (error) {
        showAlert('Failed to load assessment: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showCreateAssessmentModal() {
    const modal = createModal('Create Assessment', `
        <form id="createAssessmentForm">
            <div class="form-group">
                <label class="form-label">Select User</label>
                <select class="form-select" id="assessmentUser" required></select>
            </div>
            <div class="form-group">
                <label class="form-label">Select Bank</label>
                <select class="form-select" id="assessmentBank" required></select>
            </div>
            <div class="form-group">
                <label class="form-label">Dynamic Assessment</label>
                <select class="form-select" id="assessmentDynamic">
                    <option value="false">Static</option>
                    <option value="true">Dynamic (Adaptive)</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Max Score (for dynamic)</label>
                <input type="number" class="form-input" id="assessmentMaxScore" value="100">
            </div>
            <div class="form-group">
                <label class="form-label">Max Questions</label>
                <input type="number" class="form-input" id="assessmentMaxQuestions" value="20">
            </div>
            <div class="form-group">
                <label class="form-label">Starter Difficulty (1-5, for dynamic)</label>
                <input type="number" class="form-input" id="assessmentStarterDifficulty" min="1" max="5" value="3">
            </div>
            <div class="form-group">
                <label class="form-label">Course Filter (hold Ctrl/Cmd to select multiple)</label>
                <select class="form-select" id="assessmentCourses" multiple style="height: 120px;" disabled>
                    <option value="" disabled>Select a bank first</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Module Filter (hold Ctrl/Cmd to select multiple)</label>
                <select class="form-select" id="assessmentModules" multiple style="height: 120px;" disabled>
                    <option value="" disabled>Select a bank first</option>
                </select>
            </div>
            <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Create</button>
            </div>
        </form>
    `);
    
    // Load users and banks
    Promise.all([API.getUsers({}), API.getAllBanks()]).then(([users, banks]) => {
        const userSelect = document.getElementById('assessmentUser');
        users?.forEach(user => {
            const option = document.createElement('option');
            option.value = user._id;
            option.textContent = user.user_name || user._id;
            userSelect.appendChild(option);
        });
        
        const bankSelect = document.getElementById('assessmentBank');
        banks?.forEach(bank => {
            const option = document.createElement('option');
            option.value = bank.name;
            option.textContent = bank.name;
            bankSelect.appendChild(option);
        });
        
        // Add event listener to load courses and modules when bank is selected
        bankSelect.addEventListener('change', async function() {
            const selectedBank = this.value;
            const courseSelect = document.getElementById('assessmentCourses');
            const moduleSelect = document.getElementById('assessmentModules');
            
            if (selectedBank) {
                // Show loading state
                courseSelect.innerHTML = '<option value="" disabled>Loading courses...</option>';
                moduleSelect.innerHTML = '<option value="" disabled>Loading modules...</option>';
                courseSelect.disabled = true;
                moduleSelect.disabled = true;
                
                try {
                    const bank = await API.getBank(selectedBank);
                    
                    // Clear existing options
                    courseSelect.innerHTML = '';
                    moduleSelect.innerHTML = '';
                    
                    // Populate courses
                    if (bank.courses && bank.courses.length > 0) {
                        bank.courses.forEach(course => {
                            const option = document.createElement('option');
                            option.value = course;
                            option.textContent = course;
                            courseSelect.appendChild(option);
                        });
                    } else {
                        const option = document.createElement('option');
                        option.value = '';
                        option.textContent = 'No courses in this bank';
                        option.disabled = true;
                        courseSelect.appendChild(option);
                    }
                    
                    // Populate modules
                    if (bank.modules && bank.modules.length > 0) {
                        bank.modules.forEach(module => {
                            const option = document.createElement('option');
                            option.value = module;
                            option.textContent = module;
                            moduleSelect.appendChild(option);
                        });
                    } else {
                        const option = document.createElement('option');
                        option.value = '';
                        option.textContent = 'No modules in this bank';
                        option.disabled = true;
                        moduleSelect.appendChild(option);
                    }
                    
                    courseSelect.disabled = false;
                    moduleSelect.disabled = false;
                } catch (error) {
                    courseSelect.innerHTML = '<option value="" disabled>Error loading courses</option>';
                    moduleSelect.innerHTML = '<option value="" disabled>Error loading modules</option>';
                    showAlert('Failed to load bank details: ' + error.message, 'error');
                }
            } else {
                // Clear dropdowns if no bank selected
                courseSelect.innerHTML = '<option value="" disabled>Select a bank first</option>';
                moduleSelect.innerHTML = '<option value="" disabled>Select a bank first</option>';
                courseSelect.disabled = true;
                moduleSelect.disabled = true;
            }
        });
    });
    
    document.getElementById('createAssessmentForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        // Get selected courses and modules from dropdowns
        const courseSelect = document.getElementById('assessmentCourses');
        const moduleSelect = document.getElementById('assessmentModules');
        const courses = Array.from(courseSelect.selectedOptions).map(opt => opt.value).filter(v => v);
        const modules = Array.from(moduleSelect.selectedOptions).map(opt => opt.value).filter(v => v);
        const isDynamic = document.getElementById('assessmentDynamic').value === 'true';
        
        showLoading();
        try {
            const sessionId = await API.createAssessment(
                document.getElementById('assessmentUser').value,
                {
                    bank: document.getElementById('assessmentBank').value,
                    client: 'testertest',
                    user: document.getElementById('assessmentUser').value,
                    query: {
                        course: courses.length > 0 ? courses : [],
                        module: modules.length > 0 ? modules : []
                    },
                    dynamic: isDynamic,
                    max_score: parseInt(document.getElementById('assessmentMaxScore').value) || 100,
                    max_questions: parseInt(document.getElementById('assessmentMaxQuestions').value) || 20,
                    starter_difficulty: parseInt(document.getElementById('assessmentStarterDifficulty').value) || 3,
                    assessment: true
                }
            );
            showAlert('Assessment created successfully', 'success');
            closeModal();
            loadAssessments();
        } catch (error) {
            showAlert('Failed to create assessment: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    });
}

// Drafts
async function loadDrafts() {
    showLoading();
    try {
        const drafts = await API.getAllDrafts();
        const grid = document.getElementById('draftsGrid');
        grid.innerHTML = '';

        if (drafts && drafts.length > 0) {
            drafts.forEach(draft => {
                const card = document.createElement('div');
                card.className = 'card';
                card.innerHTML = `
                    <div style="display: flex; flex-direction: column; height: 100%;">
                        <div style="flex: 1;">
                            <h3 style="margin-bottom: 12px; color: var(--gold);">${draft.bank || 'Unnamed Draft'}</h3>
                            <p style="color: var(--text-gray); margin-bottom: 8px;">Questions: ${draft.question_list?.length || 0}</p>
                            <p style="color: var(--text-gray); margin-bottom: 8px;">Dynamic: ${draft.dynamic ? 'Yes' : 'No'}</p>
                            <p style="color: var(--text-gray); margin-bottom: 16px;">Max Score: ${draft.max_score || 'N/A'}</p>
                        </div>
                        <div class="flex gap-2" style="margin-top: auto;">
                            <button class="btn btn-small btn-secondary" onclick="viewDraft('${draft._id}')">View</button>
                            <button class="btn btn-small btn-secondary" onclick="assignDraft('${draft._id}')">Assign</button>
                            <button class="btn btn-small btn-secondary" onclick="editDraft('${draft._id}')">Edit</button>
                            <button class="btn btn-small btn-danger" onclick="deleteDraftConfirm('${draft._id}')">Delete</button>
                        </div>
                    </div>
                `;
                grid.appendChild(card);
            });
        } else {
            grid.innerHTML = '<div class="card"><p style="color: var(--text-gray); text-align: center;">No drafts found</p></div>';
        }
    } catch (error) {
        showAlert('Failed to load drafts: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

function showCreateDraftModal() {
    const modal = createModal('Create Assessment Draft', `
        <form id="createDraftForm">
            <div class="form-group">
                <label class="form-label">Select Bank</label>
                <select class="form-select" id="draftBank" required></select>
            </div>
            <div class="form-group">
                <label class="form-label">Dynamic Assessment</label>
                <select class="form-select" id="draftDynamic">
                    <option value="false">Static</option>
                    <option value="true">Dynamic (Adaptive)</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Max Score (for dynamic)</label>
                <input type="number" class="form-input" id="draftMaxScore" value="100">
            </div>
            <div class="form-group">
                <label class="form-label">Max Questions</label>
                <input type="number" class="form-input" id="draftMaxQuestions" value="20">
            </div>
            <div class="form-group">
                <label class="form-label">Starter Difficulty (1-5, for dynamic)</label>
                <input type="number" class="form-input" id="draftStarterDifficulty" min="1" max="5" value="3">
            </div>
            <div class="form-group">
                <label class="form-label">Course Filter (hold Ctrl/Cmd to select multiple)</label>
                <select class="form-select" id="draftCourses" multiple style="height: 120px;" disabled>
                    <option value="" disabled>Select a bank first</option>
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Module Filter (hold Ctrl/Cmd to select multiple)</label>
                <select class="form-select" id="draftModules" multiple style="height: 120px;" disabled>
                    <option value="" disabled>Select a bank first</option>
                </select>
            </div>
            <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Create Draft</button>
            </div>
        </form>
    `);
    
    // Load banks
    API.getAllBanks().then(banks => {
        const bankSelect = document.getElementById('draftBank');
        banks?.forEach(bank => {
            const option = document.createElement('option');
            option.value = bank.name;
            option.textContent = bank.name;
            bankSelect.appendChild(option);
        });
        
        // Add event listener to load courses and modules when bank is selected
        bankSelect.addEventListener('change', async function() {
            const selectedBank = this.value;
            const courseSelect = document.getElementById('draftCourses');
            const moduleSelect = document.getElementById('draftModules');
            
            if (selectedBank) {
                // Show loading state
                courseSelect.innerHTML = '<option value="" disabled>Loading courses...</option>';
                moduleSelect.innerHTML = '<option value="" disabled>Loading modules...</option>';
                courseSelect.disabled = true;
                moduleSelect.disabled = true;
                
                try {
                    const bank = await API.getBank(selectedBank);
                    
                    // Clear existing options
                    courseSelect.innerHTML = '';
                    moduleSelect.innerHTML = '';
                    
                    // Populate courses
                    if (bank.courses && bank.courses.length > 0) {
                        bank.courses.forEach(course => {
                            const option = document.createElement('option');
                            option.value = course;
                            option.textContent = course;
                            courseSelect.appendChild(option);
                        });
                    } else {
                        const option = document.createElement('option');
                        option.value = '';
                        option.textContent = 'No courses in this bank';
                        option.disabled = true;
                        courseSelect.appendChild(option);
                    }
                    
                    // Populate modules
                    if (bank.modules && bank.modules.length > 0) {
                        bank.modules.forEach(module => {
                            const option = document.createElement('option');
                            option.value = module;
                            option.textContent = module;
                            moduleSelect.appendChild(option);
                        });
                    } else {
                        const option = document.createElement('option');
                        option.value = '';
                        option.textContent = 'No modules in this bank';
                        option.disabled = true;
                        moduleSelect.appendChild(option);
                    }
                    
                    courseSelect.disabled = false;
                    moduleSelect.disabled = false;
                } catch (error) {
                    courseSelect.innerHTML = '<option value="" disabled>Error loading courses</option>';
                    moduleSelect.innerHTML = '<option value="" disabled>Error loading modules</option>';
                    showAlert('Failed to load bank details: ' + error.message, 'error');
                }
            } else {
                // Clear dropdowns if no bank selected
                courseSelect.innerHTML = '<option value="" disabled>Select a bank first</option>';
                moduleSelect.innerHTML = '<option value="" disabled>Select a bank first</option>';
                courseSelect.disabled = true;
                moduleSelect.disabled = true;
            }
        });
    });
    
    document.getElementById('createDraftForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const selectedBank = document.getElementById('draftBank').value;
        const courseSelect = document.getElementById('draftCourses');
        const moduleSelect = document.getElementById('draftModules');
        const courses = Array.from(courseSelect.selectedOptions).map(opt => opt.value).filter(v => v);
        const modules = Array.from(moduleSelect.selectedOptions).map(opt => opt.value).filter(v => v);
        const isDynamic = document.getElementById('draftDynamic').value === 'true';
        
        showLoading();
        try {
            // First, get the questions from the bank based on filters
            const query = {
                course: courses.length > 0 ? courses : null,
                module: modules.length > 0 ? modules : null
            };
            
            const questions = await API.searchQuestions(selectedBank, query);
            
            // Create the draft
            const draftId = await API.createDraft({
                bank: selectedBank,
                client: 'testertest',
                question_list: questions || [],
                dynamic: isDynamic,
                max_score: parseInt(document.getElementById('draftMaxScore').value) || 100,
                max_questions: parseInt(document.getElementById('draftMaxQuestions').value) || 20,
                starter_difficulty: parseInt(document.getElementById('draftStarterDifficulty').value) || 3,
                users: []
            });
            
            showAlert('Draft created successfully', 'success');
            closeModal();
            loadDrafts();
        } catch (error) {
            showAlert('Failed to create draft: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    });
}

async function assignDraft(draftId) {
    showLoading();
    try {
        const [draft, users] = await Promise.all([
            API.getDraft(draftId),
            API.getUsers({})
        ]);
        
        const modal = createModal('Assign Draft', `
            <form id="assignDraftForm">
                <div class="form-group">
                    <label class="form-label">Select Users (hold Ctrl/Cmd to select multiple)</label>
                    <select class="form-select" id="draftUsers" multiple style="height: 200px;">
                        ${users?.map(u => `<option value="${u._id}">${u.user_name || u._id}</option>`).join('')}
                    </select>
                </div>
                <div class="flex gap-2" style="justify-content: flex-end; margin-top: 24px;">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Assign</button>
                </div>
            </form>
        `);
        
        document.getElementById('assignDraftForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const selectedUsers = Array.from(document.getElementById('draftUsers').selectedOptions).map(o => o.value);
            
            showLoading();
            try {
                await API.assignDraft(draftId, selectedUsers);
                showAlert('Draft assigned successfully', 'success');
                closeModal();
            } catch (error) {
                showAlert('Failed to assign draft: ' + error.message, 'error');
            } finally {
                hideLoading();
            }
        });
    } catch (error) {
        showAlert('Failed to load draft: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

async function deleteDraftConfirm(draftId) {
    if (confirm('Are you sure you want to delete this draft?')) {
        showLoading();
        try {
            await API.deleteDraft(draftId);
            showAlert('Draft deleted successfully', 'success');
            loadDrafts();
        } catch (error) {
            showAlert('Failed to delete draft: ' + error.message, 'error');
        } finally {
            hideLoading();
        }
    }
}

// Progress
async function loadUsersForProgress() {
    try {
        const users = await API.getUsers({});
        const select = document.getElementById('progressUserSelect');
        select.innerHTML = '<option value="">Select Student...</option>';
        
        users?.forEach(user => {
            const option = document.createElement('option');
            option.value = user._id;
            option.textContent = user.user_name || user._id;
            select.appendChild(option);
        });
    } catch (error) {
        showAlert('Failed to load users: ' + error.message, 'error');
    }
}

async function loadUserProgress() {
    const userId = document.getElementById('progressUserSelect').value;
    if (!userId) return;
    
    showLoading();
    try {
        const [user, assessments, practice, upcoming] = await Promise.all([
            API.getUser(userId),
            API.getUserAssessments(userId),
            API.getUserPractice(userId),
            API.getUserUpcoming(userId)
        ]);
        
        const content = document.getElementById('progressContent');
        content.innerHTML = `
            <div class="card mb-3">
                <h2 style="margin-bottom: 16px; color: var(--gold);">${user.user_name || user._id}</h2>
                <div class="grid-3">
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
                </div>
            </div>
            <div class="card">
                <h3 style="margin-bottom: 16px; color: var(--gold);">Recent Assessments</h3>
                ${assessments && assessments.length > 0 ? assessments.slice(0, 5).map(a => `
                    <div style="padding: 12px; border-bottom: 1px solid rgba(255,255,255,0.1);">
                        <div class="flex-between">
                            <div>
                                <div style="font-weight: 600;">${a.bank}</div>
                                <div style="font-size: 12px; color: var(--text-gray);">
                                    Score: ${a.total_score || 0} / ${a.max_score || 0} | 
                                    Status: ${a.status} | 
                                    ${a.time_taken ? 'Time: ' + formatDuration(a.time_taken) : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                `).join('') : '<p style="color: var(--text-gray);">No assessments yet</p>'}
            </div>
        `;
    } catch (error) {
        showAlert('Failed to load progress: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// Modal utilities
function createModal(title, content) {
    const container = document.getElementById('modalContainer');
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title">${title}</h2>
                <button class="modal-close" onclick="closeModal()">&times;</button>
            </div>
            ${content}
        </div>
    `;
    container.innerHTML = '';
    container.appendChild(modal);
    return modal;
}

function closeModal() {
    document.getElementById('modalContainer').innerHTML = '';
}

