import pymongo, uuid
from datetime import datetime, timezone
from typing import Dict
from pydantic import BaseModel, Field
from typing import Optional, List
import os

# MongoDB connection string - can be set via environment variable MONGODB_URI
# Default: mongodb://datamaster:B8znzNgx2559BzWF1EJw@localhost:27017/
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://datamaster:B8znzNgx2559BzWF1EJw@localhost:27017/")
mongoclient = pymongo.MongoClient(MONGODB_URI)


class CustomBaseModel(BaseModel):
    def dict(self, **kwargs):
        hidden_fields = set(
            attribute_name
            for attribute_name, model_field in self.__fields__.items()
            if model_field.field_info.extra.get("hidden") is True
        )
        kwargs.setdefault("exclude", hidden_fields)
        return super().dict(**kwargs)

#CLIENT MANAGER FUNCTIONS ==========================================================================

def create_client(client_name):
    db = mongoclient[client_name]
    necessary_banks = ["sessions", "users", "bankindex"]
    for i in necessary_banks:
        db.create_collection(i)
    return("Client active!")

def delete_client(client_name):
    mongoclient.drop_database(client_name)
    return("Client deleted permanently!")

#QUESTION CLASSES ==================================================================================

#Class for each question. This datatype will be used for the mongodb documents for each question as well.
class QuestionQuery(BaseModel):
    subjects: Optional[List[str]] = None
    difficulty: Optional[List[int]] = None
    course: Optional[List[str]] = None
    module: Optional[List[str]] = None

class Question(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), alias="_id")
    question_content: str
    question_options: Dict[str, str] 
    question_answer: str
    difficulty_rating: int  
    question_subjects: List[str]
    course: str
    module: str
    client: str

    class Config:
        populate_by_name = True

    def to_dict(self) -> dict:
        """Convert the model to a dictionary"""
        return self.model_dump(by_alias=True)

    @classmethod
    def from_dict(cls, data: Dict):
        """Create a Question instance from a dictionary"""
        return cls(**data)


#QUESTION FUNCTIONS ==================================================================================


#Function to create an empty question bank
def create_blank_bank(bank, client):
    db = mongoclient[client+"_bank"]
    
    for i in list(db["bankindex"].find()):
        if bank["name"] == i["name"]:
            raise HTTPException(status_code = 500, detail = f"A question bank of this name already exists!")
 
    db.create_collection(bank["name"])
    
    db["bankindex"].insert_one({
        "_id": str(uuid.uuid4()),
        "name": bank["name"],
        "created": datetime.now(timezone.utc).isoformat(),
        "updated_last": datetime.now(timezone.utc).isoformat(),
        "question_count": 0,
        "positive_weights": bank["positive_weights"],
        "negative_weights": bank["negative_weights"],
        "client": bank["client"],
        "subjects": [],
        "courses" : [],
        "modules" : []
        })
    return(f"Created question bank: {bank} !")

#Function to get all existing banks
def get_all_banks(client):
    db = mongoclient[client+"_bank"]
    return(list(db["bankindex"].find()))

#Function to get details of a question bank
def get_bank(bank, client):
    db = mongoclient[client+"_bank"]
    bankdict = db["bankindex"].find_one({"name":bank})
    bankdict["question_list"]=list(db[bank].find())
    return(bankdict)

def update_bank(bank,client, name = "", positive_weights = None, negative_weights = None):
    db = mongoclient[client+"_bank"]
    updict = {}
    if name != "":
        db[bank].rename(name)
        db["sessions"].update_many({"bank": bank}, {"$set": {"bank": name}})
        updict["name"] = name
    if positive_weights != None:
        updict["positive_weights"] = positive_weights
    if negative_weights != None:
        updict["negative_weights"] = negative_weights

    db["bankindex"].update_one({"name":bank},{"$set":updict})
    return("Bank Updated succesfully!")

def delete_bank(bank,client):
    db = mongoclient[client+"_bank"]
    if bank in db.list_collection_names():
        db.drop_collection(db[bank])
    else:
        return("Selected question bank doesn't exist!")
    db["bankindex"].delete_one({"name":bank})
    return(f"Deleted {bank} succesfully!")

