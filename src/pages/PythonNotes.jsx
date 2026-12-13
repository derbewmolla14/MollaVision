import { Link } from 'react-router-dom';
import { FiArrowLeft, FiBookOpen } from 'react-icons/fi';
import { pythonNotes } from '../data/pythonNotes';

const PythonNotes = () => (
  <main className="min-h-screen bg-slate-50">
    <div className="container-custom py-10 md:py-14">
      <Link to="/courses/python" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"><FiArrowLeft /> Python course</Link>
      <header className="mt-6 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-800 p-8 text-white md:p-10">
        <FiBookOpen size={28} />
        <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-blue-100">Programming notes</p>
        <h1 className="mt-2 text-4xl font-bold">Python Notes</h1>
        <p className="mt-3 max-w-2xl text-blue-100">A focused reference for the Python concepts used throughout the lessons. Examples are short and ready to adapt.</p>
      </header>
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {pythonNotes.map((note, index) => (
          <article key={note.title} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <p className="text-sm font-semibold text-blue-600">NOTE {String(index + 1).padStart(2, '0')}</p>
            <h2 className="mt-2 text-xl font-bold text-slate-900">{note.title}</h2>
            <p className="mt-2 text-slate-600">{note.summary}</p>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm leading-6 text-slate-100"><code>{note.code}</code></pre>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600">
              {note.points.map((point) => <li key={point}>{point}</li>)}
            </ul>
          </article>
        ))}
      </div>
    </div>
  </main>
);

export default PythonNotes;
