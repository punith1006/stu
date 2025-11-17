import test_mongo as tm
from test_mongo import *
import glados
from datetime import datetime, timezone
import pprint
# #First, we create a user so the testing is done by him.
# hyneman = User(
#     user_name= "Carrie",
#     client = "testertest",
#     courses=["PHY101"],
#     modules=["PHY101-M1"]
# )
# # print(tm.create_user(hyneman, hyneman.client))

# #Now that the user is created, let's make a session that the user will use to start taking a test.
# sessionow= Session(
#     bank="testcollect",
#     client = "testertest",
#     user= "7ebf724e-1c13-47b6-9029-9954b866b40c",
#     query= QuestionQuery(course = hyneman.courses, module= hyneman.modules),
#     assessment=True
# )

# print(tm.create_session(sessionow))

#There will be TWO changes after each question is answered, first the question entry in the session model is updated to show whether it was answered correctly and how the author rated it, and then, the question card is updated using the review card function on the User model.

#Testing functions by accessing test user and executing question loop with test session

# a_hyneman = tm.get_user("7ebf724e-1c13-47b6-9029-9954b866b40c", "testertest")
# a_session = tm.get_session("0a63726c-bb2e-48d5-b731-ddcad13d564f", "testertest")

# for i in a_session.question_list:
#     print(i["question_content"])
#     print(i["question_options"])
#     u_ans = input("Enter your answer here:  ")
#     u_diff = int(input("Enter your difficulty level between 1 and 4:    "))
#     glados.card_update(a_hyneman._id,a_session._id,a_session.client, i["_id"],u_ans,u_diff,i["difficulty_rating"])

session_id = '0a63726c-bb2e-48d5-b731-ddcad13d564f'
client=  "testertest"
sessionnow = tm.get_session(session_id,client)
sessionnow.started = datetime.now(timezone.utc)
tm.update_session(session_id, client, sessionnow)
pprint.pprint(sessionnow.question_list)
print("\n\nreordering...\n\n")

pprint.pprint(glados.reorder_question_list(sessionnow).question_list)