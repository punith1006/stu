import pandas, datetime
from datetime import datetime
from test_mongo import *
import test_mongo

excelquiz = pandas.read_excel("./tester/SampleQBank.xlsx").to_dict()

quizbank = []


for i in range(len(excelquiz["Question_content"])):
    quizbank.append(
        Question(
            question_content = excelquiz["Question_content"][i],
            question_options = {
                "a": excelquiz["a"][i], 
                "b": excelquiz["b"][i], 
                "c": excelquiz["c"][i], 
                "d": excelquiz["d"][i]
            },
            question_answer = excelquiz["Question_answer"][i],
            difficulty_rating = excelquiz["Diff"][i],
            question_subjects = [excelquiz["Subject1"][i], excelquiz["Subject2"][i]],
            course = excelquiz["Course_id"][i],
            module = excelquiz["Module_id"][i],
            client = "testertest"
        ).to_dict()
    )

# added = test_mongo.add_to_bank(quizbank,"testcollect","testertest")
# print(f"Added questions: {added}")
# print(f"Added question count: {len(added)}")

# print(test_mongo.get_questions(["461b100d-281d-4b8b-91d5-f0aa16baa343", "f563d442-b518-42ea-bc13-bf1b02583206", "58b1c6bb-d611-4ca8-8682-377a63edfec9"], "testcollect", "testertest"))

# print(f"Deleted count: {test_mongo.delete_from_bank(added, "testcollect", "testertest")}")

testsession = Session(
    user= "testuser",
    question_list= test_mongo.search_questions(subjects=["Geography","Math"], difficulty= [2], course = ["GEO101","MATH101"], bank="testcollect", client="testertest"),
    assessment=True,
    created = datetime.now()
)
print(testsession.to_dict())
test_mongo.create_session(testsession, client = "testertest")

# print(test_mongo.search_questions("testcollect", ["Geography","Math"], [2], ["GEO101","MATH101"], ["GEO101-M2","MATH101-M1"], "testertest"))

# print(test_mongo.get_sessions())