import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from grade_analyzer import (  # noqa: E402
    build_student_record,
    calculate_average,
    calculate_total,
    class_statistics,
    determine_grade,
    determine_status,
)


class GradeAnalyzerTests(unittest.TestCase):
    def setUp(self):
        self.marks = {"A": 90, "B": 80, "C": 70}

    def test_total_and_average(self):
        self.assertEqual(calculate_total(self.marks), 240)
        self.assertEqual(calculate_average(self.marks), 80.0)

    def test_grades(self):
        self.assertEqual(determine_grade(95), "A+")
        self.assertEqual(determine_grade(65), "C")
        self.assertEqual(determine_grade(34), "F")

    def test_status(self):
        self.assertEqual(determine_status(self.marks), "Pass")
        self.assertEqual(determine_status({"A": 90, "B": 30}), "Fail")

    def test_class_statistics(self):
        students = [
            build_student_record("X", {"Maths": 90, "Science": 90, "English": 90,
                                       "Computer Science": 90, "Social Studies": 90}),
            build_student_record("Y", {"Maths": 30, "Science": 90, "English": 90,
                                       "Computer Science": 90, "Social Studies": 90}),
        ]
        stats = class_statistics(students)
        self.assertEqual(stats["passed"], 1)
        self.assertEqual(stats["failed"], 1)
        self.assertEqual(stats["topper"]["name"], "X")


if __name__ == "__main__":
    unittest.main()
