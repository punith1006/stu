# Dynamic Testing API - Complete Documentation

## Overview
This is a FastAPI-based dynamic testing system that incorporates spaced repetition (FSRS algorithm) for effective practice sessions and adaptive difficulty for assessments. The system uses MongoDB for data storage and supports multi-tenant client databases.

---

## Architecture

### Database Structure
- **Client Databases**: Each client has its own MongoDB database (`{client}_bank`)
- **Collections per Client**:
  - `users`: User accounts with learning metrics
  - `sessions`: Assessment and practice sessions
  - `drafts`: Assessment draft templates
  - `bankindex`: Question bank metadata
  - `{bank_name}`: Individual question bank collections

### Key Components
- **main.py**: FastAPI application with all endpoints
- **test_mongo.py**: Database models and operations
- **glados.py**: Spaced repetition logic and assessment algorithms
- **FSRS Library**: Free Spaced Repetition Scheduler for card scheduling

---

## TEACHER'S PERSPECTIVE

### 1. Client Management

#### Create Client Database
**Endpoint**: `POST /clients/create`
- Creates a new client database with necessary collections
- Returns confirmation message
- **Collections created**: `sessions`, `users`, `bankindex`

#### Delete Client Database
**Endpoint**: `POST /{client}/delete`
- **WARNING**: Permanently deletes entire client database
- All users, sessions, and question banks are removed

---

### 2. User Management

#### Create User
**Endpoint**: `POST /{client}/users/create`
**Request Body**:
```json
{
  "user_name": "Student Name",
  "client": "client_id",
  "user_courses": ["COURSE101"],
  "user_modules": ["COURSE101-M1"]
}
```
- Creates a new user account
- Assigns courses and modules the user can access
- Returns `user_uuid`

#### Get User Details
**Endpoint**: `GET /{client}/users/{user_id}`
- Returns complete user profile including:
  - Learning metrics (question_metrics)
  - Difficulty performance metrics
  - Course/module access

#### List Users
**Endpoint**: `POST /{client}/users`
**Request Body**:
```json
{
  "courses": ["COURSE101"],
  "modules": ["COURSE101-M1"]
}
```
- Filters users by courses/modules
- Returns list of matching users

#### Update User
**Endpoint**: `PUT /{client}/users/{user_id}`
**Request Body**:
```json
{
  "user_name": "New Name",
  "courses": ["COURSE101", "COURSE102"],
  "modules": ["COURSE101-M1", "COURSE101-M2"]
}
```
- Updates user's accessible courses and modules
- **Note**: Must send complete lists, not just additions

#### Delete User
**Endpoint**: `DELETE /{client}/users/{user_id}`
- Removes user from system
- User's learning history is deleted

---

### 3. Question Bank Management

#### Create Question Bank
**Endpoint**: `POST /{client}/createbank`
**Request Body**:
```json
{
  "name": "Physics_101_Bank",
  "positive_weights": [1, 1.5, 2, 2.5, 3],
  "negative_weights": [0.75, 1.25, 1.75, 2.25, 2.75],
  "client": "client_id"
}
```
- Creates empty question bank
- Sets scoring weights for different difficulty levels (1-5)
- Positive weights: points for correct answers
- Negative weights: points deducted for incorrect answers

#### List All Banks
**Endpoint**: `GET /{client}/banks`
- Returns all question banks for the client
- Includes metadata: name, question count, creation date, etc.

#### Get Bank Details
**Endpoint**: `GET /{client}/{bank}`
- Returns complete bank with all questions
- Includes bank metadata and full question list

#### Update Bank
**Endpoint**: `PUT /{client}/{bank}`
**Request Body**:
```json
{
  "name": "New_Bank_Name",
  "positive_weights": [1, 1.5, 2, 2.5, 3],
  "negative_weights": [0.75, 1.25, 1.75, 2.25, 2.75]
}
```
- Updates bank name and/or scoring weights
- All fields optional