#Function to add question to question bank of client_database
def add_to_bank(questions, bank, client):
    db = mongoclient[client+"_bank"]
    if bank in db.list_collection_names():
        bankentry = db["bankindex"].find_one({"name": bank})
        
        bankentry["updated_last"] = datetime.now(timezone.utc).isoformat()
        subjectlist=[]
        for i in questions:
            for j in i["question_subjects"]:
                if j not in subjectlist:
                    subjectlist.append(j)
            if i["course"] not in bankentry["courses"]:
                    bankentry["courses"].append(i["course"])
            if i["module"] not in bankentry["modules"]:
                    bankentry["modules"].append(i["module"])

        bankentry["subjects"] = subjectlist
        idlist = db[bank].insert_many(questions).inserted_ids
        bankentry["question_count"] = db[bank].count_documents({})
        db["bankindex"].update_one({"name":bank},{"$set":bankentry})
        return(idlist)
    else:
        return("The question bank doesn't exist!")

#Get question details     
def get_questions(questionid_list, bank, client):
    db = mongoclient[client+"_bank"]
    result = list(db[bank].find({"_id": {"$in":questionid_list}}))
    return(result)



#Search for questions
def search_questions(bank, client, subjects = None, difficulty = None, course= None, module= None):
    db = mongoclient[client+"_bank"]
    filterstring = {}
    # Course is mandatory for search
    if course != None and course != []:
        filterstring["course"] = {"$in":course}
    else:
        # If no course filter, return empty list or all questions? 
        # For now, return empty if no course specified
        return []
    if module != None and module != []:
        filterstring["module"] = {"$in":module}
    if difficulty != None and difficulty != []:
        filterstring["difficulty_rating"] = {"$in":difficulty}
    if subjects != None and subjects != []:
        filterstring["question_subjects"] = {"$in":subjects}
    result = db[bank].find(filterstring)
    return(list(result))

#Update Questions
def update_questions(bank,client, questions):
    db = mongoclient[client+"_bank"]
    updated_count = 0
    for i in questions:
        db[bank].find_one_and_update({"_id": i["_id"]}, {"$set":i})
        updated_count +=1

    db["bankindex"].update_one({"name":bank},{"$set":{"updated_last":datetime.now(timezone.utc).isoformat()}})
    return(f"Updated {updated_count} questions!")

def bank_transfer(bank, client, nu_bank, question_ids = None):
    db = mongoclient[client+"_bank"]
    if question_ids == None:
        question_ids = list(db[bank].find())
    db[nu_bank].insert_many(db[bank].find({"_id":{"$in":question_ids}}))
    db[bank].delete_many({"_id":{"$in":question_ids}})
    transferred_count = len(question_ids)
    new_bankindex = db[bankindex].find_one({"name":nu_bank})
    old_bankindex = db[bankindex].find_one({"name": bank})
    
    new_bankindex["question_count"] += transferred_count
    new_bankindex["updated_last"] = datetime.now(timezone.utc).isoformat()
    subjectlist=[]
    new_bankindex["courses"] = []
    new_bankindex["modules"] = []
    
    for i in list(db[nu_bank].find()):
        for j in i["question_subjects"]:
            if j.lower() not in subjectlist:
                subjectlist.append(j.lower())
        if i["course"] not in new_bankindex["courses"]:
                new_bankindex["courses"].append(i["course"])
        if i["module"] not in new_bankindex["module"]:
                new_bankindex["modules"].append(i["modules"])
    new_bankindex["subjects"] = subjectlist

    db[bankindex].update_one({"name":nu_bank},{"$set":new_bankindex})

    old_bankindex["question_count"] -= transferred_count
    old_bankindex["updated_last"] = datetime.now(timezone.utc).isoformat()
    subjectlist=[]
    old_bankindex["courses"] = []
    old_bankindex["modules"] = []
    for i in list(db[old_bank].find()):
        for j in i["question_subjects"]:
            if j.lower() not in subjectlist:
                subjectlist.append(j.lower())
        if i["course"] not in old_bankindex["courses"]:
                old_bankindex["courses"].append(i["course"])
        if i["module"] not in old_bankindex["module"]:
                old_bankindex["modules"].append(i["modules"])
    old_bankindex["subjects"] = subjectlist

    db[bankindex].update_one({"name":bank},{"$set":old_bankindex})
    
    
    return(f"Moved {transferred_count} questions from {bank} to {nu_bank}.")

