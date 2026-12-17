import React, { useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Markdown } from 'tiptap-markdown';
import { Character } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { ConfirmModal } from './ConfirmModal';
import {
  Copy,
  Check,
  Trash2,
  Calendar,
  UserPlus,
  Target,
  Coins,
  Skull,
  Edit3,
  Code2,
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListTodo,
  Quote,
  Code,
  Minus,
  RotateCcw,
  RotateCw
} from 'lucide-react';

interface NotesSectionProps {
  character: Character;
  onUpdateNotes: (id: string, notes: string) => void;
  saved: boolean;
  lang: Language;
}

export const NotesSection: React.FC<NotesSectionProps> = ({
  character,
  onUpdateNotes,
  saved,
  lang
}) => {
  const t = translations[lang];
  const ru = lang==='ru';
  const heading = ru?'Личные записи':'Personal notes';
  const [copied, setCopied] = useState(false);
  const [isRawSourceMode, setIsRawSourceMode] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  // Initialize TipTap with Markdown and TaskList extensions
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Markdown.configure({
        html: false,
        tightLists: true,
        bulletListMarker: '-',
        linkify: true,
        breaks: true,
      }),
    ],
    content: character.notes || '',
    editorProps: {
      attributes: {
        'aria-label': heading,
        role: 'textbox',
        'aria-multiline': 'true',
        class: 'tiptap p-3 sm:p-4 focus:outline-none min-h-[380px]',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const storage = ed.storage as unknown as { markdown?: { getMarkdown: () => string } };
      const md = storage.markdown ? storage.markdown.getMarkdown() : ed.getHTML();
      if (md !== character.notes) onUpdateNotes(character.id, md);
    },
  });

  // Insert template directly into the editor
  const handleInsertTemplate = (templateMarkdown: string) => {
    sfx.playClick();
    if (!editor) return;

    const storage = editor.storage as unknown as { markdown?: { getMarkdown: () => string } };
    const currentMd = storage.markdown ? storage.markdown.getMarkdown() : '';

    if (!currentMd.trim()) {
      editor.commands.setContent(templateMarkdown);
    } else {
      editor.commands.insertContent(`\n\n${templateMarkdown}\n`);
    }
    editor.commands.focus('end');
  };

  const handleCopyNotes = () => {
    sfx.playClick();
    navigator.clipboard.writeText(character.notes || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClearNotes = () => {
    if (!character.notes) return;
    setConfirmClear(true);
  };

  const confirmClearNotes = () => {
    sfx.playClick();
    editor?.commands.clearContent(false);
    onUpdateNotes(character.id, '');
  };

  const handleRawNotesChange = (newNotes: string) => {
    editor?.commands.setContent(newNotes, { emitUpdate: false });
    onUpdateNotes(character.id, newNotes);
  };

  const wordCount = (character.notes || '').trim() ? (character.notes || '').trim().split(/\s+/).length : 0;
  const charCount = (character.notes || '').length;

  return (
    <div className="personal-notes">
      <div className="note-controls">
        <div className="ui-heading">
          <h2>{heading}</h2>
          {/* Action Buttons & Source Mode Toggle */}
          <div className="note-actions">
            {/* Mode Switcher: Visual in-place vs Raw Markdown */}
            <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
              <button
                onClick={() => {
                  sfx.playClick();
                  setIsRawSourceMode(false);
                }}
                aria-pressed={!isRawSourceMode} className="ui-btn"
                title={lang === 'ru' ? 'Визуальный редактор (разметка форматируется на лету)' : 'Visual in-place editor'}
              >
                <Edit3 size={12} />
                <span>{lang === 'ru' ? 'Визуальный' : 'Visual'}</span>
              </button>

              <button
                onClick={() => {
                  sfx.playClick();
                  setIsRawSourceMode(true);
                }}
                aria-pressed={isRawSourceMode} className="ui-btn"
                title={lang === 'ru' ? 'Исходный Markdown код (#, **, -)' : 'Raw Markdown source code'}
              >
                <Code2 size={12} />
                <span>{lang === 'ru' ? 'Код MD' : 'Raw MD'}</span>
              </button>
            </div>

            {/* Copy Button */}
            <button
              aria-label={ru?"Копировать записи":"Copy notes"} onClick={handleCopyNotes}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-xs text-zinc-200 transition"
              title={lang === 'ru' ? 'Скопировать заметки в буфер обмена' : 'Copy notes to clipboard'}
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? (lang === 'ru' ? 'Скопировано!' : 'Copied!') : (lang === 'ru' ? 'Копировать' : 'Copy')}</span>
            </button>

            {/* Clear Button */}
            <button
              aria-label={ru?"Очистить записи":"Clear notes"} onClick={handleClearNotes}
              disabled={!character.notes}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-zinc-950 hover:bg-red-950/40 hover:text-red-400 border border-zinc-800 rounded text-xs text-zinc-400 transition disabled:opacity-30 disabled:pointer-events-none"
              title={lang === 'ru' ? 'Очистить заметки' : 'Clear notes'}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {/* Quick Insert Templates (instantly formats in-place) */}
        <details className="note-templates">
          <summary>{ru?'Шаблоны':'Templates'}</summary>
          <div className="note-tools">
          <button
            type="button"
            onClick={() => handleInsertTemplate(
              lang === 'ru'
                ? `### 📅 Сессия [${new Date().toLocaleDateString()}]:\n- **Место:** \n- **События:** \n- **Итоги:** `
                : `### 📅 Session [${new Date().toLocaleDateString()}]:\n- **Location:** \n- **Events:** \n- **Outcome:** `
            )}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] bg-[var(--ui-canvas)] hover:bg-[var(--ui-raised)] border border-[var(--ui-line)] rounded text-[var(--ui-text)] transition text-xs shrink-0"
          >
            <Calendar size={13} className="text-[var(--ui-info)]" />
            <span>{lang === 'ru' ? '+ Сессия' : '+ Session'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleInsertTemplate(
              lang === 'ru'
                ? `- **👤 NPC / Контакт:** [Имя]\n  - Роль: \n  - Связь: \n  - Отношение: \n  - Заметки: `
                : `- **👤 NPC / Contact:** [Name]\n  - Role: \n  - Affiliation: \n  - Attitude: \n  - Notes: `
            )}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] bg-[var(--ui-canvas)] hover:bg-[var(--ui-raised)] border border-[var(--ui-line)] rounded text-[var(--ui-text)] transition text-xs shrink-0"
          >
            <UserPlus size={13} className="text-[var(--ui-success)]" />
            <span>{lang === 'ru' ? '+ Контакт / NPC' : '+ NPC Contact'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleInsertTemplate(
              lang === 'ru'
                ? `- **🎯 Контракт:** [Название/Цель]\n  - Заказчик: \n  - Задача: \n  - Награда: [eb]\n  - Дедлайн / Риски: `
                : `- **🎯 Contract:** [Name/Target]\n  - Employer: \n  - Objective: \n  - Reward: [eb]\n  - Deadline / Risks: `
            )}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] bg-[var(--ui-canvas)] hover:bg-[var(--ui-raised)] border border-[var(--ui-line)] rounded text-[var(--ui-text)] transition text-xs shrink-0"
          >
            <Target size={13} className="text-[var(--ui-danger)]" />
            <span>{lang === 'ru' ? '+ Контракт' : '+ Contract'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleInsertTemplate(
              lang === 'ru'
                ? `### 📋 Задачи:\n- [ ] Разведка объекта\n- [ ] Связаться с фиксером\n- [ ] Купить боеприпасы`
                : `### 📋 Action Plan:\n- [ ] Recon the target\n- [ ] Contact fixer\n- [ ] Buy ammunition`
            )}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] bg-[var(--ui-canvas)] hover:bg-[var(--ui-raised)] border border-[var(--ui-line)] rounded text-[var(--ui-text)] transition text-xs shrink-0"
          >
            <ListTodo size={13} className="text-[var(--ui-success)]" />
            <span>{lang === 'ru' ? '+ Чеклист' : '+ Checklist'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleInsertTemplate(
              lang === 'ru'
                ? `- **📦 Лут / Схрон:** \n  - Предметы: \n  - Локация / Код: `
                : `- **📦 Loot / Stash:** \n  - Items: \n  - Location / Code: `
            )}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] bg-[var(--ui-canvas)] hover:bg-[var(--ui-raised)] border border-[var(--ui-line)] rounded text-[var(--ui-text)] transition text-xs shrink-0"
          >
            <Coins size={13} className="text-[var(--ui-money)]" />
            <span>{lang === 'ru' ? '+ Лут' : '+ Loot'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleInsertTemplate(
              lang === 'ru'
                ? `- **💀 Долг / Враг:** [Кто]\n  - Сумма / Причина: \n  - Срок расплаты: `
                : `- **💀 Debt / Nemesis:** [Who]\n  - Amount / Reason: \n  - Due Date: `
            )}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[30px] bg-[var(--ui-canvas)] hover:bg-[var(--ui-raised)] border border-[var(--ui-line)] rounded text-[var(--ui-text)] transition text-xs shrink-0"
          >
            <Skull size={13} className="text-[var(--ui-purple)]" />
            <span>{lang === 'ru' ? '+ Долг / Угроза' : '+ Debt / Enemy'}</span>
          </button>
          </div>
        </details>

        {!isRawSourceMode && editor && (
          <div className="note-tools note-format" role="group" aria-label={ru?'Форматирование':'Formatting'}>
            {/* Heading 1 */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleHeading({ level: 1 }).run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center gap-0.5 shrink-0 font-bold ${
                editor.isActive('heading', { level: 1 })
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Заголовок 1 (#)':'Heading 1'} aria-label={ru?'Заголовок 1 (#)':'Heading 1'}
            >
              <Heading1 size={13} />
            </button>

            {/* Heading 2 */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleHeading({ level: 2 }).run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center gap-0.5 shrink-0 font-bold ${
                editor.isActive('heading', { level: 2 })
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Заголовок 2 (##)':'Heading 2'} aria-label={ru?'Заголовок 2 (##)':'Heading 2'}
            >
              <Heading2 size={13} />
            </button>

            {/* Heading 3 */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleHeading({ level: 3 }).run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center gap-0.5 shrink-0 font-bold ${
                editor.isActive('heading', { level: 3 })
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Заголовок 3 (###)':'Heading 3'} aria-label={ru?'Заголовок 3 (###)':'Heading 3'}
            >
              <Heading3 size={13} />
            </button>

            <div className="w-[1px] h-4 bg-zinc-800 mx-0.5 shrink-0" />

            {/* Bold */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleBold().run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center shrink-0 font-bold ${
                editor.isActive('bold')
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Жирный (**)':'Bold'} aria-label={ru?'Жирный (**)':'Bold'}
            >
              <Bold size={13} />
            </button>

            {/* Italic */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleItalic().run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center shrink-0 italic ${
                editor.isActive('italic')
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Курсив (*)':'Italic'} aria-label={ru?'Курсив (*)':'Italic'}
            >
              <Italic size={13} />
            </button>

            <div className="w-[1px] h-4 bg-zinc-800 mx-0.5 shrink-0" />

            {/* Bullet List */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleBulletList().run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center shrink-0 ${
                editor.isActive('bulletList')
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Список (-)':'List'} aria-label={ru?'Список (-)':'List'}
            >
              <List size={13} />
            </button>

            {/* Task List (Interactive Checkboxes) */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleTaskList().run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center shrink-0 ${
                editor.isActive('taskList')
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Интерактивный чеклист (- [ ])':'Checklist'} aria-label={ru?'Интерактивный чеклист (- [ ])':'Checklist'}
            >
              <ListTodo size={13} />
            </button>

            {/* Blockquote */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleBlockquote().run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center shrink-0 ${
                editor.isActive('blockquote')
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Цитата (>)':'Quote'} aria-label={ru?'Цитата (>)':'Quote'}
            >
              <Quote size={13} />
            </button>

            {/* Code */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().toggleCode().run();
              }}
              className={`p-1.5 px-2 rounded border transition flex items-center shrink-0 ${
                editor.isActive('code')
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow-xs'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
              title={ru?'Код (`)':'Code'} aria-label={ru?'Код (`)':'Code'}
            >
              <Code size={13} />
            </button>

            {/* Divider */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().setHorizontalRule().run();
              }}
              className="p-1.5 px-2 rounded border transition flex items-center gap-0.5 shrink-0 bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800"
              title={ru?'Разделитель (---)':'Divider'} aria-label={ru?'Разделитель (---)':'Divider'}
            >
              <Minus size={13} />
              <span className="text-[10px]">HR</span>
            </button>

            <div className="w-[1px] h-4 bg-zinc-800 mx-0.5 shrink-0" />

            {/* Undo */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().undo().run();
              }}
              disabled={!editor.can().undo()}
              className="p-1.5 px-2 rounded border transition flex items-center shrink-0 bg-zinc-950 hover:bg-zinc-800 text-zinc-400 disabled:opacity-20 border-zinc-800"
              title={ru?'Отменить (Ctrl+Z)':'Undo'} aria-label={ru?'Отменить (Ctrl+Z)':'Undo'}
            >
              <RotateCcw size={13} />
            </button>

            {/* Redo */}
            <button
              onClick={() => {
                sfx.playClick();
                editor.chain().focus().redo().run();
              }}
              disabled={!editor.can().redo()}
              className="p-1.5 px-2 rounded border transition flex items-center shrink-0 bg-zinc-950 hover:bg-zinc-800 text-zinc-400 disabled:opacity-20 border-zinc-800"
              title={ru?'Повторить (Ctrl+Y)':'Redo'} aria-label={ru?'Повторить (Ctrl+Y)':'Redo'}
            >
              <RotateCw size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Main Single Note Editor Field */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 sm:p-4 shadow-md space-y-2">
        {!isRawSourceMode ? (
          /* Single Unified Visual WYSIWYG Editor */
          <div className="bg-zinc-950 border border-zinc-800 focus-within:border-yellow-500 rounded-lg overflow-hidden transition">
            <EditorContent editor={editor} />
          </div>
        ) : (
          /* Raw Markdown Textarea fallback */
          <div className="space-y-1">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider block px-1">
              {lang === 'ru' ? 'Исходный Markdown текст:' : 'Raw Markdown Source:'}
            </span>
            <textarea aria-label={heading}
              value={character.notes || ''}
              onChange={(e) => handleRawNotesChange(e.target.value)}
              placeholder={t.notesPlaceholder || '...'}
              rows={16}
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-yellow-500 rounded-lg p-3 sm:p-4 text-xs sm:text-sm font-mono text-zinc-100 placeholder-zinc-600 focus:outline-none resize-y leading-relaxed min-h-[380px]"
            />
          </div>
        )}

        {/* Footer info bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 px-1 pt-2 border-t border-zinc-800/60">
          <div className="flex items-center gap-3">
            {saved && <span className="flex items-center gap-1 text-emerald-400 font-medium">
              <Check size={12} />
              {lang === 'ru' ? 'Автосохранение активно' : 'Autosave enabled'}
            </span>}
            <span>
              {lang === 'ru' ? `Слов: ${wordCount}` : `Words: ${wordCount}`}
            </span>
            <span>
              {lang === 'ru' ? `Символов: ${charCount}` : `Chars: ${charCount}`}
            </span>
          </div>

          <span className="text-zinc-500 font-mono text-[10px] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse"></span>
            {lang === 'ru'
              ? 'Разметка форматируется сразу в поле (Напечатайте #, -, [ ] или выберите шаблон)'
              : 'Markdown converts in-place (Type #, -, [ ] or click template)'}
          </span>
        </div>
      </div>
      {confirmClear && (
        <ConfirmModal
          title={ru ? 'Очистить заметки' : 'Clear notes'}
          message={ru ? 'Очистить все заметки? Это действие нельзя отменить.' : 'Clear all notes? This cannot be undone.'}
          confirmLabel={ru ? 'Очистить' : 'Clear'}
          cancelLabel={ru ? 'Отмена' : 'Cancel'}
          danger
          onClose={() => setConfirmClear(false)}
          onConfirm={confirmClearNotes}
        />
      )}
    </div>
  );
};