#### Delete Bank
**Endpoint**: `DELETE /{client}/{bank}`
- Permanently deletes question bank and all questions

---

### 4. Question Management

#### Add Questions (JSON)
**Endpoint**: `POST /{client}/{bank}/add`
**Request Body**: Array of question objects
```json
[
  {
    "question_content": "What is the speed of light?",
    "question_options": {
      "a": "300,000 km/s",
      "b": "150,000 km/s",
      "c": "450,000 km/s",
      "d": "600,000 km/s"
    },
    "question_answer": "a",
    "difficulty_rating": 2,
    "question_subjects": ["Physics", "Optics"],
    "course": "PHY101",
    "module": "PHY101-M1"
  }
]
```
- Adds questions to bank
- Each question requires: content, options (a-d), answer, difficulty (1-5), subjects, course, module

#### Upload Questions (File)
**Endpoint**: `POST /{client}/{bank}/upload`
- Uploads CSV or XLSX file
- File format must match sample template
- Columns: Question_content, a, b, c, d, Question_answer, Diff, Subject1, Subject2, Course_id, Module_id

#### Get Sample File
**Endpoint**: `GET /{client}/sample/{ftype}`
- Downloads sample CSV or XLSX template
- `ftype` can be "csv" or "xlsx"

#### Search Questions
**Endpoint**: `POST /{client}/{bank}/search`
**Request Body**:
```json
{
  "subjects": ["Physics"],
  "difficulty": [1, 2, 3],
  "course": ["PHY101"],
  "modules": ["PHY101-M1"]
}
```
- Searches bank by filters
- **Course is mandatory**, others optional
- Returns matching questions

#### Get Questions by ID
**Endpoint**: `POST /{client}/{bank}/get`
**Request Body**:
```json
{
  "id_list": ["question_id_1", "question_id_2"]
}
```
- Retrieves specific questions by their IDs

#### Update Questions
**Endpoint**: `PUT /{client}/{bank}/update`
**Request Body**:
```json
{
  "questionlist": [
    {
      "_id": "question_id",
      "question_content": "Updated question",
      ...
    }
  ]
}
```
- Updates existing questions
- Must include `_id` for each question

#### Move Questions Between Banks
**Endpoint**: `PUT /client/{bank}/move`
**Query Parameters**: `new_bank`
**Request Body**:
```json
{
  "id_list": ["question_id_1", "question_id_2"]
}
```
- Transfers questions from one bank to another

#### Delete Questions
**Endpoint**: `DELETE /{client}/{bank}/delete`
**Request Body**:
```json
{
  "id_list": ["question_id_1", "question_id_2"]
}
```
- Removes questions from bank

---

### 5. Assessment Management

#### Create Assessment Session
**Endpoint**: `POST /{client}/assessment/{user_id}/create`
**Request Body**: Session object
```json
{
  "bank": "Physics_101_Bank",
  "client": "client_id",
  "user": "user_id",
  "query": {
    "course": ["PHY101"],
    "module": ["PHY101-M1"],
    "difficulty": [1, 2, 3],
    "subjects": ["Physics"]
  },
  "dynamic": true,
  "max_score": 100,
  "max_questions": 20,
  "starter_difficulty": 3,
  "timed": false
}
```
- Creates assessment session for specific user
- `query` filters questions from bank
- `dynamic`: true = adaptive difficulty, false = static
- `max_score`: Target score for dynamic assessments
- `max_questions`: Maximum questions to ask
- `starter_difficulty`: Initial difficulty (1-5) for dynamic assessments
- Returns `session_id`

#### Start Assessment
**Endpoint**: `GET /{client}/assessment/{session_id}/start`
**Query Parameters**: `shuffle` (boolean)
- **Static Mode** (`dynamic=false`):
  - Returns full question list
  - If `shuffle=true`, questions are randomized
- **Dynamic Mode** (`dynamic=true`):
  - Returns first question only
  - Questions reordered by starter_difficulty
  - Subsequent questions delivered one at a time

