#Tester API Test Functions go here:

import test_mongo as tm
from test_mongo import *
from fsrs import FSRS, Card, Rating
from datetime import datetime, timedelta
import random, pprint

glados = FSRS()




#Quick Sort Paritioning function
def partition(q_list, begin, end):
    i = begin-1
    pivot = q_list[end]

    for j in range(begin, end):
        # print(q_list[j])
        if(q_list[j]["due"]<=pivot["due"]):
            i=i+1
            q_list[i], q_list[j] = q_list[j], q_list[i]
    q_list[i+1], q_list[end] = q_list[end], q_list[i+1]
    return(i+1)

#Quick Sort initiation function
def quicksorter(q_list, begin, end):
    if(begin<end):
        p = partition(q_list,begin,end)
        q_list = quicksorter(q_list, begin, p-1)
        q_list = quicksorter(q_list, p+1, end)
    return q_list



# PRACTICE SESSION FUNCTIONS ========================================================================


#Reorder a the list of questions in a session in order of when they are due for review.
def reorder_question_list(cursession:Session):
    user = tm.get_user(cursession.user, cursession.client)
    init_list = []
    leftover = []

    for i in cursession.question_list:
        if i["_id"] not in user.question_metrics:
            init_list.append(i)
            cursession.practice_new_cards += 1 if cursession.answered >=1 else 0
        else:
            i["due"] = datetime.fromisoformat(user.question_metrics[i["_id"]]["due"]).replace(tzinfo=timezone.utc) - cursession.started.replace(tzinfo=timezone.utc)
            if i["due"] > timedelta(days=1):
                leftover.append(cursession.question_list.index(i))
                # print("Popped!")

    for i in leftover:
        cursession.question_list.pop(i)

    if init_list != []:
        cursession.question_list = init_list + [i for i in cursession.question_list if i not in init_list]

        
    else:
        cursession.question_list = quicksorter(cursession.question_list, 0, len(cursession.question_list)-1)
    for i in cursession.question_list:
        if "due" in i:
            i.pop("due")
    
    return cursession

#Gets a list of cars from User's history and reorders them according to due date/time. Made for use for the /upcoming user endpoint.
def reorder_cards(userid, client):
    user = tm.get_user(userid, client)
    datelist = []
    for i in list(user.question_metrics.keys()):
        user.question_metrics[i]["due"] =  datetime.fromisoformat(user.question_metrics[i]["due"])-datetime.now(timezone.utc)
        user.question_metrics[i]["id"] = i
    sorted = quicksorter(list(user.question_metrics.values()), 0, len(list(user.question_metrics.values()))-1)

    return(sorted)
                

def card_update(client, user_id, question_id, selected_difficulty, question_difficulty, check):
    #Updates the question card for the user, and creates a new card if the card doesn't exist.
    card_user = tm.get_user(user_id,client)
    if question_id not in card_user.question_metrics:
        card_user.question_metrics[question_id]= Card().to_dict()
    card = Card.from_dict(card_user.question_metrics[question_id])
    # print(selected_difficulty)
    match(selected_difficulty):
        case 1:
            card=glados.review_card(card=card, rating= Rating.Easy)[0]
        case 2:
            card=glados.review_card(card=card, rating= Rating.Good)[0]
        case 3:
            card=glados.review_card(card=card, rating= Rating.Hard)[0]
        case 4:
            card=glados.review_card(card=card, rating= Rating.Again)[0]
    card_user.question_metrics[question_id] = card.to_dict()
    # print(question_difficulty)
    match(question_difficulty):
        case i if i in [1]:
            sel_dif = "Easy"
        case i if i in [2,3]:
            sel_dif = "Medium"
        case i if i in [4,5]:
            sel_dif = "Hard"
    getattr(card_user.difficulty_metrics, sel_dif).total_attempts += 1
    attempt_count = getattr(card_user.difficulty_metrics, sel_dif).total_attempts
    #Calculates a running mean that shows how often the answer has been consistently correct.
    if check == True:
        getattr(card_user.difficulty_metrics, sel_dif).success_rate =  getattr(card_user.difficulty_metrics, sel_dif).success_rate + ((1-getattr(card_user.difficulty_metrics, sel_dif).success_rate)/attempt_count)
    else:
        getattr(card_user.difficulty_metrics, sel_dif).success_rate =  getattr(card_user.difficulty_metrics, sel_dif).success_rate + ((0-getattr(card_user.difficulty_metrics, sel_dif).success_rate)/attempt_count)

    tm.update_user(user_id,client, card_user)
    return("Update successful!")
 

