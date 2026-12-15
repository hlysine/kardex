import { useState } from 'react';
import { FaChevronDown, FaChevronRight, FaPlus } from 'react-icons/fa';
import {
  addTask,
  removeTask,
  toggleTask,
  updateTask,
  type PatientCard,
  type Task,
} from '../data/cards';
import { cn } from '../utils/uiUtils';

function TaskRow({ cardId, task }: { cardId: string; task: Task }) {
  const done = task.completedAt !== null;
  return (
    <li className="flex items-center gap-1.5 group">
      <input
        type="checkbox"
        className="checkbox checkbox-xs shrink-0"
        checked={done}
        onChange={() => toggleTask(cardId, task.id)}
        aria-label="Complete task"
      />
      <input
        type="text"
        className={cn(
          'flex-1 min-w-0 bg-transparent text-sm py-0.5 outline-none focus:bg-base-200 rounded px-1 -mx-1',
          done && 'line-through opacity-50'
        )}
        value={task.text}
        onChange={e => updateTask(cardId, task.id, { text: e.target.value })}
        onBlur={e => {
          if (!e.target.value.trim()) removeTask(cardId, task.id);
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
        autoComplete="off"
        spellCheck={false}
        aria-label="Task"
      />
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square text-base-content/30 hover:text-error shrink-0"
        onClick={() => removeTask(cardId, task.id)}
        aria-label="Remove task"
      >
        ✕
      </button>
    </li>
  );
}

export default function TaskList({ card }: { card: PatientCard }) {
  const [text, setText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const active = card.tasks.filter(t => t.completedAt === null);
  const done = card.tasks
    .filter(t => t.completedAt !== null)
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));

  const submit = () => {
    if (!text.trim()) return;
    addTask(card.id, text);
    setText('');
  };

  return (
    <div className="flex flex-col gap-0.5">
      {active.length > 0 && (
        <ul className="flex flex-col">
          {active.map(task => (
            <TaskRow key={task.id} cardId={card.id} task={task} />
          ))}
        </ul>
      )}
      <div className="flex items-center gap-1.5 text-base-content/40 focus-within:text-base-content">
        <FaPlus className="w-3 h-3 mx-0.5 shrink-0" />
        <input
          type="text"
          className="flex-1 min-w-0 bg-transparent text-sm py-0.5 outline-none placeholder:text-base-content/40"
          placeholder="Add task"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') submit();
          }}
          onBlur={submit}
          enterKeyHint="done"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      {done.length > 0 && (
        <>
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-base-content/50 self-start py-0.5"
            onClick={() => setShowDone(!showDone)}
          >
            {showDone ? (
              <FaChevronDown className="w-2.5 h-2.5" />
            ) : (
              <FaChevronRight className="w-2.5 h-2.5" />
            )}
            {done.length} completed
          </button>
          {showDone && (
            <ul className="flex flex-col">
              {done.map(task => (
                <TaskRow key={task.id} cardId={card.id} task={task} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