#### Submit Answer (Dynamic Assessment)
**Endpoint**: `POST /{client}/assessment/{session_id}/next`
**Request Body**:
```json
{
  "question_id": "question_id",
  "answer_selection": "a"
}
```
- Submits answer for current question
- **First 3 questions**: Simple scoring (+1 correct, -1 incorrect)
- **After 3 questions**: Adaptive difficulty algorithm activates
  - Calculates adaptive index based on recent performance
  - Adjusts difficulty up/down based on performance
  - Selects next question matching target difficulty
- Returns next question or completion message

#### Submit Assessment (Static Mode)
**Endpoint**: `POST /{client}/assessment/{session_id}/submit`
**Request Body**: Array of answers
```json
[
  {
    "questionid": "question_id_1",
    "option": "a"
  },
  {
    "questionid": "question_id_2",
    "option": "b"
  }
]
```
- Submits all answers at once
- Calculates final score
- Returns results:
  - `session_id`
  - `total_score`
  - `attempted`
  - `average` (score_average)

#### Finish Assessment Early
**Endpoint**: `POST /{client}/assessment/{session_id}/finish`
- Allows premature completion
- Calculates final scores:
  - `relative_score`: (total_score/max_score) * 100
  - `efficiency_score`: Based on questions answered
  - `performance_score`: Weighted combination of relative_score, efficiency_score, and consistency bonus

#### Delete Assessment
**Endpoint**: `DELETE /{client}/assessment/{session_id}/delete`
- Removes assessment session

#### Get User Assessments
**Endpoint**: `GET /{client}/users/{user_id}/assessments`
- Returns all assessment sessions for user

---

### 6. Assessment Drafts (Template System)

#### Create Draft
**Endpoint**: `POST /{client}/draft`
**Request Body**: SessionDraft object
```json
{
  "users": [],
  "bank": "Physics_101_Bank",
  "client": "client_id",
  "question_list": [...],
  "dynamic": true,
  "max_score": 100,
  "max_questions": 20,
  "starter_difficulty": 3
}
```
- Creates reusable assessment template
- Can assign to multiple users later
- Returns `draft_id`

#### Get Draft
**Endpoint**: `GET /{client}/draft/{draft_id}`
- Retrieves draft details

#### List All Drafts
**Endpoint**: `GET /{client}/drafts/all`
- Returns all drafts for client

#### Update Draft
**Endpoint**: `PUT /{client}/draft/{draft_id}`
- Updates draft configuration

#### Delete Draft
**Endpoint**: `DELETE /{client}/draft/{draft_id}`
- Removes draft

#### Assign Draft to Users
**Endpoint**: `POST /{client}/draft/{draft_id}/assign`
**Request Body**:
```json
{
  "userlist": ["user_id_1", "user_id_2"]
}
```
- Creates assessment sessions for multiple users from draft
- Returns list of created `session_id`s
- If no userlist provided, uses draft's `users` field

---

### 7. Viewing Student Progress

#### Get User Sessions
**Endpoint**: `GET /{client}/users/{user_id}/sessions`
- Returns all sessions (assessments + practice)

#### Get User Practice Sessions
**Endpoint**: `GET /{client}/users/{user_id}/practice`
- Returns only practice sessions

#### Get User Upcoming Cards
**Endpoint**: `GET /{client}/users/{user_id}/upcoming`
- Returns cards due for review (spaced repetition)
- Sorted by due date
- Shows when each question should be reviewed next

---

## STUDENT'S PERSPECTIVE

### 1. Taking Assessments

#### Starting an Assessment
1. Teacher creates assessment session for student
2. Student receives `session_id`
3. **Start Assessment**: `GET /{client}/assessment/{session_id}/start?shuffle=false`
   - Returns questions (all for static, first for dynamic)

#### Answering Questions

**Static Assessment**:
- Receives all questions at once
- Answers all questions
- Submits all answers: `POST /{client}/assessment/{session_id}/submit`
- Receives immediate results