#Function to delete questions from a client_database
def delete_from_bank(questionid_list, bank, client):
    db = mongoclient[client+"_bank"]
    deleted_count = db[bank].delete_many({"_id":{"$in": questionid_list}}).deleted_count

    bankentry = db["bankindex"].find_one({"name": bank})
    bankentry["question_count"] -= len(questionid_list)
    bankentry["updated_last"] = datetime.now(timezone.utc).isoformat()
    subjectlist=[]
    bankentry["courses"] = []
    bankentry["modules"] = []
    for i in list(db[old_bank].find()):
        for j in i["question_subjects"]:
            if j.lower() not in subjectlist:
                subjectlist.append(j.lower())
        if i["course"] not in bankentry["courses"]:
                bankentry["courses"].append(i["course"])
        if i["module"] not in bankentry["module"]:
                bankentry["modules"].append(i["modules"])
    bankentry["subjects"] = subjectlist
    db[bankindex].update_one({"name":bank},{"$set":bankentry})

    return(deleted_count)



#SESSION CLASSES ==================================================================================


class Session(CustomBaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(uuid.uuid4()), alias="_id")
    user: str
    bank: str
    client: str
    question_list: Optional[List[dict]] = None
    created: Optional[datetime] = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: Optional[str] = Field("Not Started", hidden = True)
    assessment: Optional[bool] = False
    
    # Assessment-specific fields
    adapt_index: Optional[float] = 0
    adapt_difficulty: Optional[int] = 0
    started: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    score_average: Optional[float] = 0
    total_score: Optional[float] = 0
    answered: Optional[int] = 0
    time_taken: Optional[str] = "0"
    dynamic: Optional[bool] = False
    max_score: Optional[int] = 0
    timed: Optional[bool] = False
    primary_subjects: Optional[List[str]] = []
    secondary_subjects: Optional[List[str]] = []
    courses: Optional[List[str]] = []
    modules: Optional[List[str]] = []
    relative_score: Optional[float] = 0
    efficiency_score: Optional[float] = 0
    performance_score: Optional[float] = 0
    max_questions: Optional[int] = len[question_list] if question_list else 0
    starter_difficulty: Optional[int] = 3

    # Practice-specific fields
    practice_new_cards: Optional[int] = 0
    practice_easy_cards: Optional[int] = 0
    practice_medium_cards: Optional[int] = 0
    practice_hard_cards: Optional[int]=0
    class Config:
        populate_by_name = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }

    def __init__(self, **data):
        # Handle the query parameter if provided
        query = data.pop('query', None)
        if query and not data.get('question_list'):
            # Convert dict to QuestionQuery if needed
            if isinstance(query, dict):
                query = QuestionQuery(**query)
            
            # If no course filter specified, get all questions from bank
            if not query or not query.course or (isinstance(query.course, list) and len(query.course) == 0):
                # Get all questions from the bank
                bank = data.get('bank')
                client = data.get('client')
                if bank and client:
                    db = mongoclient[client+"_bank"]
                    data['question_list'] = list(db[bank].find())
                else:
                    data['question_list'] = []
            else:
                data['question_list'] = search_questions(
                    data.get('bank'),
                    data.get('client'),
                    query.subjects if query else None,
                    query.difficulty if query else None,
                    query.course if query else None,
                    query.module if query else None
                )
        
        super().__init__(**data)

        if self.dynamic ==True and self.started != "Started" and self.started != "Finished":
            self.adapt_index : self.adapt_index or Optional[float] = 0
            self.adapt_difficulty: Optional[int] = self.adapt_difficulty or 3
            self.relative_score : Optional[float] = self.relative_score or 0
            self.efficiency_score : Optional[float] = self.efficiency_score or 0
            self.performance_score : Optional[float] = self.performance_score or 0

        # Process assessment calculations if needed
        if self.assessment and self.question_list and self.dynamic == False:
            self._calculate_assessment_scores()

    def _calculate_assessment_scores(self):
        """Calculate assessment-related scores"""
        self.answered = 0
        self.total_score = 0
        
        for question in self.question_list:
            if "user_answer" in question:
                self.answered += 1
                if question.get("correct") is True:
                    self.total_score += 1
        
        if self.answered > 0:
            self.score_average = self.total_score / len(self.question_list)

    def to_dict(self) -> dict:
        """Convert the model to a dictionary"""
        return self.model_dump(by_alias=True)

    @classmethod
    def from_dict(cls, data: Dict):
        """Create a Session instance from a dictionary"""
        if isinstance(data.get('created'), str):
            data['created'] = datetime.fromisoformat(data['created']).replace(tzinfo=timezone.utc)
        if isinstance(data.get('started'), str):
            data['started'] = datetime.fromisoformat(data['started']).replace(tzinfo=timezone.utc)
        
        return cls(**data)

