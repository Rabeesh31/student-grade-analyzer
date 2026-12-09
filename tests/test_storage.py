import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from grade_analyzer import SUBJECTS, build_student_record  # noqa: E402
from storage import load_classes, load_subjects, save_classes  # noqa: E402


class StorageTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.directory.name, "students.json")
        self.marks = dict.fromkeys(SUBJECTS, 85)

    def tearDown(self):
        self.directory.cleanup()

    def test_missing_file_returns_default_classes(self):
        self.assertEqual(load_classes(self.path, ["Class 1"]), {"Class 1": []})

    def test_round_trip_rebuilds_derived_fields(self):
        classes = {
            "Class 1": [build_student_record("Alex", self.marks)],
            "Advanced Class": [],
        }
        classes["Class 1"][0]["average"] = -1

        save_classes(self.path, classes)
        loaded = load_classes(self.path, ["Class 1"])

        self.assertEqual(list(loaded), ["Class 1", "Advanced Class"])
        self.assertEqual(loaded["Class 1"][0]["average"], 85.0)
        self.assertEqual(loaded["Class 1"][0]["grade"], "A")

    def test_invalid_mark_is_rejected(self):
        save_classes(self.path, {"Class 1": [
            {"name": "Alex", "marks": dict(self.marks, Maths=101)}
        ]})

        with self.assertRaisesRegex(ValueError, "invalid mark"):
            load_classes(self.path, ["Class 1"])

    def test_custom_subjects_round_trip(self):
        subjects = ["Physics", "Art"]
        marks = {"Physics": 90, "Art": 70}
        save_classes(
            self.path,
            {"Class 1": [build_student_record("Alex", marks)]},
            subjects,
        )

        self.assertEqual(load_subjects(self.path), subjects)
        loaded = load_classes(self.path, ["Class 1"])
        self.assertEqual(list(loaded["Class 1"][0]["marks"]), subjects)
        self.assertEqual(loaded["Class 1"][0]["average"], 80.0)

    def test_marks_must_match_saved_subjects(self):
        with self.assertRaises(ValueError):
            save_classes(self.path, {"Class 1": [
                {"name": "Alex", "marks": {"Physics": 90}}
            ]}, ["Physics", "Art"])
            load_classes(self.path, ["Class 1"])

    def test_duplicate_subjects_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicate subject"):
            save_classes(self.path, {"Class 1": []}, ["Art", "art"])

    def test_missing_file_uses_default_subjects(self):
        self.assertEqual(load_subjects(self.path), SUBJECTS)


if __name__ == "__main__":
    unittest.main()
