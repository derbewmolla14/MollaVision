export const pythonNotes = [
  {
    title: 'Variables and basic types',
    summary: "Names refer to values. Python determines a value's type at runtime.",
    code: "name = 'MollaVision'\nlesson_count = 12\nis_published = True\nrating = 4.8",
    points: ['Common types include str, int, float, and bool.', 'Use descriptive snake_case names.', 'Use type(value) to inspect a value while learning.'],
  },
  {
    title: 'Collections',
    summary: 'Choose a collection based on how you need to store and access values.',
    code: "topics = ['variables', 'loops']\nprofile = {'name': 'Aster', 'active': True}\nunique_ids = {1, 2, 3}",
    points: ['Lists are ordered and mutable.', 'Tuples are ordered and immutable.', 'Dictionaries map keys to values; sets contain unique values.'],
  },
  {
    title: 'Conditions and loops',
    summary: 'Indentation defines blocks. Conditions and loops control which blocks run.',
    code: "for topic in topics:\n    if topic:\n        print(topic)",
    points: ['Use if, elif, and else for branching.', 'for iterates over items; while repeats while a condition is true.', 'Use break to exit a loop and continue to skip to its next iteration.'],
  },
  {
    title: 'Functions',
    summary: 'Functions package reusable behavior and can return results.',
    code: "def course_label(title, level='Beginner'):\n    return f'{title} ({level})'\n\nprint(course_label('Python'))",
    points: ['Define functions with def.', 'Parameters can have defaults.', 'Prefer returning a value over changing unrelated global state.'],
  },
  {
    title: 'Exceptions and files',
    summary: 'Handle expected failures specifically and close files reliably.',
    code: "try:\n    with open('notes.txt', encoding='utf-8') as file:\n        contents = file.read()\nexcept FileNotFoundError:\n    contents = ''",
    points: ['Catch a specific exception instead of using a bare except.', 'The with statement closes the file automatically.', 'Use pathlib for more flexible filesystem paths.'],
  },
];
