"""
Quick import script for SampleQBank files (CSV or XLSX)
Usage: python import_sample.py <client_name> <bank_name> [file_path]
"""

import pandas
import sys
from test_mongo import Question, add_to_bank, create_blank_bank

def import_sample_bank(client: str, bank_name: str, file_path: str = None):
    """
    Import questions from SampleQBank file into a question bank.
    
    Args:
        client: Client database name
        bank_name: Name of the question bank (will be created if it doesn't exist)
        file_path: Path to CSV or XLSX file (defaults to SampleQBank.xlsx or SampleQBank.csv)
    """
    # Determine file path
    if file_path is None:
        # Try XLSX first, then CSV
        import os
        if os.path.exists("SampleQBank.xlsx"):
            file_path = "SampleQBank.xlsx"
        elif os.path.exists("SampleQBank.csv"):
            file_path = "SampleQBank.csv"
        else:
            print("Error: SampleQBank.xlsx or SampleQBank.csv not found in current directory")
            return
    
    # Read the file
    print(f"Reading {file_path}...")
    try:
        if file_path.endswith(".xlsx"):
            excelquiz = pandas.read_excel(file_path).to_dict()
        elif file_path.endswith(".csv"):
            excelquiz = pandas.read_csv(file_path).to_dict()
        else:
            print(f"Error: Unsupported file format. Use .xlsx or .csv")
            return
    except Exception as e:
        print(f"Error reading file: {e}")
        return
    
    # Check if file has data
    if not excelquiz.get("Question_content") or len(excelquiz["Question_content"]) == 0:
        print("Warning: File appears to be empty (no questions found)")
        return
    
    # Convert to question format
    quizbank = []
    num_rows = len(excelquiz["Question_content"])
    
    print(f"Processing {num_rows} questions...")
    for i in range(num_rows):
        try:
            # Handle missing Subject2 (make it optional)
            subject2 = excelquiz.get("Subject2", {}).get(i, "")
            subjects = [excelquiz["Subject1"][i]]
            if subject2 and str(subject2).strip():
                subjects.append(subject2)
            
            quizbank.append(
                Question(
                    question_content=str(excelquiz["Question_content"][i]),
                    question_options={
                        "a": str(excelquiz["a"][i]),
                        "b": str(excelquiz["b"][i]),
                        "c": str(excelquiz["c"][i]),
                        "d": str(excelquiz["d"][i])
                    },
                    question_answer=str(excelquiz["Question_answer"][i]).lower().strip(),
                    difficulty_rating=int(excelquiz["Diff"][i]) if "Diff" in excelquiz else int(excelquiz.get("Difficulty_Rating", {}).get(i, 2)),
                    question_subjects=subjects,
                    course=str(excelquiz["Course_id"][i]),
                    module=str(excelquiz["Module_id"][i]),
                    client=client
                ).to_dict()
            )
        except Exception as e:
            print(f"Warning: Skipped row {i+1} due to error: {e}")
            continue
    
    if not quizbank:
        print("Error: No valid questions could be processed")
        return
    
    # Add to bank (bank will be created automatically if it doesn't exist via add_to_bank)
    # But first, let's check if we need to create the bank
    try:
        print(f"Adding {len(quizbank)} questions to bank '{bank_name}' for client '{client}'...")
        added = add_to_bank(quizbank, bank_name, client)
        print(f"✓ Successfully imported {len(added)} questions!")
        print(f"  Bank: {bank_name}")
        print(f"  Client: {client}")
    except Exception as e:
        # If bank doesn't exist, create it first
        if "doesn't exist" in str(e).lower():
            print(f"Bank '{bank_name}' doesn't exist. Creating it...")
            from test_mongo import QuestionBankInput
            bank_input = {
                "name": bank_name,
                "positive_weights": [1, 1.5, 2, 2.5, 3],
                "negative_weights": [0.75, 1.25, 1.75, 2.25, 2.75],
                "client": client
            }
            create_blank_bank(bank_input, client)
            print(f"Bank created. Now adding questions...")
            added = add_to_bank(quizbank, bank_name, client)
            print(f"✓ Successfully imported {len(added)} questions!")
        else:
            print(f"Error importing questions: {e}")
            raise

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python import_sample.py <client_name> <bank_name> [file_path]")
        print("\nExample:")
        print("  python import_sample.py myclient mybank")
        print("  python import_sample.py myclient mybank SampleQBank.xlsx")
        sys.exit(1)
    
    client_name = sys.argv[1]
    bank_name = sys.argv[2]
    file_path = sys.argv[3] if len(sys.argv) > 3 else None
    
    import_sample_bank(client_name, bank_name, file_path)

