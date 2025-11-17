# Dynamic Testing Platform - UI Usage Guide

## 🚀 Getting Started

### Accessing the Platform
1. Navigate to the platform URL (typically `https://127.0.0.1:14003/home`)
2. You'll see the login screen with the Dynamic Tester logo

### Login Credentials

**Student Account:**
- Email: `student@school.com`
- Password: `12345678`

**Teacher Account:**
- Email: `teacher@school.com`
- Password: `87654321`

---

## 👨‍🎓 Student View

After logging in as a student, you'll see the student navigation bar with the following sections:

### 📊 Dashboard
- **Overview**: See your learning statistics at a glance
- **Pending Tests**: Number of assessments assigned to you
- **Cards Due Today**: Number of practice cards ready for review
- **Average Score**: Your overall performance average
- **Day Streak**: Consecutive days of practice
- **Upcoming Reviews**: List of cards scheduled for review
- **Recent Activity**: Your recent test and practice activity

### 📝 My Tests
- View all assessments assigned to you
- See test status (Pending, In Progress, Completed)
- Click "Start Test" to begin an assessment
- View test details including course, module, and question count

### 🎯 Practice
- **Start Practice Session**: Begin a spaced repetition practice session
- **Practice Flow**:
  1. Click "Start Practice" button
  2. Answer each question by selecting an option (A, B, C, or D)
  3. After answering, rate the difficulty:
     - **Easy**: You found it easy
     - **Good**: You got it right with some effort
     - **Hard**: You struggled but got it
     - **Again**: You got it wrong
  4. The system uses spaced repetition to schedule your next review
  5. Continue until all cards are reviewed

### 📈 Statistics
- **Performance Overview**:
  - Total Cards Reviewed
  - Mastery Rate (percentage)
  - Average Score
- **Difficulty Breakdown**: Visual bars showing your performance across Easy, Medium, and Hard questions

---

## 👨‍🏫 Teacher View

After logging in as a teacher, you'll see the teacher navigation bar with more administrative options:

### ⚙️ Settings (First Time Setup)
**IMPORTANT**: Before using the platform, configure your settings:

1. Click **"Settings"** in the navigation bar
2. Enter your **API Base URL**: `https://127.0.0.1:14003` (default)
3. Enter your **Client UUID**: `dfb53bce-eb4f-4916-9937-03f7ce9c6600` (default)
4. Click **"Save Configuration"**
5. You'll see a success message confirming the save

**Note**: These settings are saved in your browser's localStorage and persist across sessions.

### 📊 Dashboard
- **Overview Statistics**:
  - Total Question Banks
  - Total Users
  - Total Assessments
  - Total Practice Sessions
- Quick view of platform activity

### 📚 Question Banks
**Viewing Banks:**
- See a list of all question banks
- Click on a bank to view its details
- See question count, subjects, courses, and modules

**Creating a Bank:**
1. Click **"+ Create Bank"** button
2. Enter bank name
3. Configure positive and negative weights (optional)
4. Click "Create Bank"

**Managing Questions:**
- **Search Questions**: Filter by subjects, difficulty, course, or module
- **Upload Questions**: Upload CSV or XLSX files with questions
  - Use the sample file format (download from `/sample/csv` or `/sample/xlsx`)
  - Required columns: Question_content, a, b, c, d, Question_answer, Diff, Subject1, Subject2, Course_id, Module_id
- **View Questions**: Click on a bank to see all questions
- **Delete Questions**: Select questions and delete them

### 👥 Users
**Viewing Users:**
- See a list of all users
- Click on a user to view details
- See user's courses, modules, and statistics

**Creating a User:**
1. Click **"+ Create User"** button
2. Enter user name
3. Select courses (optional)
4. Select modules (optional)
5. Click "Create User"
6. Copy the generated User UUID for later use

**User Management:**
- **View Upcoming Cards**: See what cards are due for a user
- **Update User**: Modify user's courses and modules
- **Delete User**: Remove a user from the system

### 📝 Assessments
**Creating an Assessment:**
1. Click **"+ Create Assessment"** button
2. Select a question bank
3. Choose users to assign the assessment to
4. Configure assessment settings:
   - **Dynamic**: Enable adaptive difficulty
   - **Max Score**: Maximum points possible
   - **Timed**: Enable time limits
   - **Max Questions**: Maximum number of questions
   - **Starter Difficulty**: Initial difficulty level (for dynamic assessments)
5. Set filters (subjects, difficulty, course, module)
6. Click "Create Assessment"

**Assessment Types:**
- **Static**: Fixed set of questions, all shown at once
- **Dynamic**: Adaptive difficulty that adjusts based on performance

**Managing Assessments:**
- View all active assessments
- See assessment details and assigned users
- Delete assessments

### 🎯 Practice Sessions
**Creating Practice:**
1. Click **"+ Start Practice"** button
2. Select a question bank
3. Choose a user
4. Set filters for questions
5. Start the practice session

**Practice Features:**
- Spaced repetition algorithm schedules reviews
- Users rate difficulty after each question
- System adapts review schedule based on performance

---

## 🎨 General Features

### Theme Toggle
- Click the **🌙/☀️** button in the top-right corner
- Switch between light and dark modes
- Your preference is saved automatically

### Navigation
- Click any menu item in the navigation bar to switch sections
- The active section is highlighted
- Use the "Logout" button to sign out

### Messages & Feedback
- Success messages appear in green
- Error messages appear in red
- Info messages appear in blue
- Messages auto-dismiss after a few seconds

### Responsive Design
- The UI adapts to different screen sizes
- Works on desktop, tablet, and mobile devices
- Use touch gestures on mobile devices

---

## 📋 Quick Reference

### File Upload Format (CSV/XLSX)
Required columns:
- `Question_content`: The question text
- `a`, `b`, `c`, `d`: The four answer options
- `Question_answer`: The correct answer (a, b, c, or d)
- `Diff`: Difficulty rating (1=Easy, 2=Medium, 3=Hard)
- `Subject1`, `Subject2`: Subject tags
- `Course_id`: Course identifier
- `Module_id`: Module identifier

### API Endpoints Used
- All API calls use the configured API Base URL
- Client UUID is automatically included in requests
- The UI handles authentication and error responses

---

## 🔧 Troubleshooting

### Settings Not Saving
- Make sure you're logged in as a teacher
- Check browser console for errors
- Verify API URL is correct and accessible

### Questions Not Loading
- Verify Client UUID is correct
- Check that question banks exist
- Ensure API server is running

### Practice Cards Not Showing
- Verify user has been assigned to courses/modules
- Check that questions exist in the selected bank
- Ensure user has completed initial setup

### Can't See Changes After Upload
- Hard refresh the page (Ctrl+Shift+R or Cmd+Shift+R)
- Clear browser cache
- Restart the API server

---

## 💡 Tips

1. **First Time Setup**: Always configure Settings before using other features
2. **User Management**: Create users first, then assign them to assessments
3. **Question Banks**: Organize questions by creating separate banks for different subjects
4. **Practice Sessions**: Regular practice improves retention through spaced repetition
5. **Dynamic Assessments**: Use dynamic mode for adaptive testing that adjusts to student level

---

## 🆘 Need Help?

- Check the browser console (F12) for error messages
- Verify API server is running and accessible
- Ensure all required fields are filled when creating resources
- Check that file uploads match the required format

