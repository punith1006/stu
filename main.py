from fastapi import FastAPI, HTTPException, Query, File, UploadFile, Form, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi.responses import HTMLResponse, FileResponse
from starlette.responses import Response
from pydantic import BaseModel, Field
import test_mongo as tm
from test_mongo import *
import pandas, random, asyncio
import glados
from datetime import timezone
import random, pprint
import traceback
import os

app = FastAPI(title="Dynamic Tester API",
              description="A dynamic testing api that incorporates Spaced Repetition for effective practice.")

origins = [
    '*'
]

app = FastAPI()

# Also add CORS if needed
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins
    allow_credentials=False,  # Must be False when using allow_origins=["*"]
    allow_methods=["*"],
    allow_headers=["*"],
)

class RemoveXFrameOptionsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        # Remove all frame-blocking headers (case-insensitive check)
        headers_to_remove = ['X-Frame-Options', 'Frame-Options', 'x-frame-options', 'frame-options']
        for header in list(response.headers.keys()):
            if header.lower() in [h.lower() for h in headers_to_remove]:
                del response.headers[header]
        
        # Handle Content-Security-Policy header
        # Remove frame-ancestors directive entirely - if CSP exists, remove only frame-ancestors
        # If no CSP exists, don't add one (absence of frame-ancestors allows embedding)
        csp_header_key = None
        existing_csp = ''
        for key in response.headers.keys():
            if key.lower() == 'content-security-policy':
                csp_header_key = key
                existing_csp = response.headers[key]
                break
        
        if existing_csp:
            # Parse and rebuild CSP, removing frame-ancestors directive
            directives = [d.strip() for d in existing_csp.split(';') if d.strip()]
            # Remove any existing frame-ancestors directive
            directives = [d for d in directives if not d.lower().startswith('frame-ancestors')]
            # Only update CSP if there are remaining directives, otherwise remove it
            if directives:
                if csp_header_key:
                    response.headers[csp_header_key] = '; '.join(directives)
                else:
                    response.headers['Content-Security-Policy'] = '; '.join(directives)
            else:
                # No directives left, remove CSP header entirely
                if csp_header_key:
                    del response.headers[csp_header_key]
        
        # Don't add frame-ancestors - absence allows embedding from anywhere
        
        # Prevent caching for HTML, CSS, and JS files to ensure updates are visible
        if request.url.path.endswith(('.html', '.css', '.js')):
            response.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
            response.headers['Pragma'] = 'no-cache'
            response.headers['Expires'] = '0'
        
        return response

# Add this middleware LAST so it runs after all others and can override their headers
app.add_middleware(RemoveXFrameOptionsMiddleware)

# Mount static files for CSS and JS (serves files from dynotestUI directory)
try:
    app.mount("/dynotestUI", StaticFiles(directory="dynotestUI", html=True), name="dynotestUI")
except Exception:
    # If mounting fails, static files won't be served but API will still work
    pass

# UI ENDPOINT ====================================================================================================

@app.get("/test-headers", tags=["UI"])
async def test_headers():
    """Test endpoint to verify frame embedding headers."""
    from fastapi.responses import JSONResponse
    return JSONResponse(content={
        "message": "Check response headers",
        "headers_set": "Content-Security-Policy: frame-ancestors *",
        "headers_removed": "X-Frame-Options"
    })

@app.get("/home", tags=["UI"])
async def serve_home():
    """Serve the main UI page."""
    try:
        html_path = "dynotestUI/login.html"
        if os.path.exists(html_path):
            with open(html_path, "r", encoding="utf-8") as f:
                content = f.read()
                # Create response with explicit headers to allow iframe embedding
                response = HTMLResponse(content=content)
                # Ensure these headers are removed (middleware should handle this, but this is a backup)
                if 'X-Frame-Options' in response.headers:
                    del response.headers['X-Frame-Options']
                # Prevent caching
                response.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
                response.headers['Pragma'] = 'no-cache'
                response.headers['Expires'] = '0'
                return response
        else:
            raise HTTPException(status_code=404, detail="UI files not found. Please ensure dynotestUI/login.html exists in the project directory.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to serve UI: {str(e)}")

