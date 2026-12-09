"""Local web dashboard for the Student Grade Analyzer."""

import json
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

from grade_analyzer import MAX_MARK, MAX_SUBJECT_NAME_LENGTH, MAX_SUBJECTS, PASS_MARK
from main import DEFAULT_CLASSES
from storage import (
    load_classes,
    load_subjects,
    normalize_classes,
    normalize_subjects,
    save_classes,
)

DATA_FILE = Path(__file__).with_name("student_data.json")
WEB_DIR = Path(__file__).with_name("web")
MAX_REQUEST_BYTES = 1_000_000


class DashboardHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/api/classes":
            return super().do_GET()

        try:
            classes = load_classes(DATA_FILE, DEFAULT_CLASSES)
            subjects = load_subjects(DATA_FILE)
        except (OSError, ValueError) as error:
            self.send_json(500, {"error": f"Could not load student data: {error}"})
            return

        self.send_json(
            200,
            {
                "subjects": subjects,
                "maxSubjects": MAX_SUBJECTS,
                "maxSubjectName": MAX_SUBJECT_NAME_LENGTH,
                "maxMark": MAX_MARK,
                "passMark": PASS_MARK,
                "classes": classes,
            },
        )

    def do_POST(self):
        if self.path != "/api/classes":
            self.send_json(404, {"error": "Not found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            if content_length < 1 or content_length > MAX_REQUEST_BYTES:
                raise ValueError("request body must be between 1 byte and 1 MB")
            payload = json.loads(self.rfile.read(content_length))
            if not isinstance(payload, dict):
                raise ValueError("request body must be a JSON object")
            subjects = normalize_subjects(payload.get("subjects"))
            classes = normalize_classes(payload.get("classes"), subjects)
        except (ValueError, TypeError) as error:
            self.send_json(400, {"error": str(error)})
            return

        try:
            save_classes(DATA_FILE, classes, subjects)
        except OSError as error:
            self.send_json(500, {"error": f"Could not save student data: {error}"})
            return

        self.send_json(200, {"ok": True})


def main():
    address = ("127.0.0.1", 8000)
    print("Student Grade Analyzer dashboard: http://127.0.0.1:8000")
    print("Press Ctrl+C to stop the server.")
    HTTPServer(address, DashboardHandler).serve_forever()


if __name__ == "__main__":
    main()
