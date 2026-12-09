"""JSON persistence for student records and classes."""

import json
import math
import os
import tempfile

from grade_analyzer import (
    MAX_MARK,
    MAX_SUBJECT_NAME_LENGTH,
    MAX_SUBJECTS,
    SUBJECTS,
    build_student_record,
)


def normalize_subjects(saved_subjects):
    """Validate a list of subject names (None means the default subjects)."""
    if saved_subjects is None:
        return list(SUBJECTS)
    if not isinstance(saved_subjects, list):
        raise ValueError("subjects must be a list")

    subjects = []
    seen = set()
    for subject in saved_subjects:
        if not isinstance(subject, str) or not subject.strip():
            raise ValueError("subject names must be non-empty strings")
        subject = " ".join(subject.split())
        if len(subject) > MAX_SUBJECT_NAME_LENGTH:
            raise ValueError(
                f"subject names can be at most {MAX_SUBJECT_NAME_LENGTH} characters"
            )
        if subject.lower() in seen:
            raise ValueError(f"duplicate subject {subject!r}")
        seen.add(subject.lower())
        subjects.append(subject)

    if not 1 <= len(subjects) <= MAX_SUBJECTS:
        raise ValueError(f"there must be between 1 and {MAX_SUBJECTS} subjects")
    return subjects


def _read_payload(path):
    with open(path, "r", encoding="utf-8") as file:
        payload = json.load(file)
    if not isinstance(payload, dict) or payload.get("version") != 1:
        raise ValueError("unsupported or invalid data file format")
    return payload


def load_subjects(path):
    """Load the saved subject list, or the defaults when none is saved."""
    if not os.path.exists(path):
        return list(SUBJECTS)
    return normalize_subjects(_read_payload(path).get("subjects"))


def load_classes(path, default_classes):
    """Load classes from JSON, or return the defaults when no file exists."""
    if not os.path.exists(path):
        return {name: [] for name in default_classes}

    payload = _read_payload(path)
    subjects = normalize_subjects(payload.get("subjects"))
    return normalize_classes(payload.get("classes"), subjects)


def normalize_classes(saved_classes, subjects=None):
    """Validate saved class data and rebuild each student's calculated fields."""
    if not isinstance(saved_classes, dict) or not saved_classes:
        raise ValueError("saved data must contain at least one class")

    subjects = normalize_subjects(subjects)
    classes = {}
    for class_name, saved_students in saved_classes.items():
        if not isinstance(class_name, str) or not class_name.strip():
            raise ValueError("class names must be non-empty strings")
        if not isinstance(saved_students, list):
            raise ValueError(f"students for {class_name!r} must be a list")

        students = []
        seen_names = set()
        for saved_student in saved_students:
            if not isinstance(saved_student, dict):
                raise ValueError(f"invalid student record in {class_name!r}")
            name = saved_student.get("name")
            marks = saved_student.get("marks")
            if not isinstance(name, str) or not name.strip():
                raise ValueError(f"student names in {class_name!r} must be non-empty")
            if name.strip().lower() in seen_names:
                raise ValueError(f"duplicate student name {name!r} in {class_name!r}")
            if not isinstance(marks, dict) or set(marks) != set(subjects):
                raise ValueError(f"{name!r} must have marks for every subject")

            for subject, mark in marks.items():
                if (
                    isinstance(mark, bool)
                    or not isinstance(mark, (int, float))
                    or (isinstance(mark, float) and not math.isfinite(mark))
                    or not 0 <= mark <= MAX_MARK
                ):
                    raise ValueError(
                        f"invalid mark for {name!r} in {subject!r}: {mark!r}"
                    )

            seen_names.add(name.strip().lower())
            ordered_marks = {subject: marks[subject] for subject in subjects}
            students.append(build_student_record(name.strip(), ordered_marks))
        classes[class_name] = students

    return classes


def save_classes(path, classes, subjects=None):
    """Atomically save class names, student names and marks as JSON."""
    payload = {
        "version": 1,
        "subjects": normalize_subjects(subjects),
        "classes": {
            class_name: [
                {"name": student["name"], "marks": student["marks"]}
                for student in students
            ]
            for class_name, students in classes.items()
        },
    }

    directory = os.path.dirname(os.path.abspath(path))
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", dir=directory, delete=False
        ) as file:
            temporary_path = file.name
            json.dump(payload, file, ensure_ascii=False, indent=2)
            file.write("\n")
        os.replace(temporary_path, path)
    finally:
        if temporary_path and os.path.exists(temporary_path):
            os.remove(temporary_path)
