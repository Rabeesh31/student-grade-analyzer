"""Student Grade Analyzer - command line application (multi-class)."""

import csv
from pathlib import Path

from grade_analyzer import (
    MAX_MARK,
    PASS_MARK,
    build_student_record,
    class_statistics,
    find_student,
    format_class_report,
    format_ranking_table,
    format_student_report,
)
from storage import load_classes, load_subjects, save_classes

DEFAULT_CLASSES = ["Class 1", "Class 2", "Class 3", "Class 4", "Class 5"]
DATA_FILE = Path(__file__).with_name("student_data.json")

MENU = """
========== STUDENT GRADE ANALYZER ==========
Current class: {current}
1. Add student
2. View student report card
3. View class summary
4. View ranking
5. Switch class / add new class
6. Overall comparison of all classes
7. Export all classes to CSV
0. Exit
"""


WELCOME = """
############################################
#                                          #
#         STUDENT GRADE ANALYZER           #
#                                          #
#   Marks, grades and reports for all      #
#   your classes in one place.             #
#                                          #
############################################

  [1] Add Student        [4] Ranking
  [2] Report Card        [5] Switch / Add Class
  [3] Class Summary      [6] Compare All Classes
                         [7] Export CSV
  [0] Exit

  Pass mark: {pass_mark} in every subject
"""


def show_welcome():
    """Display the front page before the main menu."""
    print(WELCOME.format(pass_mark=PASS_MARK))
    input("Press Enter to continue...")


BACK = "b"


def read_mark(subject):
    """Prompt for a mark (0-MAX_MARK). Returns None if the user types B."""
    while True:
        raw = input(f"  {subject} (0-{MAX_MARK}, B = back): ").strip()
        if raw.lower() == BACK:
            return None
        try:
            mark = float(raw)
        except ValueError:
            print("  Please enter a number.")
            continue
        if 0 <= mark <= MAX_MARK:
            return int(mark) if mark.is_integer() else mark
        print(f"  Mark must be between 0 and {MAX_MARK}.")


def add_student(students, subjects):
    name = input("Student name (B = back): ").strip()
    if name.lower() == BACK:
        return False
    if not name:
        print("Name cannot be empty.")
        return False
    if find_student(students, name):
        print("A student with this name already exists in this class.")
        return False

    marks = {}
    for subject in subjects:
        mark = read_mark(subject)
        if mark is None:
            print("Cancelled. Back to main menu.")
            return False
        marks[subject] = mark
    record = build_student_record(name, marks)
    students.append(record)
    print(f"Added {name}. Status: {record['status']} (pass mark is {PASS_MARK}).")
    return True


def view_student(students):
    if not students:
        print("No students in this class yet.")
        return
    name = input("Student name (B = back): ")
    if name.strip().lower() == BACK:
        return
    student = find_student(students, name)
    if student is None:
        print("Student not found.")
        return
    print(format_student_report(student))
    failed = [s for s, m in student["marks"].items() if m < PASS_MARK]
    if failed:
        print(f"Below {PASS_MARK} in: {', '.join(failed)}")


def switch_class(classes, current):
    """Let the user pick an existing class or create a new one."""
    names = list(classes)
    for number, name in enumerate(names, start=1):
        print(f"  {number}. {name} ({len(classes[name])} students)")
    print("  N. Add a new class")
    print("  B. Back")
    choice = input("Choose: ").strip()

    if choice.lower() == BACK:
        return current

    if choice.lower() == "n":
        new_name = input("New class name: ").strip()
        if not new_name or new_name in classes:
            print("Invalid or duplicate class name.")
            return current
        classes[new_name] = []
        return new_name
    if choice.isdigit() and 1 <= int(choice) <= len(names):
        return names[int(choice) - 1]
    print("Invalid choice.")
    return current


def compare_classes(classes):
    header = f"{'Class':<14}{'Students':>9}{'Average':>9}{'Pass %':>9}"
    print(header)
    print("-" * len(header))
    for name, students in classes.items():
        stats = class_statistics(students)
        if stats is None:
            print(f"{name:<14}{0:>9}{'-':>9}{'-':>9}")
        else:
            print(f"{name:<14}{stats['count']:>9}"
                  f"{stats['class_average']:>9}{stats['pass_percentage']:>9}")


def export_csv(classes, subjects, path="report.csv"):
    total = sum(len(students) for students in classes.values())
    if total == 0:
        print("No students to export.")
        return
    with open(path, "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(
            ["Class", "Name", *subjects, "Total", "Average", "Grade", "Status"]
        )
        for class_name, students in classes.items():
            for s in students:
                writer.writerow(
                    [class_name, s["name"], *(s["marks"][subject] for subject in subjects), s["total"],
                     s["average"], s["grade"], s["status"]]
                )
    print(f"Report exported to {path}")


def main():
    try:
        classes = load_classes(DATA_FILE, DEFAULT_CLASSES)
        subjects = load_subjects(DATA_FILE)
    except (OSError, ValueError) as error:
        print(f"Could not load saved student data from {DATA_FILE}: {error}")
        return
    current = next(iter(classes))

    show_welcome()
    while True:
        print(MENU.format(current=current))
        choice = input("Choose an option: ").strip()
        students = classes[current]

        if choice == "0":
            print("Goodbye!")
            break
        elif choice == "1":
            if add_student(students, subjects):
                try:
                    save_classes(DATA_FILE, classes, subjects)
                    print(f"Student data saved to {DATA_FILE}.")
                except OSError as error:
                    print(f"Could not save student data to {DATA_FILE}: {error}")
        elif choice == "2":
            view_student(students)
        elif choice == "3":
            print(format_class_report(students))
        elif choice == "4":
            print(format_ranking_table(students) if students
                  else "No students in this class yet.")
        elif choice == "5":
            existing_classes = len(classes)
            current = switch_class(classes, current)
            if len(classes) != existing_classes:
                try:
                    save_classes(DATA_FILE, classes, subjects)
                    print(f"Student data saved to {DATA_FILE}.")
                except OSError as error:
                    print(f"Could not save student data to {DATA_FILE}: {error}")
        elif choice == "6":
            compare_classes(classes)
        elif choice == "7":
            export_csv(classes, subjects)
        else:
            print("Invalid option. Try again.")


if __name__ == "__main__":
    main()
