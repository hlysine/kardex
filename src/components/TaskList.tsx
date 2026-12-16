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

/**
 * A single task: tap the checkbox to complete, tap the text to edit.
 * Rows are at least 32px tall so adjacent tasks are easy to hit on mobile.
 */
export function TaskRow({
  cardId,
  task,
  onToggle,
}: {
  cardId: string;
  task: Task;
  /** Override the default toggle (e.g. to show an undo toast) */
  onToggle?: () => void;
}) {
  const done = task.completedAt !== null;
  return (
    <li className="flex items-center min-h-8">
      <label className="flex items-center justify-center h-8 w-9 shrink-0 cursor-pointer -ml-1">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={done}
          onChange={() => (onToggle ? onToggle() : toggleTask(cardId, task.id))}
          aria-label="Complete task"
        />
      </label>
      <input
        type="text"
        className={cn(
          'flex-1 min-w-0 h-8 bg-transparent text-base outline-none focus:bg-base-200 rounded-field px-2',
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
        enterKeyHint="done"
        autoComplete="off"
        spellCheck={false}
        aria-label="Task"
      />
      <button
        type="button"
        className="btn btn-ghost btn-square h-8 w-10 text-base-content/30 hover:text-error shrink-0 -mr-1"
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
    <div className="flex flex-col px-1">
      {active.length > 0 && (
        <ul className="flex flex-col divide-y divide-base-200">
          {active.map(task => (
            <TaskRow key={task.id} cardId={card.id} task={task} />
          ))}
        </ul>
      )}
      <div
        className={cn(
          'flex items-center min-h-8 text-base-content/40 focus-within:text-base-content',
          active.length > 0 && 'border-t border-base-200'
        )}
      >
        <span className="flex items-center justify-center w-9 shrink-0 -ml-1">
          <FaPlus className="w-3.5 h-3.5" />
        </span>
        <input
          type="text"
          className="flex-1 min-w-0 h-8 bg-transparent text-base outline-none px-2 placeholder:text-base-content/40"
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
            className="flex items-center gap-2 text-sm text-base-content/50 self-start h-9 pr-3"
            onClick={() => setShowDone(!showDone)}
            aria-expanded={showDone}
          >
            <span className="flex items-center justify-center w-7">
              {showDone ? (
                <FaChevronDown className="w-3 h-3" />
              ) : (
                <FaChevronRight className="w-3 h-3" />
              )}
            </span>
            {done.length} completed
          </button>
          {showDone && (
            <ul className="flex flex-col divide-y divide-base-200">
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