def assess_practice_dynamic(cursession: Session, entry: NextEntry):
    #Updates the question in the current session, updates the card in the User's history, and reorders the questions in the session's question list according to when each question is due, then returns the next question.

    if len(cursession.question_list)>0:
        #Update User selection
        cursession.question_list[0]["user_answer"] =  entry.answer_selection
        #Update Session Metrics:
        match(cursession.question_list[0]["difficulty_rating"]):
            case i if i in [1]:
                cursession.practice_easy_cards +=1
            case i if i in [2,3]:
                cursession.practice_medium_cards +=1
            case i if i in [4,5]:
                cursession.practice_hard_cards +=1
        #Update Correct status for question
        cursession.question_list[0]["correct"] = True if cursession.question_list[0]["user_answer"] == cursession.question_list[0]["question_answer"] else False
        card_update(
            client = cursession.client,
            user_id=cursession.user,
            question_id=cursession.question_list[0]["_id"],
            selected_difficulty=entry.answer_difficulty_selection,
            question_difficulty=cursession.question_list[0]["difficulty_rating"],
            check = cursession.question_list[0]["correct"]
        )
        cursession = reorder_question_list(cursession)
        cursession.answered +=1


        tm.update_session(cursession.id, cursession.client, cursession)
        
        if len(cursession.question_list)>0:
            return(cursession.question_list[0])
        else:
            return({
                "message": "All cards complete!",
                "total_cards_covered": cursession.answered,
                "easy_cards_covered": cursession.practice_easy_cards,
                "medium_cards_covered": cursession.practice_medium_cards,
                "hard_cards_covered": cursession.practice_hard_cards
            })
    else:
        return({
            "message": "All cards complete!",
            "total_cards_covered": cursession.answered,
            "easy_cards_covered": cursession.practice_easy_cards,
            "medium_cards_covered": cursession.practice_medium_cards,
            "hard_cards_covered": cursession.practice_hard_cards
        })

     

# ASSESSMENT SESSION FUNCTIONS ======================================================================


#Update assessment session after each submitted answer.

def assess_dynamic(session, entry):
    #Update question
    
    if session.answered <3:
        session.question_list[session.answered]["user_answer"] = entry.answer_selection
        if session.question_list[session.answered]["question_answer"] != entry.answer_selection:
            session.question_list[session.answered]["correct"] = False
            session.total_score -= 1
        else:
            session.question_list[session.answered]["correct"] = True
            session.total_score += 1
        session.answered +=1
        session.score_average += session.total_score/session.answered
        tm.update_session(session.id,session.client,session)
        return(session.question_list[session.answered]) 
    else:
        return(dynamic_dif_adjust(session, entry))

def calculate_question_score(bank, total_questions, current_difficulty, total_score, polarity):
    # Get the proportional base score for each difficulty level
    positive_difficulty_weights = bank["positive_weights"]
    negative_difficulty_weights = bank["negative_weights"]
    # Sum of weights to normalize
    total_weight_sum = sum(positive_difficulty_weights) if polarity == True else sum(negative_difficulty_weights)
    
    # Calculate score based on difficulty weight and total score
    if polarity == True:
        question_score = ((positive_difficulty_weights[current_difficulty - 1] / total_weight_sum) * total_score)/2
    else:
        question_score = ((negative_difficulty_weights[current_difficulty - 1] / total_weight_sum) * total_score)/2
    return round(question_score, 2)