# PRACTICE SESSION CLASSES ==========================================================================

class NextEntry(BaseModel):
    answer_selection:str = Field(...,description = "The answer option that the User has selected.")
    answer_difficulty_selection:int = Field(...,description= "The difficulty option that the user has selected, can be 1, 2, 3, or 4, for Easy, Medium, Hard, and Again")


#SESSION FUNCTIONS ==================================================================================


def create_session(session):
    db = mongoclient[session.client+"_bank"] 
    for i in session.question_list:
        session.primary_subjects.append(i["question_subjects"][0])
        if len(i["question_subjects"])>1:
            session.secondary_subjects.append(i["question_subjects"][1])

    session.primary_subjects = list(set(session.primary_subjects))
    session.secondary_subjects = list(set(session.secondary_subjects))
    session.courses = list(set([i["course"] for i in session.question_list]))
    session.modules = list(set([i["module"] for i in session.question_list]))
    

    db["sessions"].insert_one(session.to_dict()) 
    return(session.id)

#Custom Exception for non-existent User ID
class session_id_error(Exception):
    """Raised when provided User_ID doesn't exist."""
    def __init___(self, session_id:str):
        self.user_id = user_id
        super().__init(self.user_id)

#Function to check if given User_ID exists
def check_session_id(session_id, client):
    """Checks if a session_id exists in client database

    Args:
        session_id (str): Session ID
        client (str): Client
    """
    db = mongoclient[client+"_bank"]
    if db["sessions"].count_documents({"_id": session_id}, limit = 1) == 0:
        raise user_id_error("The Session doesn't exist!")
    else:
        return 1

def get_session(session_id, client):
    db = mongoclient[client+"_bank"]
    if check_session_id(session_id, client) ==1:
        session_dict = db["sessions"].find_one({"_id":session_id})
    session_obj = Session.from_dict(session_dict)
    return(session_obj)

def get_user_sessions(user, client, type=None):
    db = mongoclient[client+"_bank"]
    if type:
        return(list(db["sessions"].find({"user":user,"assessment":True if type=="assessment" else False})))
    else:
        return(list(db["sessions"].find({"user":user})))
        
def delete_session(session_id,client):
    db=mongoclient[client+"_bank"]
    if check_session_id(session_id, client) ==1:
        db["sessions"].delete_one({"_id":session_id})
    return("Deleted!")

def update_session(session_id,client,nu_session):
    db=mongoclient[client+"_bank"]
    if check_session_id(session_id, client) ==1:
        session_dict = nu_session.to_dict()
        session_dict['adapt_difficulty'] = nu_session.adapt_difficulty
        session_dict['adapt_index'] = nu_session.adapt_index
        db['sessions'].update_one({"_id":session_id}, {"$set":session_dict})
    return("updated")

#SESSION DRAFT CLASSES ===========================================================================

class SessionDraft(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(uuid.uuid4()), alias="_id")
    users: List[str] =Field([], description="The user ids to assign the session to.")
    bank: str
    client: str
    question_list: Optional[List[dict]] = None
    dynamic: Optional[bool] = False
    max_score: Optional[int] = 0
    timed: Optional[bool] = False
    max_questions: Optional[int] = len[question_list] if question_list else 0
    starter_difficulty: Optional[int] = 3
    courses: Optional[List[str]] = []
    modules: Optional[List[str]] = []

    def to_dict(self) -> dict:
        """Convert the model to a dictionary"""
        return self.model_dump(by_alias=True)
    

    @classmethod
    def from_dict(cls, data: Dict):
        """Create a Session instance from a dictionary"""
        return cls(**data)

#SESSION DRAFT ENDPOINTS =======================================================================

def create_session_draft(client,nudraft: SessionDraft):
    db = mongoclient[client+"_bank"]
    nudraft.courses = []
    for i in nudraft.question_list:
        if i["course"] not in nudraft.courses:
            nudraft.courses.append(i["course"])
    nudraft.modules = []
    for i in nudraft.question_list:
        if i["module"] not in nudraft.courses:
            nudraft.modules.append(i["module"])
    db["drafts"].insert_one(nudraft.to_dict())
 