**Dynamic Assessment**:
- Receives one question at a time
- Answers question: `POST /{client}/assessment/{session_id}/next`
- System adapts difficulty based on performance
- Continues until:
  - `max_score` reached, OR
  - `max_questions` answered, OR
  - Student finishes early: `POST /{client}/assessment/{session_id}/finish`
- Receives final scores:
  - `relative_score`: Percentage of max score achieved
  - `efficiency_score`: Efficiency metric
  - `performance_score`: Overall performance score

---

### 2. Practice Sessions (Spaced Repetition)

#### Creating Practice Session
**Note**: Typically created by teacher, but student can request
**Endpoint**: `POST /{client}/practice/{user_id}/create`
**Request Body**: Session object (similar to assessment, but `assessment=false`)

#### Starting Practice
**Endpoint**: `GET /{client}/practice/{session_id}/start`
- Returns first question
- Questions ordered by spaced repetition algorithm:
  - New cards (never seen) appear first
  - Then cards due for review (sorted by due date)
  - Cards not due (>1 day away) are excluded

#### Answering Practice Questions
**Endpoint**: `POST /{client}/practice/{session_id}/next`
**Request Body**:
```json
{
  "answer_selection": "a",
  "answer_difficulty_selection": 2
}
```
- `answer_selection`: Selected option (a, b, c, d)
- `answer_difficulty_selection`: How difficult the question felt
  - 1 = Easy
  - 2 = Good
  - 3 = Hard
  - 4 = Again (if incorrect, automatically set to 4)

**What Happens**:
1. Answer correctness checked
2. FSRS algorithm updates card:
   - Calculates next review date based on difficulty selection
   - Updates card metrics (stability, difficulty, etc.)
3. User's difficulty metrics updated:
   - Running success rate for Easy/Medium/Hard questions
   - Total attempts tracked
4. Question list reordered:
   - New cards prioritized
   - Due cards sorted by due date
   - Future cards excluded
5. Returns next question or completion message

#### Practice Completion
When all questions completed or none due:
```json
{
  "message": "All cards complete!",
  "total_cards_covered": 15,
  "easy_cards_covered": 5,
  "medium_cards_covered": 7,
  "hard_cards_covered": 3
}
```

#### Viewing Upcoming Reviews
**Endpoint**: `GET /{client}/users/{user_id}/upcoming`
- Shows all cards due for review
- Sorted by due date (soonest first)
- Includes time until due

---

## Key Algorithms

### 1. Spaced Repetition (FSRS)
- Uses Free Spaced Repetition Scheduler algorithm
- Each question is a "card" with:
  - Stability: How well learned
  - Difficulty: How hard the question is
  - Due date: When to review next
- Based on student's difficulty selection (Easy/Good/Hard/Again), algorithm calculates optimal next review time
- Cards are automatically scheduled for optimal retention

### 2. Adaptive Difficulty (Dynamic Assessments)
- **Adaptive Index Calculation**:
  ```
  adapt_index = 1 - (1 / (0.5 * total_score + 0.5 * recent_correct))
  ```
- **Difficulty Adjustment**:
  - If `adapt_index > 0.7`: Increase difficulty (+1, max 5)
  - If `adapt_index < 0.4`: Decrease difficulty (-1, min 1)
- **Question Selection**: Next question matches target difficulty
- **Scoring**: Uses bank's positive/negative weights based on question difficulty

### 3. Scoring System

**Static Assessments**:
- Simple: +1 for correct, 0 for incorrect
- `score_average = total_score / total_questions`

**Dynamic Assessments**:
- Weighted scoring based on difficulty:
  - Correct answers: Uses `positive_weights[difficulty-1]`
  - Incorrect answers: Uses `negative_weights[difficulty-1]`
- Final scores:
  - `relative_score`: (total_score / max_score) * 100
  - `efficiency_score`: Based on questions answered vs. total
  - `performance_score`: Weighted combination with consistency bonus