@app.get("/chat", tags=["UI"])
async def serve_home():
    """Serve the chat UI page."""
    try:
        html_path = "chat.html"
        if os.path.exists(html_path):
            with open(html_path, "r", encoding="utf-8") as f:
                content = f.read()
                # Create response with explicit headers to allow iframe embedding
                response = HTMLResponse(content=content)
                # Ensure these headers are removed (middleware should handle this, but this is a backup)
                if 'X-Frame-Options' in response.headers:
                    del response.headers['X-Frame-Options']
                # Prevent caching
                response.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
                response.headers['Pragma'] = 'no-cache'
                response.headers['Expires'] = '0'
                return response
        else:
            raise HTTPException(status_code=404, detail="UI files not found. Please ensure index.html exists in the project directory.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to serve UI: {str(e)}")



@app.get("/", tags=["UI"])
async def serve_home():
    """Serve the overall UI page."""
    try:
        html_path = "superui.html"
        if os.path.exists(html_path):
            with open(html_path, "r", encoding="utf-8") as f:
                content = f.read()
                # Create response with explicit headers to allow iframe embedding
                response = HTMLResponse(content=content)
                # Ensure these headers are removed (middleware should handle this, but this is a backup)
                if 'X-Frame-Options' in response.headers:
                    del response.headers['X-Frame-Options']
                # Prevent caching
                response.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
                response.headers['Pragma'] = 'no-cache'
                response.headers['Expires'] = '0'
                return response
        else:
            raise HTTPException(status_code=404, detail="UI files not found. Please ensure index.html exists in the project directory.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to serve UI: {str(e)}")

# CLIENT ENDPOINTS ===============================================================================================

@app.post("/clients/create", tags=["Clients"], status_code=201)
async def create_client(client: str):
    """Create a client database.

    Args:
        client (str): Name of new client

    Returns:
        str: UUID of new client database.
    """
    return(tm.create_client(client))

@app.post("/{client}/delete", tags=["Clients"], status_code= 201)
async def delete_client(client:str):
    """Deletes a client database PERMANENTLY!

    Args:
        client (str): UUID of client

    """
    return(tm.delete_client(client))

# USER ENDPOINTS =======================================================================================================


@app.post("/{client}/users/create", tags=["Users"], status_code=201 )
async def create_user(user:User, client:str):
    """Create a user and store the model in the Users database of the respective client.

    Args:
        user: The JSON containing essential User information. Requires the following fields:
                {
                    user_name: str, Name to be used to identify the user.,
                    client: str, The client database the user will be added.,
                    user_courses: list[str], The course IDs of the courses the User should have access to.,
                    user_modules: list[str], The module IDs of the modules the User should have access to.
                }
    """
    try:
        
        user_uuid = tm.create_user(user, client)
        return({"user_uuid": user_uuid})
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to create user! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")



@app.get("/{client}/users/{user_id}", tags=['Users'], status_code = 200)
async def get_user(user_id:str, client:str):
    """Get details of a user using the User's ID.

    Args:
        user_id (str): User UUID
        client (str): Client database
    """
    try:
        user = tm.get_user(user_id, client)
        return(user.to_dict())
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code =  500, detail = f"Failed to find user! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

class UserFilter(BaseModel):
    courses : List[str] = Field([], description="Filter by course IDs")
    modules: List[str] = Field([], description="Filter by modules IDs")


@app.post("/{client}/users", tags=["Users"],  status_code = 200)
async def get_user_list(client:str, filter: UserFilter):
    filterstring = {}
    if filter.courses != None or filter.courses != []:
        filterstring["courses"] = filter.courses
    if filter.modules != None or filter.modules != None:
        filterstring["modules"] = filter.modules
    return(tm.get_user_list(filterstring, client))

class UserUpdate(BaseModel):
    user_name: Optional[str] = Field(..., description= "The new username, if it needs to be updated")
    courses: Optional[List[str]] = Field(..., description= "The updated list of courses.")
    modules : Optional[List[str]] = Field(..., description = "The updated list of modules")

    def to_dict():
        return self.model_dump()