def batch_assign(client, draftid, users:List[str] = None):
    db = mongoclient[client+"_bank"]
    curdraft = db["drafts"].find_one(filter={"_id":draftid})
    sessionidlist = []
    for i in users.userlist if users else curdraft["users"]:
        sessionidlist.append(create_session(session = Session(
            user = i,
            bank = curdraft["bank"],
            client = curdraft["client"],
            question_list = curdraft["question_list"],
            assessment = True,
            dynamic = curdraft["dynamic"],
            max_score = curdraft["max_score"],
            starter_difficulty = curdraft["starter_difficulty"]
            )
        ))
    return sessionidlist

def delete_session_draft(client, draftid):
    db = mongoclient[client+"_bank"]
    db["drafts"].delete_one({"_id":draftid})
    return("Deleted Succesfully!")

def get_session_draft(client, draftid):
    db = mongoclient[client+"_bank"]
    return(db["drafts"].find_one({"_id": draftid}))

def get_all_drafts(client):
    db = mongoclient[client+"_bank"]
    return(list(db["drafts"].find()))

def update_session_draft(client, draftid, nudraft):
    db = mongoclient[client+"_bank"]
    nudraft = nudraft.to_dict()
    nudraft.pop("_id")
    db["drafts"].update_one(filter = {"_id":draftid},update={"$set":nudraft})
    return("Updated Succesfully")

#USER CLASSES ==================================================================================


class DifficultyMetric(BaseModel):
    total_attempts: int = 0
    success_rate: float = 0

class DifficultyMetrics(BaseModel):
    Easy: DifficultyMetric = Field(default_factory=DifficultyMetric)
    Medium: DifficultyMetric = Field(default_factory=DifficultyMetric)
    Hard: DifficultyMetric = Field(default_factory=DifficultyMetric)

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), alias="_id")
    user_name: str
    client: str
    courses: List[str] = Field(default_factory=list)
    modules: List[str] = Field(default_factory=list)
    question_metrics: Dict = Field(default_factory=dict)
    difficulty_metrics: DifficultyMetrics = Field(default_factory=DifficultyMetrics)

    class Config:
        populate_by_name = True
        json_encoders = {
            uuid.UUID: str
        }

    @classmethod
    def from_dict(cls, data: Dict):
        """
        Creates a User instance from a dictionary.
        
        Args:
            data (dict): Dictionary containing User attributes
            
        Returns:
            User: New User instance
        """
        return cls(**data)

    def to_dict(self) -> Dict:
        """
        Converts User object to a dictionary representation.
        Returns:
            dict: Dictionary containing all User attributes
        """
        return self.model_dump(by_alias=True)


#USER FUNCTIONS ==================================================================================


def create_user(user, client):
    db=mongoclient[client+"_bank"]
    db['users'].insert_one(user.to_dict())
    return(user.id)

#Custom Exception for non-existent User ID
class user_id_error(Exception):
    """Raised when provided User_ID doesn't exist."""
    def __init___(self, user_id:str):
        self.user_id = user_id
        super().__init(self.user_id)

#Function to check if given User_ID exists
def check_user_id(user_id, client):
    """Checks if a user_id exists in client database

    Args:
        user_id (str): User ID
        client (str): Client
    """
    db = mongoclient[client+"_bank"]
    if db["users"].count_documents({"_id": user_id}, limit = 1) == 0:
        raise user_id_error("The User ID doesn't exist!")
    else:
        return 1

def delete_user(user_id, client):
    try:
        db=mongoclient[client+"_bank"]
        if check_user_id(user_id, client) ==1:
            db['users'].delete_one({"_id": user_id})
        return("Deleted User.")
            
    except Exception as e:
        return(f"Error! Detail: {e}")

def get_user(user_id,client):
    try:
        db=mongoclient[client+"_bank"]
        if check_user_id(user_id, client) ==1:
            user = db['users'].find_one({"_id": user_id})
        return(User.from_dict(user))
    except:
        return("User doesn't exist!")


def get_user_list(filterstring,client):
    db = mongoclient[client+"_bank"]
    if filterstring == {}:
        user_list = list(db['users'].find(filterstring))
    else:
        user_list = list(db["users"].find())
    return(user_list)

def update_user(user_id,client, nu_user):
    try:
        db=mongoclient[client+"_bank"]
        if check_user_id(user_id, client) ==1:
            db['users'].update_one({"_id":user_id}, {"$set":nu_user.to_dict()})
            return("User updated!")
        else:
            return("User doesn't exist!")
        
    except:
        return("User doesn't exist!")
    
