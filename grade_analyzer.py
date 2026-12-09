"""Core logic for the Student Grade Analyzer.

Contains pure functions for calculating totals, averages, grades,
pass/fail status, class statistics and formatted reports.
"""

SUBJECTS = ["Maths", "Science", "English", "Computer Science", "Social Studies"]
MAX_MARK = 100
MAX_SUBJECTS = 12
MAX_SUBJECT_NAME_LENGTH = 40
PASS_MARK = 35

# (minimum average, grade) checked from highest to lowest
GRADE_SCALE = [
    (90, "A+"),
    (80, "A"),
    (70, "B"),
    (60, "C"),
    (50, "D"),
    (PASS_MARK, "E"),
]


def calculate_total(marks):
    """Return the sum of all subject marks."""
    return sum(marks.values())


def calculate_average(marks):
    """Return the average mark rounded to two decimals."""
    if not marks:
        return 0.0
    return round(calculate_total(marks) / len(marks), 2)


def determine_grade(average):
    """Map an average mark to a letter grade."""
    for minimum, grade in GRADE_SCALE:
        if average >= minimum:
            return grade
    return "F"


def determine_status(marks):
    """A student passes only if every subject is at or above PASS_MARK."""
    for mark in marks.values():
        if mark < PASS_MARK:
            return "Fail"
    return "Pass"


def build_student_record(name, marks):
    """Create a complete student record (dictionary) from name and marks."""
    average = calculate_average(marks)
    return {
        "name": name,
        "marks": dict(marks),
        "total": calculate_total(marks),
        "average": average,
        "grade": determine_grade(average),
        "status": determine_status(marks),
    }


def rank_students(students):
    """Return students sorted by total marks, highest first."""
    return sorted(students, key=lambda s: s["total"], reverse=True)


def find_student(students, name):
    """Return the student whose name matches (case-insensitive), else None."""
    for student in students:
        if student["name"].lower() == name.strip().lower():
            return student
    return None


def class_statistics(students):
    """Return summary statistics for the whole class."""
    if not students:
        return None

    averages = [s["average"] for s in students]
    passed = [s for s in students if s["status"] == "Pass"]

    grade_distribution = {}
    for student in students:
        grade_distribution[student["grade"]] = (
            grade_distribution.get(student["grade"], 0) + 1
        )

    subject_totals = {subject: 0 for subject in students[0]["marks"]}
    for student in students:
        for subject, mark in student["marks"].items():
            subject_totals[subject] = subject_totals.get(subject, 0) + mark
    subject_averages = {
        subject: round(total / len(students), 2)
        for subject, total in subject_totals.items()
    }

    return {
        "count": len(students),
        "class_average": round(sum(averages) / len(averages), 2),
        "highest_average": max(averages),
        "lowest_average": min(averages),
        "passed": len(passed),
        "failed": len(students) - len(passed),
        "pass_percentage": round(len(passed) / len(students) * 100, 2),
        "grade_distribution": dict(sorted(grade_distribution.items())),
        "subject_averages": subject_averages,
        "topper": rank_students(students)[0],
    }


def format_student_report(student):
    """Return a printable report card for one student."""
    line = "=" * 44
    lines = [line, f"REPORT CARD - {student['name']}", line]
    for subject, mark in student["marks"].items():
        lines.append(f"{subject:<22}{mark:>6} / {MAX_MARK}")
    lines += [
        "-" * 44,
        f"{'Total':<22}{student['total']:>6} / {MAX_MARK * len(student['marks'])}",
        f"{'Average':<22}{student['average']:>6}",
        f"{'Grade':<22}{student['grade']:>6}",
        f"{'Status':<22}{student['status']:>6}",
        line,
    ]
    return "\n".join(lines)


def format_class_report(students):
    """Return a printable class performance summary."""
    stats = class_statistics(students)
    if stats is None:
        return "No student data available."

    line = "=" * 44
    lines = [
        line,
        "CLASS PERFORMANCE SUMMARY",
        line,
        f"Total students   : {stats['count']}",
        f"Class average    : {stats['class_average']}",
        f"Highest average  : {stats['highest_average']}",
        f"Lowest average   : {stats['lowest_average']}",
        f"Passed / Failed  : {stats['passed']} / {stats['failed']}",
        f"Pass percentage  : {stats['pass_percentage']}%",
        f"Topper           : {stats['topper']['name']} "
        f"({stats['topper']['total']} marks)",
        "",
        "Grade distribution:",
    ]
    for grade, count in stats["grade_distribution"].items():
        lines.append(f"  {grade:<3} {'#' * count} ({count})")

    lines += ["", "Subject averages:"]
    for subject, avg in stats["subject_averages"].items():
        lines.append(f"  {subject:<22}{avg:>6}")
    lines.append(line)
    return "\n".join(lines)


def format_ranking_table(students):
    """Return a ranked leaderboard table."""
    header = f"{'Rank':<6}{'Name':<20}{'Total':>7}{'Avg':>8}{'Grade':>7}{'Status':>8}"
    lines = [header, "-" * len(header)]
    for rank, s in enumerate(rank_students(students), start=1):
        lines.append(
            f"{rank:<6}{s['name']:<20}{s['total']:>7}"
            f"{s['average']:>8}{s['grade']:>7}{s['status']:>8}"
        )
    return "\n".join(lines)