@app.get("/{client}/users/{user_id}/upcoming", tags=['Users'], status_code = 200)
async def get_upcoming(user_id:str, client:str):
    """Get current user's upcoming cards

    Args:
        user_id (str): User UUID
        client (str): Client database

    Returns:
        list: list of cards in order of due date.
    """
    try:
        return(glados.reorder_cards(user_id,client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code =  500, detail = f"Failed to get cards! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")
    

@app.put("/{client}/users/{user_id}", tags=['Users'], status_code = 200)
async def update_user(client:str, user_id:str, nu_user:UserUpdate):
    """Updates a User's accessible courses and modules. Send a JSON with both the the complete list of courses and of modules, not only the new ones.

    Args:
        client (str): Client database
        user_id (str): User UUID
        user (UserUpdate): The JSON containing the changed user information. Needs the following fields:
                {
                    courses: list[str], The course IDs of the courses the User should have access to.,
                    modules: list[str], The module IDs of the modules the User should have access to.
                }
    """
    try:
        user=tm.get_user(user_id,client)
        user.user_name = nu_user.user_name
        user.courses = nu_user.courses
        user.modules = nu_user.modules
        return(tm.update_user(user_id, client, user))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code =  500, detail = f"Failed to update user! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.delete("/{client}/users/{user_id}", tags=['Users'], status_code = 200)
async def delete_user(client:str, user_id: str):
    """Delete a user from the client database, with the user_id. Pass the user's UUID in the path.
    
    Args:
        user_id (str): User UUID
        client (str): Client database
    """
    try:
        tm.delete_user(user_id, client)
        return(f"Deleted user succesfully!")
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to delete User! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.get("/{client}/users/{user_id}/assessments", tags=["Users", "Assessments"], status_code = 200)
async def get_assessments(client:str, user_id:str):
    """Gets all assessments for a user.

    Args:
        client (str): Client_database
        user_id (str): User UUID

    """
    return(tm.get_user_sessions(user_id,client,"assessment"))
    
@app.get("/{client}/users/{user_id}/practice", tags=["Users", "Practice"], status_code=200)
async def get_practice_sessions(client:str, user_id:str):
    """Get all practice sessions for a user.

    Args:
        client (str): Client database
        user_id (str): User UUID

    """
    return(tm.get_user_sessions(user_id,client,"practice"))

@app.get("/{client}/users/{user_id}/sessions", tags = ["Users"], status_code= 200)
async def get_all_session(client:str, user_id:str):
    """Get all sessions from a user's history

    Args:
        client (str): Client database
        user_id (str): User UUID

    """
    return(tm.get_user_sessions(user_id, client))

# QUESTION BANK ENDPOINTS =====================================================================================================


class QuestionIdList(BaseModel):
    id_list: List[str] = Field(...,description="The list of question IDs")

class QuestionBankInput(BaseModel):
    name: str = Field(..., description="The name of the question bank.")
    positive_weights: List[float] = Field([1, 1.5, 2, 2.5, 3], description= "The positive weights used for scoring.")
    negative_weights: List[float] = Field([0.75,1.25,1.75,2.25,2.75],  description= "The negative weights used for scoring.")
    client: Optional[str] = Field("", description= "The client that bank will be assigned to. If not in input payload, the client will be taken from the URL.")

    def to_dict(self):
        return({
            "name": self.name,
            "positive_weights": self.positive_weights,
            "negative_weights": self.negative_weights,
            "client": self.client
        })

@app.post("/{client}/createbank", tags=['Question Banks'], status_code = 201)
async def create_bank(client:str,bank: QuestionBankInput):
    """Create a blank question bank

    Args:
        client (str): Client database to make question bank under.
        bank (QuestionBankInput): Details for the new Question Bank.
    """
    try:
        if bank.client == "":
            bank.client = client
        return(tm.create_blank_bank(bank.to_dict(),client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to create bank! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")    

@app.get("/{client}/banks", tags = ['Question Banks'], status_code = 200)
async def get_all_banks(client:str):
    """Get all banks in the client database
    
    Args:
        client (str): Client database to make question bank under.
    """
    try:
        collections = tm.get_all_banks(client)
        return(collections)
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to retrieve banks! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")    

@app.get("/{client}/{bank}", tags=['Questions'], status_code = 200)
async def get_bank(client:str,bank:str):
    """Get the complete question bank

    Args:
        client (str): Client database to find question bank under.
        bank (str): Name of question bank.
    """
    try:
        return(tm.get_bank(bank,client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to create bank! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")    

class UpdateBank(BaseModel):
    name: Optional[str] = Field("", description = "The new name of the question bank.")
    positive_weights : Optional[List[float]] = Field(None, description = "The new positive weights.")
    negative_weights : Optional[List[float]] = Field(None, description = "The new negative weights.")
    
@app.put("/{client}/{bank}", tags = ["Question Banks"],status_code = 201)
async def update_bank(client:str,bank:str,update:UpdateBank):
    """Updates a question bank

    Args:
        client (str): Client database to find question bank under.
        bank (str): Name of question bank.
        update : {
        "name" : New name of question bank,
        "positive_weights" : New positive weights for the question bank, should be an array of float values ,
        "negative_weights" : New negative weights for the question bank, should be an array of float values
        } 
        All fields in the update field are optional, so any one of these can be updated alone as well.
    """
    try:
        return(tm.update_bank(bank,client, update.name, update.positive_weights, update.negative_weights))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to rename bank! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")    

@app.delete("/{client}/{bank}", tags = ["Question Banks"], status_code= 200)
async def delete_bank(client:str, bank:str):
    """Deletes a question bank.

    Args:
        client (str): Client database to find question bank under.
        bank (str): Name of question bank.

    """
    try:
        return(tm.delete_bank(bank,client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to delete bank! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.get("/{client}/sample/{ftype}", tags=["Question Banks"], status_code = 200)
async def get_sample(client:str, ftype:str):
    """Get a sample file for uploading questions to Question Bank.
    
    Args:
        ftype: Path parameter for format of the sample file. Only CSV and XLSX supported as of 17:08 13-12-2024
    """
    file_path = f'SampleQBank.{ftype.lower()}'
    return FileResponse(
        file_path, 
        filename=f'SampleQBank.{ftype.lower()}', 
        media_type='application/octet-stream'
    )


@app.post("/{client}/{bank}/add", tags=['Questions'], status_code = 201)
async def add_questions(client:str, bank:str, questions:list):
    """Given a list of questions, insert them into the specified question bank.

    Args:
        client (str): Client database to add question to.
        bank (str): Name of question bank.
        questions (list): List of questions to add, each entry in the list should be JSON with the following fields:
            {
                question_content: The question itself.
                question_options: {
                                    "a": "Option A",
                                    "b": "Option B",
                                    "c": "Option C",
                                    "d": "Option D"
                                }
                question_answer: Only the option signifier like "a" or "b", nothing else.
                difficulty rating: 1, 2, or 3 , for easy, medium and hard.
                question_subjects : A list of subjects the question belongs to, should be standardized.
                course: The course id the question belongs to.
                module: The module id the question belongs to.
            }
    """

    try: 
        return(tm.add_to_bank(Question.to_real_list(questions),bank,client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to add questions to bank! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")  

@app.post("/{client}/{bank}/upload", tags=["Questions"], status_code = 201)
async def upload_bank(client:str, bank:str, file: UploadFile):
    """Upload an excel or csv file directly into a question bank.
    
    Args:
        client (str): Client database to add question to.
        bank (str): Name of question bank.
        file (UploadFile): The Excel file to upload
    """
    try:
        
        contents = await file.read()
        
        import io
        data_file = io.BytesIO(contents)
        if file.filename.endswith(".xlsx"):
            excelquiz = pandas.read_excel(data_file).to_dict()
        elif file.filename.endswith(".csv"):
            excelquiz = pandas.read_csv(data_file).to_dict()
        else:
            raise HTTPException(status_code= 422, detail = "Uploaded file must be in Excel or CSV format!")
        quizbank = []

        for i in range(len(excelquiz["Question_content"])):
            
            quizbank.append(
                Question(
                    question_content = excelquiz["Question_content"][i],
                    question_options = {
                        "a": str(excelquiz["a"][i]), 
                        "b": str(excelquiz["b"][i]), 
                        "c": str(excelquiz["c"][i]), 
                        "d": str(excelquiz["d"][i])
                    },
                    question_answer = excelquiz["Question_answer"][i],
                    difficulty_rating = int(excelquiz["Diff"][i]),
                    question_subjects = [excelquiz["Subject1"][i], excelquiz["Subject2"][i]],
                    course = excelquiz["Course_id"][i],
                    module = excelquiz["Module_id"][i],
                    client = "testertest"
                ).to_dict()
            )

        added = tm.add_to_bank(quizbank,bank,client)

        return(f"Uploaded {len(added)} questions to {bank}!")
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to upload questions to bank! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")  

@app.post("/{client}/{bank}/search", tags=['Questions'], status_code = 200)
async def search_questions(client:str, bank:str, query:QuestionQuery):
    """Takes in a query based on subjects, difficulty, course, and module, and returns a list of questions.

    Args:
        client (str): Client database to search questions for.
        bank (str): Name of question bank.
        query (QuestionQuery): Query for searching question bank, it can have the following fields.
        {
            "subjects" : List of subjects to search,
            "difficulty": List of difficulties to allow,
            "course": List of courses to search,
            "modules": List of modules to allow 
        }
        Only the course field is mandatory.

    """
    try:
        return(tm.search_questions(bank,client,subjects=query.subjects,difficulty=query.difficulty,course=query.course,module=query.module))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to perform search! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.post("/{client}/{bank}/get", tags=['Questions'], status_code = 200)
async def get_questions(client:str, bank:str, question_ids:QuestionIdList):
    """When given a list of question IDs, returns the questions in full detail.

    Args:
        client (str): Client database to search questions for.
        bank (str): Name of question bank.
        question_ids (list[str]): List of Question IDs
    """
    try:
        return(tm.get_questions(question_ids.id_list,bank,client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to find questions! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

class UpdateQuestions(BaseModel):
    questionlist : List[Dict] = Field(...,description= "A dictionary of questions.")

@app.put("/{client}/{bank}/update", tags=['Questions'], status_code = 200)
async def update_questions(client:str, bank:str, questions: UpdateQuestions):
    """Given a list of question data, updates the existing questions in the bank.

    Args:
        client (str): Client database to make question bank under
        bank (str): Name of question bank
        questions (list): List of questions to add, each entry in the list should be JSON with the following fields:
            {
                question_content: The question itself.
                question_options: {
                                    "a": "Option A",
                                    "b": "Option B",
                                    "c": "Option C",
                                    "d": "Option D"
                                }
                question_answer: Only the option signifier like "a" or "b", nothing else.
                difficulty rating: 1, 2, or 3 , for easy, medium and hard.
                question_subjects : A list of subjects the question belongs to, should be standardized.
                course: The course id the question belongs to.
                module: The module id the question belongs to.
    """
    try:
        return(tm.update_questions(bank, client, questions.questionlist))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to update questions! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")



@app.put("client/{bank}/move", tags=['Questions'], status_code = 200)
async def move_questions(client:str, bank:str, question_ids:QuestionIdList, new_bank:str):
    """Transfers a list of questions from "bank" to "new_bank"

    Args:
        client (str): Client database to make question bank under.
        bank (str): Name of question bank.
        question_ids (list): List of question IDs to transfer.
        new_bank (str): New question bank to transfer the questions to.

    """
    try:
        return(tm.bank_transfer(bank, client, question_ids.id_list,new_bank))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to transfer questions! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.delete("/{client}/{bank}/delete", tags=['Questions'], status_code = 200)
async def delete_questions(client:str, bank:str, question_ids: QuestionIdList):
    """When give a list of question IDs, deletes them from the question bank.

    Args:
        client (str): Client database to search questions for.
        bank (str): Name of question bank.
        question_ids (list[str]): List of Question IDs
    """
    try:
        return(tm.delete_from_bank(question_ids.id_list, bank, client))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to delete questions! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

# ASSESSMENT SESSION CLASSES ===========================================================================

class DynoEntry(BaseModel):
    question_id:str = Field(..., description="The ID of the question.")
    answer_selection:str = Field(...,description = "The answer option that the User has selected.")

# ASSESSMENT ENDPOINTS ==================================================================================


@app.post("/{client}/assessment/{user_id}/create", tags=['Assessments'], status_code = 201)
async def create_assessment(client:str, user_id:str, session: Session):
    try:
        session.assessment = True
        return(tm.create_session(session))

    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to create assessment! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.get("/{client}/assessment/{session_id}/start", tags=['Assessments'], status_code = 200)
async def start_assessment(client: str, session_id:str, shuffle:bool):
    try:
        session = tm.get_session(session_id,client)
        session.started = datetime.now(timezone.utc)
        if shuffle==True and session.dynamic==False:
            random.shuffle(session.question_list)
        if session.dynamic == True:
            if session.status == "Started":
                return(session.question_list[session.answered])
            
            session.status = "Started"
            
            for i in range(len(session.question_list)):
                for j in range(len(session.question_list)):
                    if session.question_list[j]["difficulty_rating"]!=session.starter_difficulty:
                        session.question_list[i],session.question_list[j] = session.question_list[j],session.question_list[i]

            tm.update_session(session_id, client, session)

            return(session.question_list[0])
        else:
            session.status = "Started"
            tm.update_session(session_id,client,session)
            return(session.question_list)
        
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to start assessment! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

class StaticInput(BaseModel):
    questionid: str = Field(..., description= "The ID of the answered question.")
    option: str = Field(None, description="The option selected by the user")
    


@app.post("/{client}/assessment/{session_id}/submit", tags=['Assessments'], status_code = 202)
async def submit_assessment(client:str, session_id:str, answers: List[StaticInput]):
    try:
        session = tm.get_session(session_id, client)
        session.time_taken = str(datetime.now(timezone.utc)-session.started.replace(tzinfo=timezone.utc))
        session.status = "Finished"
        session.answered = len(list(i for i in answers if i.option != "" and i.option != None))
        if session.answered == 0 or session.answered == None:
            return( {
            "session_id": session.id,
            "attempted": session.answered,
            "total_score": session.total_score,
            "average": session.score_average
        })
        for i in [i for i in answers if i.option != "" and i.option != None]:
            for j in session.question_list:
                if i.questionid == j["_id"]:
                    j["user_answer"] = i.option
                    j["correct"] = True if j["user_answer"] == j["question_answer"] else False
        session.total_score = sum(list(1 for i in session.question_list if i["correct"] == True))
        session.score_average = session.total_score/session.max_score
        tm.update_session(session_id,client,session)
        results = {
            "session_id": session.id,
            "total_score": session.total_score,
            "attempted": session.answered,
            "average": session.score_average
        }
        return(results)
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to submit assessment! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")


@app.post("/{client}/assessment/{session_id}/next", tags = ["Assessments"], status_code =201)
async def dynamic_next(client:str, session_id:str, entry: DynoEntry):
    try:
        session = tm.get_session(session_id,client)
        if session.total_score >= session.max_score or (session.answered+1) == (session.max_questions if session.max_questions != None else len(session.question_list)-1):
            session.status = "Finished"
            session.time_taken = str(datetime.now(timezone.utc) - session.started.replace(tzinfo=timezone.utc))
            session.relative_score = (session.total_score/session.max_score)*100
            session.efficiency_score = (1-(len([i for i in session.question_list if i["correct"] == True])/len(session.question_list)))*100
            #Final performance score formula = relative_score + efficiency_score + consistency bonus
            session.performance_score = (0.5*session.relative_score)+(0.3*session.efficiency_score)+(0.2* ( sum(i["difficulty_rating"] for i in session.question_list if "user_answer" in i)/ (5*session.answered) ) )
            tm.update_session(session_id, client, session)
            return({
                    "message": "Assessment Complete!",
                    "relative_score": session.relative_score,
                    "efficiency_score": session.efficiency_score,
                    "performance_score": session.performance_score
                    })
                    
        return( glados.assess_dynamic(session, entry) )
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to continue Assessment! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.post("/{client}/assessment/{session_id}/finish", tags = ["Assessments"], status_code = 201)
async def premature(client:str, session_id:str):
    try:
        session = tm.get_session(session_id, client)
        session.status = "Finished"
        session.time_taken = str(datetime.now(timezone.utc) - session.started.replace(tzinfo=timezone.utc))
        session.relative_score = (session.total_score/session.max_score)*100
        session.efficiency_score = (1-(session.answered/len(session.question_list)))*100
        #Final performance score formula = relative_score + efficiency_score + consistency bonus
        session.performance_score = (0.6*session.relative_score)+(0.3*session.efficiency_score)+(0.1* ( sum(i["difficulty_rating"] for i in session.question_list if "user_answer" in i)/ (5*session.answered) ) )
        tm.update_session(session_id, client, session)
        return({
                "message": "Assessment Complete!",
                "relative_score": session.relative_score,
                "efficiency_score": session.efficiency_score,
                "performance_score": session.performance_score
                })
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to abort Assessment! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.delete("/{client}/assessment/{session_id}/delete", tags = ["Assessments"], status_code= 201)
async def delete_assessment(client:str, session_id:str):
    try:
        if tm.delete_session(session_id, client):
            return("Deleted session succesfully!")
        else:
            return("Unable to delete session!")
    except Exception as e:
        print("".join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code=500, detail = f"Failed to delete Assessment! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")


# DRAFT ENDPOINTS==================================================================================

@app.post("/{client}/draft", tags=["Assessment Drafts"], status_code = 202)
async def create_draft(client:str, draft: SessionDraft):
    tm.create_session_draft(client, draft)
    return(draft.id)

@app.get("/{client}/draft/{draft_id}", tags = ["Assessment Drafts"], status_code = 201)
async def get_draft(client:str, draft_id: str):
    return(tm.get_session_draft(client, draft_id))

@app.get("/{client}/drafts/all",  tags= ["Assessment Drafts"], status_code = 200)
async def get_all_drafts(client:str):
    return(tm.get_all_drafts(client))

@app.put("/{client}/draft/{draft_id}", tags = ["Assessment Drafts"], status_code = 201)
async def update_draft(client: str, draft_id: str, new_draft: SessionDraft):
    return(tm.update_session_draft(client, draft_id, new_draft))

@app.delete("/{client}/draft/{draft_id}", tags = ["Assessment Drafts"], status_code= 201)
async def delete_draft(client:str, draft_id: str):
    return(tm.delete_session_draft(client, draft_id))

class AssignUsers(BaseModel):
    userlist:List[str]

@app.post("/{client}/draft/{draft_id}/assign",  tags= ["Assessment Drafts"], status_code = 201)
async def assign_draft(client:str, draft_id:str, users: AssignUsers = None):
    return(tm.batch_assign(client, draft_id, users))

# PRACTICE ENDPOINTS==================================================================================

@app.post("/{client}/practice/{user_id}/create", tags=['Practice'], status_code = 201)
async def create_practice(client:str, user_id:str , session: Session):
    try:
        return(tm.create_session(session))
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to create practice session! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.get("/{client}/practice/{session_id}/start", tags=['Practice'], status_code = 200)
async def start_practice(client:str, session_id:str):
    try:
        session = tm.get_session(session_id,client)
        session.started = datetime.now(timezone.utc)
        bank =  tm.get_bank(session.bank, session.client)
        if bank != []:
            for i in session.question_list:
                if i not in bank["question_list"]:
                    session.question_list.pop(session.question_list.index(i))
            if session.question_list == []:
                return("All questions in this practice session have already been removed from the bank!")
            session = glados.reorder_question_list(session)
            tm.update_session(session_id, client, session)
            return(session.question_list[0])
        else:
            return("The question bank has been erased!")


    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to start practice session! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")


@app.post("/{client}/practice/{session_id}/next", tags=['Practice'], status_code = 202)
async def continue_practice(client:str, session_id:str, entry: NextEntry):
    try:
        cursession = tm.get_session(session_id, client)
        if len(cursession.question_list)>0:
            if entry.answer_selection != cursession.question_list[0]["question_answer"]:
                entry.answer_difficulty_selection = 4
        
        return glados.assess_practice_dynamic(cursession, entry)

    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code = 500, detail = f"Failed to continue practice zsession! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

@app.delete("/{client}/practice/{session_id}/delete", tags = ["Practice"], status_code= 201)
async def delete_practice(client:str, session_id:str):
    try:
        if tm.delete_session(session_id, client):
            return("Deleted session succesfully!")
        else:
            return("Unable to delete session!")
    except Exception as e:
        print(''.join(traceback.TracebackException.from_exception(e).format()))
        raise HTTPException(status_code=500, detail = f"Failed to delete Practice Session! Error: {''.join(traceback.TracebackException.from_exception(e).format())}")