---

## Data Models

### User Model
```python
{
  "_id": "uuid",
  "user_name": "string",
  "client": "string",
  "courses": ["course_id"],
  "modules": ["module_id"],
  "question_metrics": {
    "question_id": {
      # FSRS Card data (stability, difficulty, due date, etc.)
    }
  },
  "difficulty_metrics": {
    "Easy": {"total_attempts": int, "success_rate": float},
    "Medium": {"total_attempts": int, "success_rate": float},
    "Hard": {"total_attempts": int, "success_rate": float}
  }
}
```

### Session Model
```python
{
  "_id": "uuid",
  "user": "user_id",
  "bank": "bank_name",
  "client": "client_id",
  "question_list": [
    {
      "_id": "question_id",
      "question_content": "string",
      "question_options": {"a": "...", "b": "...", "c": "...", "d": "..."},
      "question_answer": "a",
      "difficulty_rating": 1-5,
      "user_answer": "a",  # Added during session
      "correct": true/false  # Added during session
    }
  ],
  "created": "datetime",
  "status": "Not Started" | "Started" | "Finished",
  "assessment": true/false,
  "dynamic": true/false,
  "started": "datetime",
  "answered": int,
  "total_score": float,
  "score_average": float,
  "max_score": int,
  "max_questions": int,
  "starter_difficulty": 1-5,
  "adapt_difficulty": 1-5,
  "adapt_index": float,
  "relative_score": float,
  "efficiency_score": float,
  "performance_score": float,
  "time_taken": "timedelta_string",
  # Practice-specific:
  "practice_new_cards": int,
  "practice_easy_cards": int,
  "practice_medium_cards": int,
  "practice_hard_cards": int
}
```

### Question Model
```python
{
  "_id": "uuid",
  "question_content": "string",
  "question_options": {
    "a": "string",
    "b": "string",
    "c": "string",
    "d": "string"
  },
  "question_answer": "a" | "b" | "c" | "d",
  "difficulty_rating": 1-5,
  "question_subjects": ["subject1", "subject2"],
  "course": "course_id",
  "module": "module_id",
  "client": "client_id"
}
```

---

## Workflow Examples

### Teacher Workflow: Creating and Assigning Assessment
1. Create question bank: `POST /{client}/createbank`
2. Add questions: `POST /{client}/{bank}/add` or upload file
3. Create assessment draft: `POST /{client}/draft`
4. Assign to students: `POST /{client}/draft/{draft_id}/assign`
5. Monitor progress: `GET /{client}/users/{user_id}/assessments`

### Student Workflow: Taking Assessment
1. Receive `session_id` from teacher
2. Start assessment: `GET /{client}/assessment/{session_id}/start`
3. Answer questions (one at a time for dynamic)
4. Submit answers: `POST /{client}/assessment/{session_id}/next` (dynamic) or `POST /{client}/assessment/{session_id}/submit` (static)
5. View results

### Student Workflow: Practice Session
1. Start practice: `GET /{client}/practice/{session_id}/start`
2. Answer question with difficulty rating: `POST /{client}/practice/{session_id}/next`
3. Continue until all cards complete
4. Check upcoming reviews: `GET /{client}/users/{user_id}/upcoming`
5. Practice again when cards are due

---

## Important Notes

1. **Client Isolation**: Each client has completely separate database
2. **Question Banks**: Stored in `{client}_bank` database, each bank is a collection
3. **Spaced Repetition**: Only applies to practice sessions, not assessments
4. **Dynamic Assessments**: Adaptive difficulty only activates after 3 questions
5. **Scoring Weights**: Must be set per question bank, affect dynamic assessment scoring
6. **User Access**: Controlled by courses/modules - users only see questions from their assigned courses/modules
7. **Session Status**: Tracks "Not Started", "Started", "Finished"
8. **Time Tracking**: Sessions track time taken from start to finish