#Dynamic Difficulty algorithm
#[NEED TO IMPLEMENT] Optional subject seperation, after a set amount for one subject is finished, switch to another subject and restart difficulty settings.
#
def dynamic_dif_adjust(cursession, entry):
    # print("Starting dynamic_dif_adjust function")
    
    # Get current question index
    
    for i in cursession.question_list:
        if i["_id"] == entry.question_id:
            q_index = cursession.question_list.index(i)
    
    
    # print(f"Current question index: {q_index}")
    
    # Increment answered questions
    cursession.answered += 1
    # print(f"Incremented answered questions to: {cursession.answered}")
    
    # Set user answer in database
    cursession.question_list[q_index]["user_answer"] = entry.answer_selection
    # print(f"Recorded user answer: {entry.answer_selection}")
    
    # Check and update score based on correctness
    if cursession.question_list[q_index]["question_answer"] != entry.answer_selection:
        # print("Answer is incorrect")
        cursession.question_list[q_index]["correct"] = False
        # Decrease score for incorrect answer
        score_change = calculate_question_score(tm.get_bank(cursession.bank, cursession.client),len(cursession.question_list), cursession.question_list[q_index]["difficulty_rating"], cursession.max_score, cursession.question_list[q_index]["correct"]) 
        cursession.total_score += score_change
        # print(f"Score decreased by {-score_change}. New total score: {cursession.total_score}")
    else:
        # print("Answer is correct")
        cursession.question_list[q_index]["correct"] = True
        # Increase score for correct answer
        score_change = calculate_question_score(tm.get_bank(cursession.bank, cursession.client),len(cursession.question_list), cursession.question_list[q_index]["difficulty_rating"], cursession.max_score, cursession.question_list[q_index]["correct"]) 
        cursession.total_score += score_change
        # print(f"Score increased by {score_change}. New total score: {cursession.total_score}")
    
    # Update average score
    cursession.score_average = cursession.total_score/cursession.max_score
    # print(f"Updated score average: {cursession.score_average}")
    
    # print(f"Current difficulty {cursession.adapt_difficulty}")
    # Update adaptive index
    recent_correct = sum([1 for i in cursession.question_list[q_index:(q_index-3):-1] if i["correct"]==True])
    cursession.adapt_index = 1-(1/(0.5*cursession.total_score + 0.5*recent_correct))
    # print(f"Updated adapt index: {cursession.adapt_index}")
    
    # Adjust difficulty based on adaptive index
    if cursession.adapt_index > 0.7:
        # print("Adapt index is high. Attempting to increase difficulty.")
        cursession.adapt_difficulty += 1 if cursession.adapt_difficulty < 5 else 0
        # print(f"New adapt difficulty: {cursession.adapt_difficulty}")
    elif cursession.adapt_index < 0.4:
        # print("Adapt index is low. Attempting to decrease difficulty.")
        cursession.adapt_difficulty -= 1 if cursession.adapt_difficulty > 1 else 0
        # print(f"New adapt difficulty: {cursession.adapt_difficulty}")
    
    # print(f"Current question is at position{q_index} and has difficulty {cursession.question_list[q_index]['difficulty_rating']}. The question at position {cursession.answered} has the difficulty {cursession.question_list[cursession.answered]['difficulty_rating']}. The required difficulty is {cursession.adapt_difficulty}.")
    # Select next question
    if cursession.question_list[cursession.answered]["difficulty_rating"] != cursession.adapt_difficulty:
        # print("Selecting a new question using question_selector")
        next_q = question_selector(cursession.adapt_difficulty, cursession.question_list)
        # print(f"Next question is at position {next_q}, it is swapped with the question at position {cursession.answered}")
        cursession.question_list[cursession.answered], cursession.question_list[next_q] = cursession.question_list[next_q], cursession.question_list[cursession.answered]

    tm.update_session(cursession.id,cursession.client,cursession)
    # print("Returning next question from current list")
    return cursession.question_list[cursession.answered]

def question_selector(dif, qlist):
    scanned=[]
    
    for i in range(len(qlist)):
        
        if qlist[i]["difficulty_rating"] == dif and "user_answer" not in qlist[i]:
            return i

    scanned.append(dif)
    if dif == 1:
        if dif+1 in scanned.append(dif):
            dif = max(dif)+1

    return(question_selector(dif-1, qlist))
    
    return {"message": "No questions found!"}  # Added return to handle cases where no question is found