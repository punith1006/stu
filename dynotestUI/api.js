// API Communication Layer
const API_BASE = 'https://stu.globalknowledgetech.com:14003';
const CLIENT_ID = 'testertest';

class API {
    static async request(endpoint, options = {}) {
        const url = `${API_BASE}${endpoint}`;
        const timeout = options.timeout || 30000; // 30 second default timeout
        
        // Create AbortController for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);
        
        const config = {
            ...options,
            signal: controller.signal,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        };

        try {
            const response = await fetch(url, config);
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: response.statusText }));
                throw new Error(error.detail || `HTTP ${response.status}`);
            }

            // Handle empty responses
            const text = await response.text();
            if (!text) return null;
            
            try {
                return JSON.parse(text);
            } catch {
                return text;
            }
        } catch (error) {
            clearTimeout(timeoutId);
            console.error('API Error:', error);
            
            // Provide more specific error messages
            if (error.name === 'AbortError') {
                throw new Error('Request timed out. Please check your connection and try again.');
            } else if (error.message.includes('Failed to fetch') || error.message.includes('ERR_CONNECTION_TIMED_OUT')) {
                throw new Error('Connection timed out. The server may be unreachable. Please check your internet connection and try again.');
            } else if (error.message.includes('NetworkError') || error.message.includes('ERR_INTERNET_DISCONNECTED')) {
                throw new Error('No internet connection. Please check your network settings.');
            } else {
                throw error;
            }
        }
    }

    static async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    static async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    static async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    static async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    // Client Management
    static async createClient(clientName) {
        return this.post(`/clients/create?client=${clientName}`);
    }

    static async deleteClient(client) {
        return this.post(`/${client}/delete`);
    }

    // User Management
    static async createUser(user) {
        return this.post(`/${CLIENT_ID}/users/create`, user);
    }

    static async getUser(userId) {
        return this.get(`/${CLIENT_ID}/users/${userId}`);
    }

    static async getUsers(filter = {}) {
        return this.post(`/${CLIENT_ID}/users`, filter);
    }

    static async updateUser(userId, updates) {
        return this.put(`/${CLIENT_ID}/users/${userId}`, updates);
    }

    static async deleteUser(userId) {
        return this.delete(`/${CLIENT_ID}/users/${userId}`);
    }

    static async getUserUpcoming(userId) {
        return this.get(`/${CLIENT_ID}/users/${userId}/upcoming`);
    }

    static async getUserAssessments(userId) {
        return this.get(`/${CLIENT_ID}/users/${userId}/assessments`);
    }

    static async getUserPractice(userId) {
        return this.get(`/${CLIENT_ID}/users/${userId}/practice`);
    }

    static async getUserSessions(userId) {
        return this.get(`/${CLIENT_ID}/users/${userId}/sessions`);
    }

    // Question Bank Management
    static async createBank(bank) {
        return this.post(`/${CLIENT_ID}/createbank`, bank);
    }

    static async getAllBanks() {
        return this.get(`/${CLIENT_ID}/banks`);
    }

    static async getBank(bankName) {
        return this.get(`/${CLIENT_ID}/${bankName}`);
    }

    static async updateBank(bankName, updates) {
        return this.put(`/${CLIENT_ID}/${bankName}`, updates);
    }

    static async deleteBank(bankName) {
        return this.delete(`/${CLIENT_ID}/${bankName}`);
    }

    static async getSampleFile(ftype) {
        return `${API_BASE}/${CLIENT_ID}/sample/${ftype}`;
    }

    // Question Management
    static async addQuestions(bankName, questions) {
        return this.post(`/${CLIENT_ID}/${bankName}/add`, questions);
    }

    static async uploadQuestions(bankName, file) {
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch(`${API_BASE}/${CLIENT_ID}/${bankName}/upload`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ detail: response.statusText }));
            throw new Error(error.detail || `HTTP ${response.status}`);
        }

        return await response.text();
    }

    static async searchQuestions(bankName, query) {
        return this.post(`/${CLIENT_ID}/${bankName}/search`, query);
    }

    static async getQuestions(bankName, questionIds) {
        return this.post(`/${CLIENT_ID}/${bankName}/get`, { id_list: questionIds });
    }

    static async updateQuestions(bankName, questions) {
        return this.put(`/${CLIENT_ID}/${bankName}/update`, { questionlist: questions });
    }

    static async moveQuestions(bankName, questionIds, newBank) {
        return this.put(`/client/${bankName}/move?new_bank=${newBank}`, { id_list: questionIds });
    }

    static async deleteQuestions(bankName, questionIds) {
        return this.request(`/${CLIENT_ID}/${bankName}/delete`, {
            method: 'DELETE',
            body: JSON.stringify({ id_list: questionIds })
        });
    }

    // Assessment Management
    static async createAssessment(userId, session) {
        return this.post(`/${CLIENT_ID}/assessment/${userId}/create`, session);
    }

    static async startAssessment(sessionId, shuffle = false) {
        return this.get(`/${CLIENT_ID}/assessment/${sessionId}/start?shuffle=${shuffle}`);
    }

    static async submitAssessment(sessionId, answers) {
        return this.post(`/${CLIENT_ID}/assessment/${sessionId}/submit`, answers);
    }

    static async nextAssessmentQuestion(sessionId, entry) {
        return this.post(`/${CLIENT_ID}/assessment/${sessionId}/next`, entry);
    }

    static async finishAssessment(sessionId) {
        return this.post(`/${CLIENT_ID}/assessment/${sessionId}/finish`);
    }

    static async deleteAssessment(sessionId) {
        return this.delete(`/${CLIENT_ID}/assessment/${sessionId}/delete`);
    }

    // Draft Management
    static async createDraft(draft) {
        return this.post(`/${CLIENT_ID}/draft`, draft);
    }

    static async getDraft(draftId) {
        return this.get(`/${CLIENT_ID}/draft/${draftId}`);
    }

    static async getAllDrafts() {
        return this.get(`/${CLIENT_ID}/drafts/all`);
    }

    static async updateDraft(draftId, draft) {
        return this.put(`/${CLIENT_ID}/draft/${draftId}`, draft);
    }

    static async deleteDraft(draftId) {
        return this.delete(`/${CLIENT_ID}/draft/${draftId}`);
    }

    static async assignDraft(draftId, userList) {
        return this.post(`/${CLIENT_ID}/draft/${draftId}/assign`, { userlist: userList });
    }

    // Practice Management
    static async createPractice(userId, session) {
        return this.post(`/${CLIENT_ID}/practice/${userId}/create`, session);
    }

    static async startPractice(sessionId) {
        return this.get(`/${CLIENT_ID}/practice/${sessionId}/start`);
    }

    static async nextPracticeQuestion(sessionId, entry) {
        return this.post(`/${CLIENT_ID}/practice/${sessionId}/next`, entry);
    }

    static async deletePractice(sessionId) {
        return this.delete(`/${CLIENT_ID}/practice/${sessionId}/delete`);
    }
}

// Utility Functions
function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.add('active');
}

function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.remove('active');
}

function showAlert(message, type = 'info') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '10000';
    alert.style.minWidth = '300px';
    alert.style.maxWidth = '500px';
    
    const container = document.querySelector('.main-content') || document.querySelector('.container') || document.body;
    if (container === document.body) {
        container.appendChild(alert);
    } else {
        container.insertBefore(alert, container.firstChild);
    }
    
    setTimeout(() => {
        alert.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => alert.remove(), 300);
    }, 5000);
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
}

function formatDuration(durationString) {
    if (!durationString) return 'N/A';
    // Parse duration string like "0:05:23.123456"
    const parts = durationString.split(':');
    if (parts.length === 3) {
        const hours = parseInt(parts[0]);
        const minutes = parseInt(parts[1]);
        const seconds = Math.floor(parseFloat(parts[2]));
        if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
        if (minutes > 0) return `${minutes}m ${seconds}s`;
        return `${seconds}s`;
    }
    return durationString;
}

