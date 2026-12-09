# Student Grade Analyzer (Python)

A command-line application that analyzes student marks and generates
academic performance reports.

## Features
- Add students and enter marks for multiple subjects (with input validation)
- Calculate total and average marks
- Assign letter grades and Pass/Fail status
- Individual report cards and a class performance summary
- Student ranking and CSV export
- Multiple classes (5 by default, more can be added) with an overall comparison
- Automatic JSON saving and loading of classes and student marks between runs
- Animated futuristic black & red web dashboard (floating grade/math glyphs, glowing cards) with student reports, class comparisons, and CSV export
- Editable subjects: rename, add or remove subjects from the dashboard (saved in `student_data.json` and shared with the CLI)

## Python Concepts Used
Variables, data types, conditionals, loops, functions, lists, dictionaries,
file handling (CSV) and unit testing.

## Grading Scale
| Average | Grade |
|---------|-------|
| 90+     | A+    |
| 80-89   | A     |
| 70-79   | B     |
| 60-69   | C     |
| 50-59   | D     |
| 35-49   | E     |
| < 35    | F     |

A student **fails** if any subject mark is below 35.

## Project Structure
```
student-grade-analyzer/
├── main.py              # CLI menu and user input
├── grade_analyzer.py    # Core calculations and report formatting
├── storage.py           # JSON persistence for classes and student marks
├── web_app.py           # Local web server and dashboard API
├── web/                 # Responsive dashboard assets
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── tests/
│   ├── test_grade_analyzer.py
│   └── test_storage.py
├── LINKEDIN_POST.md
└── README.md
```

## How to Run
```bash
python main.py
```
Add students with option `1`, switch classes with `5`, and compare classes with `6`.
Classes and marks are saved automatically in `student_data.json` beside `main.py`
when a student or class is added. Existing data is loaded at startup, and calculated
totals, averages, grades, and statuses are rebuilt from the saved marks.

## Web Dashboard
Run the local dashboard with:
```bash
python web_app.py
```
Then open `http://127.0.0.1:8000`. The dashboard shares the same `student_data.json`
file as the CLI, so updates made in either interface appear in the other.

## Run Tests
```bash
python -m unittest discover tests
```

## Tools
Python 3.8+, VS Code / Google Colab
